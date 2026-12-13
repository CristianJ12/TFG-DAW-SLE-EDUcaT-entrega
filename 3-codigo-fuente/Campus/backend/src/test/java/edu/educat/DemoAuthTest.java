package edu.educat;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.provisioning.JdbcUserDetailsManager;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class DemoAuthTest {
    private static final Map<String,String> IDS = Map.of(
        "admin","u-admin", "prof_normal","u-teacher", "prof_tutor","u-tutor",
        "prof_director","u-director", "prof_jefatura","u-head", "alu_acneae","u-student",
        "alu_normal","u-student-normal", "fam_normal","u-family");
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
    private final JdbcUserDetailsManager users = mock(JdbcUserDetailsManager.class);
    private final ObjectMapper mapper = new ObjectMapper();

    private record App(MockMvc http, AuthenticationManager auth, JdbcTemplate jdbc) {}
    private App application(boolean enabled) { return application(enabled,false); }
    private App application(boolean enabled,boolean calendarEnabled) {
        return application(enabled,calendarEnabled,null);
    }

    private App application(boolean enabled, boolean calendarEnabled, Boolean previewEnabled) {
        var source = new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";DB_CLOSE_DELAY=-1","sa","");
        var jdbc = spy(new JdbcTemplate(source));
        jdbc.execute("CREATE TABLE module_state(module VARCHAR(40) PRIMARY KEY, revision BIGINT NOT NULL, payload CLOB NOT NULL)");
        jdbc.execute("CREATE TABLE command_receipts(actor_id VARCHAR(100), action VARCHAR(100), command_id UUID, body_hash VARCHAR(64), response CLOB, PRIMARY KEY(actor_id,action,command_id))");
        jdbc.execute("CREATE TABLE outbox(id UUID PRIMARY KEY,event_id UUID UNIQUE,payload CLOB,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,delivered_at TIMESTAMP)");
        DemoAccounts demo = new DemoAccounts(enabled,encoder);
        AuthenticationManager auth = new SecurityConfiguration().authenticationManager(users,encoder,demo);
        var state = new ReviewState(mapper,jdbc,new DataSourceTransactionManager(source));
        ApiController api;
        try (var context = new org.springframework.context.annotation.AnnotationConfigApplicationContext()) {
            var properties = new java.util.HashMap<String,Object>();
            properties.put("educat.synthetic-calendar", calendarEnabled);
            if (previewEnabled != null) properties.put("educat.synthetic-timetable-preview", previewEnabled);
            context.getEnvironment().getPropertySources().addFirst(
                new org.springframework.core.env.MapPropertySource("test", properties));
            context.registerBean(AuthenticationManager.class, () -> auth);
            context.registerBean(ReviewState.class, () -> state);
            context.register(ApiController.class);
            context.refresh();
            api = context.getBean(ApiController.class);
        }
        MockMvc http = MockMvcBuilders.standaloneSetup(api,new DemoLoginController(demo))
            .setControllerAdvice(new ApiErrorHandler()).build();
        return new App(http,auth,jdbc);
    }
    private Authentication signed(App app,String username) {
        return app.auth().authenticate(new UsernamePasswordAuthenticationToken(username,"admin"));
    }
    private String bootstrap(App app, Authentication auth) throws Exception {
        return app.http().perform(get("/api/bootstrap").principal(auth)).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
    }
    @AfterEach void clearContext() { SecurityContextHolder.clearContext(); }

    @Test void eightAccountsAuthenticateWithCanonicalRolesAndSeparateStudents() throws Exception {
        App app=application(true);
        for (var entry:IDS.entrySet()) {
            app.http().perform(post("/api/auth/login").param("username",entry.getKey()).param("password","admin"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(entry.getValue()))
                .andExpect(jsonPath("$.role").value(ApiController.actor(entry.getValue()).get("role")));
            assertEquals(DemoAccounts.SESSION_MARKER,signed(app,entry.getKey()).getDetails());
        }
        assertNotEquals(signed(app,"alu_normal").getName(),signed(app,"alu_acneae").getName());
        verify(users,never()).createUser(any());
        verify(users,never()).updateUser(any());
    }

    @Test void disabledModeHidesCredentialsAndRejectsAllDemoAccounts() throws Exception {
        App app=application(false);
        app.http().perform(get("/api/auth/demo")).andExpect(status().isOk())
            .andExpect(content().json("{\"enabled\":false}",true));
        for (String username:IDS.keySet()) app.http().perform(post("/api/auth/login")
            .param("username",username).param("password","admin"))
            .andExpect(status().isUnauthorized())
            .andExpect(content().json("{\"message\":\"Credenciales no válidas\",\"code\":\"unauthorized\"}",true));
    }

    @Test void wrongPasswordsDoNotAuthenticateOrChangeObservableDomainState() throws Exception {
        App app=application(true); Authentication admin=signed(app,"admin");
        String before=bootstrap(app,admin);
        for (String username:IDS.keySet()) app.http().perform(post("/api/auth/login")
            .param("username",username).param("password","incorrect"))
            .andExpect(status().isUnauthorized())
            .andExpect(content().json("{\"message\":\"Credenciales no válidas\",\"code\":\"unauthorized\"}",true));
        assertEquals(mapper.readTree(before),mapper.readTree(bootstrap(app,admin)));
    }

    @Test void existingPermanentCredentialsWorkInBothModesWithoutBeingChanged() throws Exception {
        String hash=encoder.encode("legacy-test-only");
        // JDBC returns a fresh record on each lookup; Spring erases the authenticated copy's password.
        when(users.loadUserByUsername("u-admin")).thenAnswer(call -> User.withUsername("u-admin").password(hash).roles("ADMIN").build());
        for(boolean enabled:List.of(true,false)) {
            App app=application(enabled);
            app.http().perform(post("/api/auth/login").param("username","u-admin").param("password","legacy-test-only"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value("u-admin"));
            app.http().perform(post("/api/auth/login").param("username","u-admin").param("password","admin"))
                .andExpect(status().isUnauthorized());
        }
        verify(users,never()).updateUser(any());
        assertEquals(hash,users.loadUserByUsername("u-admin").getPassword());
    }

    @Test void timetablePreviewIsReadOnlyAndIndependentOfCalendarFlag() throws Exception {
        App app = application(true,false,true);
        var teacher = signed(app,"prof_normal");
        var first = app.http().perform(get("/api/bootstrap").principal(teacher))
            .andExpect(status().isOk()).andExpect(header().string("Cache-Control","no-store"))
            .andExpect(jsonPath("$.calendar").isEmpty())
            .andExpect(jsonPath("$.capabilities.calendarRead").value(false))
            .andExpect(jsonPath("$.syntheticTimetablePreview.group").value("3A"))
            .andExpect(jsonPath("$.syntheticTimetablePreview.lessons.length()").value(25))
            .andReturn().getResponse().getContentAsString();
        var original = mapper.readTree(first);
        assertEquals(original, mapper.readTree(bootstrap(app,teacher)));
        var withoutPreview = original.deepCopy();
        ((com.fasterxml.jackson.databind.node.ObjectNode) withoutPreview).remove("syntheticTimetablePreview");
        assertEquals(AttendanceSessionDate.operatingDay().toString(), withoutPreview.path("today").asText());
        for (App off : List.of(application(true,false),application(true,false,false))) {
            assertEquals(withoutPreview,mapper.readTree(bootstrap(off,signed(off,"prof_normal"))));
        }
    }

    private void substituteFirstLesson(App app) throws Exception {
        var head=signed(app,"prof_jefatura");
        var board=mapper.readTree(app.http().perform(get("/api/academic/coverage-offers/issued").principal(head))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        var candidate=board.at("/sessions/0/candidates/0/proposalId").asText();
        c04Command(app,head,"academic-coverage-offer",UUID.randomUUID(),
            Map.of("sessionId","session-1","proposalId",candidate)).andExpect(status().isOk());
        var tutor=signed(app,"prof_tutor");
        var inbox=mapper.readTree(app.http().perform(get("/api/academic/coverage-offers").principal(tutor))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        c04Command(app,tutor,"academic-coverage-respond",UUID.randomUUID(),
            Map.of("offerId",inbox.at("/offers/0/id").asText(),"decision","ACCEPTED")).andExpect(status().isOk());
    }

    @Test void timetablePreviewRejectsOtherActorsNominalTeacherAndRevokedAssignment() throws Exception {
        App app = application(true,true,true);
        when(users.loadUserByUsername("u-teacher")).thenAnswer(call -> User.withUsername("u-teacher")
            .password(encoder.encode("nominal-test-only")).roles("TEACHER").build());
        var nominalTeacher = app.auth().authenticate(
            UsernamePasswordAuthenticationToken.unauthenticated("u-teacher","nominal-test-only"));
        for (var denied : List.of(signed(app,"prof_tutor"), signed(app,"alu_acneae"),
                signed(app,"alu_normal"), signed(app,"fam_normal"), signed(app,"admin"),
                signed(app,"prof_director"), signed(app,"prof_jefatura"), nominalTeacher)) {
            app.http().perform(get("/api/bootstrap").principal(denied)).andExpect(status().isOk())
                .andExpect(jsonPath("$.syntheticTimetablePreview").doesNotExist());
        }
        app.http().perform(get("/api/bootstrap")).andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.syntheticTimetablePreview").doesNotExist());
        var teacher = signed(app,"prof_normal");
        app.http().perform(get("/api/bootstrap").principal(teacher)).andExpect(status().isOk())
            .andExpect(jsonPath("$.syntheticTimetablePreview.lessons.length()").value(25))
            .andExpect(jsonPath("$.calendar.length()").value(1));
        for (var who:List.of("admin","prof_director","prof_jefatura","prof_normal","prof_tutor"))
            c04Command(app,signed(app,who),"academic-assign",UUID.randomUUID(),
                Map.of("sessionId","session-1","teacherId","u-tutor")).andExpect(status().isForbidden());
        substituteFirstLesson(app);
        for (var denied : List.of(teacher,signed(app,"prof_tutor"))) {
            app.http().perform(get("/api/bootstrap").principal(denied)).andExpect(status().isOk())
                .andExpect(jsonPath("$.syntheticTimetablePreview").doesNotExist());
        }
    }

    @Test void syntheticCalendarFollowsEffectiveAssignmentWithoutChangingCivilAttendanceDate() throws Exception {
        App app=application(true,true);
        var teacher=signed(app,"prof_normal"); var tutor=signed(app,"prof_tutor");
        var admin=signed(app,"admin");
        app.http().perform(get("/api/bootstrap").principal(teacher)).andExpect(status().isOk())
            .andExpect(header().string("Cache-Control","no-store"))
            .andExpect(jsonPath("$.capabilities.calendarRead").value(true))
            .andExpect(jsonPath("$.capabilities.teacherDayDemo").value(true))
            .andExpect(jsonPath("$.calendar.length()").value(1))
            .andExpect(jsonPath("$.calendar[0].centerId").value("demo-campus"))
            .andExpect(jsonPath("$.calendar[0].group").value("3A"))
            .andExpect(jsonPath("$.calendar[0].sessionId").value("session-1"))
            .andExpect(jsonPath("$.calendar[0].startsAt").value("2026-12-08T10:00:02.123456789+01:00"))
            .andExpect(jsonPath("$.calendar[0].zone").value("Europe/Madrid"));
        var baseline=mapper.readTree(bootstrap(app,teacher));
        assertEquals(AttendanceSessionDate.operatingDay().toString(),baseline.path("today").asText());
        for (var denied : List.of(tutor,admin,signed(app,"fam_normal"),
                UsernamePasswordAuthenticationToken.authenticated("u-teacher",null,List.of()))) {
            app.http().perform(get("/api/bootstrap").principal(denied)).andExpect(status().isOk())
                .andExpect(jsonPath("$.capabilities.calendarRead").value(false))
                .andExpect(jsonPath("$.capabilities.teacherDayDemo").value(false))
                .andExpect(jsonPath("$.calendar").isEmpty());
        }
        app.http().perform(get("/api/bootstrap")).andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.calendar").doesNotExist());
        substituteFirstLesson(app);
        app.http().perform(get("/api/bootstrap").principal(admin)).andExpect(status().isOk())
            .andExpect(jsonPath("$.calendar").isEmpty());
        app.http().perform(get("/api/bootstrap").principal(teacher)).andExpect(status().isOk())
            .andExpect(jsonPath("$.capabilities.calendarRead").value(false)).andExpect(jsonPath("$.calendar").isEmpty());
        app.http().perform(get("/api/bootstrap").principal(tutor)).andExpect(status().isOk())
            .andExpect(jsonPath("$.capabilities.calendarRead").value(true))
            .andExpect(jsonPath("$.calendar[0].sessionId").value("session-1"));
        App disabled=application(true);
        var off=mapper.readTree(bootstrap(disabled,signed(disabled,"prof_normal")));
        assertFalse(off.at("/capabilities/calendarRead").asBoolean(true));
        assertFalse(off.at("/capabilities/teacherDayDemo").asBoolean(true));
        assertTrue(off.path("calendar").isArray() && off.path("calendar").isEmpty());
        assertEquals(off.at("/state/academic"),baseline.at("/state/academic"));
    }

    @Test void bootstrapScopesLegacyAcademicCollectionsToEffectiveTeachingAfterReassignment() throws Exception {
        App app=application(true);
        var teacher=signed(app,"prof_normal"); var tutor=signed(app,"prof_tutor");
        var admin=signed(app,"admin");
        var before=mapper.readTree(bootstrap(app,teacher));
        assertEquals(2,before.at("/state/academic/sessions").size());
        assertEquals(2,before.at("/state/academic/timetable").size());
        assertEquals("session-1",before.at("/state/academic/sessions/0/id").asText());
        assertEquals(1,before.path("people").size());
        substituteFirstLesson(app);
        var after=mapper.readTree(bootstrap(app,teacher));
        assertEquals(1,after.at("/state/academic/sessions").size());
        assertEquals("session-3",after.at("/state/academic/sessions/0/id").asText());
        assertEquals(1,after.at("/state/academic/timetable").size());
        var tutorView=mapper.readTree(bootstrap(app,tutor));
        assertEquals(2,tutorView.at("/state/academic/sessions").size());
        assertEquals("session-1",tutorView.at("/state/academic/sessions/0/id").asText());
        assertEquals("u-tutor",tutorView.at("/state/academic/timetable/0/teacherId").asText());
        assertEquals(3,mapper.readTree(bootstrap(app,admin)).at("/state/academic/sessions").size());
    }

    @Test void learnerAndFamilyBootstrapKeepEmptyCollectionsAndOnlyOwnIdentities() throws Exception {
        App app=application(true);
        var student=mapper.readTree(bootstrap(app,signed(app,"alu_normal")));
        assertEquals("s2",student.at("/state/lms/courses/0/students/0").asText());
        assertEquals(1,student.at("/state/lms/courses/0/students").size());
        assertEquals("s2",student.at("/state/lms/submissions/0/studentId").asText());
        var family=mapper.readTree(bootstrap(app,signed(app,"fam_normal")));
        for (var body : List.of(student,family)) {
            for (String path : List.of("/people","/state/academic/sessions","/state/academic/timetable",
                    "/state/family/daySummary","/state/family/threads","/state/lms/plans","/state/lms/materials",
                    "/state/workspace/students","/state/workspace/books")) {
                assertTrue(body.at(path).isArray(),path);
                assertEquals(0,body.at(path).size(),path);
            }
        }
        assertEquals("u-family",family.at("/user/id").asText());
        assertEquals(0,family.path("students").size());
        assertEquals(0,family.at("/state/family/attendance").size());
    }

    @Test void studentsSeeOnlyTheirOwnRosterGradesAndSubmissionsAndCannotUseErp() throws Exception {
        App app=application(true);
        for(String username:List.of("alu_acneae","alu_normal")) {
            Authentication auth=signed(app,username);
            String id=username.equals("alu_normal")?"s2":"s1";
            var body=mapper.readTree(bootstrap(app,auth));
            assertEquals(1,body.path("students").size()); assertEquals(id,body.path("students").get(0).path("id").asText());
            for(var grade:body.path("state").path("academic").path("grades")) assertEquals(id,grade.path("studentId").asText());
            for(var submission:body.path("state").path("lms").path("submissions")) assertEquals(id,submission.path("studentId").asText());
            assertEquals(0,body.path("state").path("family").path("messages").size());
            assertEquals(0,body.path("state").path("erp").path("inventory").size());
            app.http().perform(post("/api/commands/erp-receive").principal(auth)
                .header("X-Command-Id",UUID.randomUUID()).contentType("application/json").content("{\"id\":\"po-demo\"}"))
                .andExpect(status().isForbidden());
            assertEquals(body,mapper.readTree(bootstrap(app,auth)));
        }
    }

    @Test void normalStudentSubmissionCannotOverwriteTheOtherStudent() throws Exception {
        App app=application(true); Authentication first=signed(app,"alu_acneae"),second=signed(app,"alu_normal");
        String before=bootstrap(app,first);
        app.http().perform(post("/api/commands/lms-submit").principal(second).header("X-Command-Id",UUID.randomUUID())
            .contentType("application/json").content("{\"activityId\":\"activity-1\",\"text\":\"Respuesta de Daniel\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.user.studentId").value("s2"));
        assertEquals(mapper.readTree(before),mapper.readTree(bootstrap(app,first)));
        assertTrue(bootstrap(app,second).contains("Respuesta de Daniel"));
    }

    private org.springframework.test.web.servlet.ResultActions c04Command(App app,Authentication auth,String action,UUID command,Map<String,Object> body) throws Exception {
        return app.http().perform(post("/api/commands/"+action).principal(auth).header("X-Command-Id",command)
            .contentType("application/json").content(mapper.writeValueAsBytes(body)));
    }

    private org.springframework.test.web.servlet.ResultActions c04Read(App app,Authentication family,String center,String group,String student) throws Exception {
        return app.http().perform(get("/api/family/attendance").principal(family).param("centerId",center).param("group",group).param("studentId",student));
    }

    @Test void coverageOfferRequiresSignedDemoHeadAndDoesNotExposeTheLedger() throws Exception {
        App app=application(true);
        var input=Map.<String,Object>of("sessionId","session-1","teacherId","u-tutor");
        var unsigned=new UsernamePasswordAuthenticationToken("u-head","unused",List.of());
        c04Command(app,unsigned,"academic-coverage-offer",UUID.randomUUID(),input)
            .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("forbidden"));
        c04Command(app,signed(app,"prof_normal"),"academic-coverage-offer",UUID.randomUUID(),input)
            .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("forbidden"));
        assertEquals(0,app.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class));
        c04Command(app,signed(app,"prof_jefatura"),"academic-coverage-offer",UUID.randomUUID(),input)
            .andExpect(status().isOk()).andExpect(jsonPath("$.user.id").value("u-head"))
            .andExpect(jsonPath("$.state.academic.coverageOffers").doesNotExist());
        assertEquals(1,app.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class));
    }

    @Test void coverageResponseIsVisibleOnlyToItsRecipientAndNotifiesItsIssuerOnce() throws Exception {
        App app=application(true);
        var head=signed(app,"prof_jefatura"); var tutor=signed(app,"prof_tutor");
        var thirdParty=signed(app,"prof_normal");
        var unsigned=new UsernamePasswordAuthenticationToken("u-tutor","unused",List.of());
        String url="/api/academic/coverage-offers", query="SELECT payload FROM module_state WHERE module='academic'";
        app.http().perform(get("/api/bootstrap").principal(tutor)).andExpect(status().isOk())
            .andExpect(jsonPath("$.capabilities.coverageRecipient").value(true));
        for (var barred : List.of(head,thirdParty,unsigned))
            app.http().perform(get("/api/bootstrap").principal(barred)).andExpect(status().isOk())
                .andExpect(jsonPath("$.capabilities.coverageRecipient").doesNotExist());
        for (var entry : Map.of("session-1","ACCEPTED","session-3","REJECTED").entrySet()) {
            String session=entry.getKey(), decision=entry.getValue();
            c04Command(app,head,"academic-coverage-offer",UUID.randomUUID(),Map.of("sessionId",session,"teacherId","u-tutor"))
                .andExpect(status().isOk());
            for (var barred : List.of(head,thirdParty,unsigned))
                app.http().perform(get(url).principal(barred)).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("forbidden"))
                    .andExpect(jsonPath("$.offers").doesNotExist());
            var read=app.http().perform(get(url).principal(tutor)).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control","no-store")).andReturn();
            String offerId="";
            for (var offer : mapper.readTree(read.getResponse().getContentAsString()).path("offers"))
                if (session.equals(offer.path("sessionId").asText())) {
                    offerId=offer.path("id").asText(); assertEquals("PENDING",offer.path("status").asText());
                    assertEquals("3A",offer.path("group").asText());
                    assertEquals(session.equals("session-1") ? "Matemáticas" : "Ciencias",offer.path("subject").asText());
                    assertEquals(session.equals("session-1") ? "Aula 3A" : "Laboratorio",offer.path("room").asText());
                    assertFalse(offer.has("teacherId") || offer.has("recipientId") || offer.has("roster"));
                }
            assertFalse(offerId.isEmpty());
            var input=Map.<String,Object>of("offerId",offerId,"decision",decision);
            String before=app.jdbc().queryForObject(query,String.class);
            int receipts=app.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class);
            int events=app.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class);
            for (var barred : List.of(head,thirdParty,unsigned))
                c04Command(app,barred,"academic-coverage-respond",UUID.randomUUID(),input)
                    .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("forbidden"));
            c04Command(app,tutor,"academic-coverage-respond",UUID.randomUUID(),Map.of("offerId",offerId,"decision","PENDING"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_coverage_decision"));
            assertEquals(before,app.jdbc().queryForObject(query,String.class));
            assertEquals(receipts,app.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class));
            assertEquals(events,app.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class));
            UUID command=UUID.randomUUID();
            c04Command(app,tutor,"academic-coverage-respond",command,input).andExpect(status().isOk());
            String saved=app.jdbc().queryForObject(query,String.class);
            for (var row : mapper.readTree(saved).path("sessions"))
                if (session.equals(row.path("id").asText())) assertEquals(decision.equals("ACCEPTED") ? "u-tutor" : "u-teacher",row.path("teacherId").asText());
            app.http().perform(get(url).principal(tutor)).andExpect(status().isOk())
                .andExpect(jsonPath("$.offers[?(@.id == '"+offerId+"')].status").value(org.hamcrest.Matchers.contains(decision)));
            c04Command(app,tutor,"academic-coverage-respond",command,input).andExpect(status().isOk());
            c04Command(app,tutor,"academic-coverage-respond",UUID.randomUUID(),input)
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("coverage_already_answered"));
            assertEquals(saved,app.jdbc().queryForObject(query,String.class));
            assertEquals(receipts+1,app.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class));
            assertEquals(events+1,app.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class));
            int notices=0;
            for (String payload : app.jdbc().queryForList("SELECT payload FROM outbox",String.class)) {
                var notice=mapper.readTree(payload);
                if (notice.path("body").asText().contains(offerId)) {
                    assertEquals("u-head",notice.path("recipientId").asText());
                    assertTrue(notice.path("title").asText().contains(decision.equals("ACCEPTED") ? "aceptada" : "rechazada"));
                    notices++;
                }
            }
            assertEquals(1,notices);
        }
    }

    @Test void issuedCoverageShowsTheSameOffersAndCurrentScheduleOnlyToTheDemoIssuer() throws Exception {
        App app=application(true);
        var head=signed(app,"prof_jefatura"); var tutor=signed(app,"prof_tutor");
        var unsigned=new UsernamePasswordAuthenticationToken("u-head","unused",List.of());
        String issued="/api/academic/coverage-offers/issued";
        for (var barred : List.of(tutor,signed(app,"prof_director"),unsigned))
            app.http().perform(get(issued).principal(barred)).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("forbidden"))
                .andExpect(jsonPath("$.offers").doesNotExist());
        for (var entry : Map.of("session-1","ACCEPTED","session-3","REJECTED").entrySet()) {
            String session=entry.getKey(), decision=entry.getValue();
            c04Command(app,head,"academic-coverage-offer",UUID.randomUUID(),Map.of("sessionId",session,"teacherId","u-tutor"))
                .andExpect(status().isOk());
            var read=app.http().perform(get("/api/academic/coverage-offers").principal(tutor)).andExpect(status().isOk()).andReturn();
            String id="";
            for (var offer : mapper.readTree(read.getResponse().getContentAsString()).path("offers"))
                if (session.equals(offer.path("sessionId").asText())) id=offer.path("id").asText();
            assertFalse(id.isEmpty());
            String offer="$.offers[?(@.id == '"+id+"')]";
            app.http().perform(get(issued).principal(head)).andExpect(status().isOk()).andExpect(header().string("Cache-Control","no-store"))
                .andExpect(jsonPath(offer+".status").value(org.hamcrest.Matchers.contains("PENDING")))
                .andExpect(jsonPath(offer+".schedule.assignedToRecipient").value(org.hamcrest.Matchers.contains(false)));
            c04Command(app,tutor,"academic-coverage-respond",UUID.randomUUID(),Map.of("offerId",id,"decision",decision)).andExpect(status().isOk());
            app.http().perform(get(issued).principal(head)).andExpect(status().isOk())
                .andExpect(jsonPath(offer+".status").value(org.hamcrest.Matchers.contains(decision)))
                .andExpect(jsonPath(offer+".schedule.status").value(org.hamcrest.Matchers.contains("OPEN")))
                .andExpect(jsonPath(offer+".schedule.date").value(org.hamcrest.Matchers.contains("2026-11-09")))
                .andExpect(jsonPath(offer+".schedule.assignedToRecipient").value(org.hamcrest.Matchers.contains(decision.equals("ACCEPTED"))));
        }
        String query="SELECT payload FROM module_state WHERE module='academic'";
        var academic=mapper.readTree(app.jdbc().queryForObject(query,String.class));
        var offers=(com.fasterxml.jackson.databind.node.ArrayNode)academic.path("coverageOffers");
        for (String field : List.of("offeredBy","centerId","group","sessionId","recipientId")) {
            var foreign=(com.fasterxml.jackson.databind.node.ObjectNode)offers.get(0).deepCopy();
            foreign.put("id",UUID.randomUUID().toString()).put(field,"foreign"); offers.add(foreign);
        }
        var current=(com.fasterxml.jackson.databind.node.ObjectNode)academic.path("sessions").get(0);
        current.put("closed",true).put("time","09:05–09:45");
        app.jdbc().update("UPDATE module_state SET payload=? WHERE module='academic'",mapper.writeValueAsString(academic));
        app.http().perform(get(issued).principal(head)).andExpect(status().isOk()).andExpect(jsonPath("$.offers.length()").value(2))
            .andExpect(jsonPath("$.offers[?(@.sessionId == 'session-1')].time").value(org.hamcrest.Matchers.contains("09:00–09:50")))
            .andExpect(jsonPath("$.offers[?(@.sessionId == 'session-1')].schedule.time").value(org.hamcrest.Matchers.contains("09:05–09:45")))
            .andExpect(jsonPath("$.offers[?(@.sessionId == 'session-1')].schedule.status").value(org.hamcrest.Matchers.contains("CLOSED")));
        current.put("time","malformed");
        app.jdbc().update("UPDATE module_state SET payload=? WHERE module='academic'",mapper.writeValueAsString(academic));
        app.http().perform(get(issued).principal(head)).andExpect(status().isOk())
            .andExpect(jsonPath("$.offers[?(@.sessionId == 'session-1')].schedule.status").value(org.hamcrest.Matchers.contains("UNAVAILABLE")))
            .andExpect(jsonPath("$.offers[?(@.sessionId == 'session-1')].schedule.time").isEmpty());
        app.http().perform(get("/api/bootstrap").principal(head)).andExpect(status().isOk())
            .andExpect(jsonPath("$.state.academic.coverageOffers").doesNotExist());
        assertEquals(4,app.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class));
        assertEquals(4,app.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class));
    }

    @Test void attendanceGrantIsScopedAndRevocationTakesEffectWithTheSamePrincipal() throws Exception {
        App app=application(true);
        var family=signed(app,"fam_normal"); var teacher=signed(app,"prof_normal"); var director=signed(app,"prof_director");
        var grant=new java.util.LinkedHashMap<String,Object>(Map.of("centerId","demo-campus","group","3A","familyId","u-family","studentId","s1","version",0));
        var write=new java.util.LinkedHashMap<String,Object>(Map.of("centerId","demo-campus","group","3A","studentId","s1","sessionId","session-1","status","Ausente"));
        String forbidden=c04Read(app,family,"demo-campus","3A","s1").andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("forbidden"))
            .andReturn().getResponse().getContentAsString();
        c04Command(app,signed(app,"admin"),"family-attendance-grant",UUID.randomUUID(),grant).andExpect(status().isForbidden()).andExpect(content().json(forbidden,true));
        c04Command(app,teacher,"academic-attendance",UUID.randomUUID(),write).andExpect(status().isOk());
        UUID grantKey=UUID.randomUUID();
        c04Command(app,director,"family-attendance-grant",grantKey,grant).andExpect(status().isOk()).andExpect(jsonPath("$.state.family.attendanceGrants[0].version").value(1));
        c04Read(app,family,"demo-campus","3A","s1").andExpect(status().isOk()).andExpect(header().string("Cache-Control","no-store"))
            .andExpect(jsonPath("$.attendance[?(@.sessionId == 'session-1')].status").value(org.hamcrest.Matchers.contains("Ausente")));
        for (String student : List.of("s2","not-a-student"))
            c04Read(app,family,"demo-campus","3A",student).andExpect(status().isForbidden()).andExpect(content().json(forbidden,true));
        c04Read(app,family,"other","3A","s1").andExpect(status().isForbidden()).andExpect(content().json(forbidden,true));
        c04Read(app,family,"demo-campus","3B","s1").andExpect(status().isForbidden()).andExpect(content().json(forbidden,true));
        for (String session : List.of("session-2","nonexistent")) {
            write.put("sessionId",session);
            c04Command(app,teacher,"academic-attendance",UUID.randomUUID(),write).andExpect(status().isForbidden()).andExpect(content().json(forbidden,true));
        }
        var revoke=new java.util.LinkedHashMap<>(grant); revoke.put("version",1);
        c04Command(app,director,"family-attendance-revoke",UUID.randomUUID(),revoke).andExpect(status().isOk());
        c04Command(app,director,"family-attendance-grant",grantKey,grant).andExpect(status().isOk())
            .andExpect(jsonPath("$.state.family.attendanceGrants[0].version").value(2)).andExpect(jsonPath("$.state.family.attendanceGrants[0].granted").value(false));
        c04Read(app,family,"demo-campus","3A","s1").andExpect(status().isForbidden()).andExpect(content().json(forbidden,true));
        app.http().perform(get("/api/bootstrap").principal(family)).andExpect(status().isOk())
            .andExpect(jsonPath("$.state.family.attendance").isEmpty()).andExpect(jsonPath("$.state.family.attendanceGrants").doesNotExist())
            .andExpect(jsonPath("$.capabilities.familyAttendanceRead").value(false));
    }

    @Test void rejectsNonMembersAndUnauthorizedActorsBeforeReadingAttendanceReceipts() throws Exception {
        App app=application(true);
        var body=new java.util.LinkedHashMap<String,Object>(Map.of(
            "centerId","demo-campus","group","3A","sessionId","session-1","studentId","not-in-roster","status","Ausente"));
        String forbidden=c04Command(app,signed(app,"prof_normal"),"academic-attendance",UUID.randomUUID(),body)
            .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("forbidden"))
            .andReturn().getResponse().getContentAsString();

        body.put("studentId","s1");
        c04Command(app,signed(app,"alu_acneae"),"academic-attendance",UUID.randomUUID(),body)
            .andExpect(status().isForbidden()).andExpect(content().json(forbidden,true));

        verify(app.jdbc(),never()).query(startsWith("SELECT body_hash FROM command_receipts"),
            org.mockito.ArgumentMatchers.<org.springframework.jdbc.core.RowMapper<String>>any(),
            anyString(),eq("academic-attendance"),any(UUID.class));
    }

    @Test void disabledModeInvalidatesPersistedDemoSessionsButNotPermanentSessions() throws Exception {
        var filter=new DemoSessionFilter(new DemoAccounts(false,encoder));
        for(boolean demo:List.of(true,false)) {
            var token=UsernamePasswordAuthenticationToken.authenticated("u-admin",null,List.of());
            if(demo) token.setDetails(DemoAccounts.SESSION_MARKER);
            SecurityContextHolder.getContext().setAuthentication(token);
            var request=new MockHttpServletRequest(); var session=new MockHttpSession(); request.setSession(session);
            filter.doFilter(request,new MockHttpServletResponse(),(req,res)-> {
                if(demo) assertNull(SecurityContextHolder.getContext().getAuthentication());
                else assertSame(token,SecurityContextHolder.getContext().getAuthentication());
            });
            assertEquals(demo,session.isInvalid());
            SecurityContextHolder.clearContext();
        }
    }
}
