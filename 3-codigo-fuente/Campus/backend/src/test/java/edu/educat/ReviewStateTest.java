package edu.educat;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import static org.junit.jupiter.api.Assertions.*;

class ReviewStateTest {
    private record Db(JdbcTemplate jdbc,DataSourceTransactionManager tx) {}
    private Db database() {
        DriverManagerDataSource source=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";DB_CLOSE_DELAY=-1","sa","");
        JdbcTemplate jdbc=new JdbcTemplate(source);
        jdbc.execute("CREATE TABLE module_state(module VARCHAR(40) PRIMARY KEY, revision BIGINT NOT NULL, payload CLOB NOT NULL)");
        jdbc.execute("CREATE TABLE command_receipts(actor_id VARCHAR(100), action VARCHAR(100), command_id UUID, body_hash VARCHAR(64), response CLOB, PRIMARY KEY(actor_id,action,command_id))");
        jdbc.execute("CREATE TABLE outbox(id UUID PRIMARY KEY,event_id UUID UNIQUE,payload CLOB,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,delivered_at TIMESTAMP)");
        return new Db(jdbc,new DataSourceTransactionManager(source));
    }
    private ReviewState service(Db db){return new ReviewState(new ObjectMapper(),db.jdbc(),db.tx());}

    private static final Map<String,Object> CLASS_1 = Map.of("centerId","demo-campus","group","3A",
        "sessionId","session-1","date","2026-11-09");
    private static final String START = "academic-class-start", CONFIRM = "academic-roll-call-confirm";
    private static final ObjectMapper JSON = new ObjectMapper();

    private static org.springframework.security.core.Authentication teachingLogin(String id, boolean demo) {
        var login = org.springframework.security.authentication.UsernamePasswordAuthenticationToken.authenticated(id,null,List.of());
        if (demo) login.setDetails(DemoAccounts.SESSION_MARKER);
        return login;
    }

    private static com.fasterxml.jackson.databind.JsonNode classCommand(ApiController api, String action,
            Map<String,Object> input, org.springframework.security.core.Authentication login, UUID key) {
        return JSON.valueToTree(api.command(action,key,input,login,new org.springframework.mock.web.MockHttpServletResponse()));
    }

    private static com.fasterxml.jackson.databind.JsonNode sessionView(Object bootstrap, String id) {
        for (var session : JSON.valueToTree(bootstrap).path("state").path("academic").path("sessions"))
            if (id.equals(session.path("id").asText())) return session;
        return com.fasterxml.jackson.databind.node.MissingNode.getInstance();
    }

    private static Map<String,Object> with(Map<String,Object> input, String key, Object value) {
        var amended = new java.util.LinkedHashMap<>(input);
        amended.put(key,value);
        return amended;
    }

    private static com.fasterxml.jackson.databind.JsonNode bootstrapSession(ApiController api,
            org.springframework.security.core.Authentication login, String id) {
        var response = new org.springframework.mock.web.MockHttpServletResponse();
        var session = sessionView(api.bootstrap(login,response),id);
        assertEquals(200,response.getStatus());
        assertEquals("no-store",response.getHeader("Cache-Control"));
        return session;
    }

    @Test void bootstrapReportsStartAvailabilityOnlyForTheCurrentEligibleOccurrence() {
        Db db=database(); var state=service(db); var api=new ApiController(null,state);
        var teacher=teachingLogin("u-teacher",true); var tutor=teachingLogin("u-tutor",true);
        var initial=classStorage(db);
        var original=bootstrapSession(api,teacher,"session-1");
        assertEquals("2026-11-09",original.path("date").asText());
        assertEquals(JSON.getNodeFactory().booleanNode(true),original.path("startClassAvailable"));
        assertFalse(original.has("rollCall"));
        assertTrue(bootstrapSession(api,tutor,"session-1").isMissingNode());
        assertEquals(initial,classStorage(db));

        classCommand(api,"academic-coverage-offer",Map.of("sessionId","session-1","teacherId","u-tutor"),
            teachingLogin("u-head",true),UUID.randomUUID());
        String offer=JSON.valueToTree(api.coverageOffers(tutor,new org.springframework.mock.web.MockHttpServletResponse()))
            .path("offers").get(0).path("id").asText();
        assertTrue(bootstrapSession(api,tutor,"session-1").isMissingNode());
        classCommand(api,"academic-coverage-respond",Map.of("offerId",offer,"decision","ACCEPTED"),tutor,UUID.randomUUID());
        assertTrue(bootstrapSession(api,teacher,"session-1").isMissingNode());
        var substitute=bootstrapSession(api,tutor,"session-1");
        assertEquals("2026-11-09",substitute.path("date").asText());
        assertEquals(JSON.getNodeFactory().booleanNode(true),substitute.path("startClassAvailable"));
        assertFalse(substitute.has("rollCall"));
        assertFalse(bootstrapSession(api,teachingLogin("u-tutor",false),"session-1").has("startClassAvailable"));
        var closed=bootstrapSession(api,tutor,"session-2");
        assertTrue(closed.path("closed").booleanValue());
        assertFalse(closed.has("startClassAvailable"));

        classCommand(api,START,CLASS_1,tutor,UUID.randomUUID());
        var pending=bootstrapSession(api,tutor,"session-1");
        assertTrue(pending.has("rollCall"));
        assertFalse(pending.has("startClassAvailable"));
        classCommand(api,CONFIRM,with(CLASS_1,"marks",Map.of("s1","P","s2","F","s3","R")),tutor,UUID.randomUUID());
        assertFalse(bootstrapSession(api,tutor,"session-1").has("startClassAvailable"));

        var class3=with(CLASS_1,"sessionId","session-3");
        assertTrue(bootstrapSession(api,teacher,"session-3").path("startClassAvailable").booleanValue());
        classCommand(api,"academic-attendance",with(with(class3,"studentId","s1"),"status","Justificada"),teacher,UUID.randomUUID());
        var recorded=bootstrapSession(api,teacher,"session-3");
        assertFalse(recorded.has("startClassAvailable"));
        assertFalse(recorded.has("rollCall"));
    }

    @Test void progressStaysPrivateAndReopeningWithdrawsTheFamilySummary() {
        var db = database();
        var state = service(db);
        var api = new ApiController(null, state);
        var teacher = teachingLogin("u-teacher", true);
        var draft = with(CLASS_1, "progress", List.of(Map.of("title", "sumas", "status", "")));
        assertThrows(ApiException.class, () -> classCommand(api, ClassClosure.PROGRESS, draft, teacher, UUID.randomUUID()));
        classCommand(api, START, CLASS_1, teacher, UUID.randomUUID());
        classCommand(api, CONFIRM, with(CLASS_1, "marks", Map.of("s1","P","s2","F","s3","R")), teacher, UUID.randomUUID());
        for (var invalid : List.of(List.of(Map.of("title", "Tema", "status", "X")),
                List.of(Map.of("title", "a".repeat(121), "status", "H")),
                List.of(Map.of("title", "Tema", "status", "M"), Map.of("title", "Tema", "status", "H"))))
            assertThrows(ApiException.class, () -> classCommand(api, ClassClosure.PROGRESS,
                    with(CLASS_1, "progress", invalid), teacher, UUID.randomUUID()));
        classCommand(api, ClassClosure.PROGRESS, with(draft, "note", "Privada"), teacher, UUID.randomUUID());
        var saved = bootstrapSession(new ApiController(null, service(db)), teacher, "session-1");
        assertEquals("", saved.at("/progress/0/status").textValue());
        String action = "academic-close";
        assertThrows(ApiException.class, () -> classCommand(api, action, draft, teacher, UUID.randomUUID()));
        assertThrows(ApiException.class, () -> classCommand(api, action,
                with(with(CLASS_1, "covered", "A"), "homework", "B"), teacher, UUID.randomUUID()));
        var rows = List.of(Map.of("title", "sumas", "status", "H"), Map.of("title", "restas", "status", "M"),
                Map.of("title", "divisiones", "status", "N"));
        var fields = with(with(CLASS_1, "progress", rows), "homework", "Ejercicio cinco");
        assertThrows(ApiException.class, () -> classCommand(api, action, with(fields, "note", "x".repeat(301)), teacher, UUID.randomUUID()));
        assertThrows(ApiException.class, () -> classCommand(api, action, with(fields, "progress", rows.subList(1,3)), teacher, UUID.randomUUID()));
        var closed = sessionView(classCommand(api, action, fields, teacher, UUID.randomUUID()), "session-1");
        assertTrue(closed.path("canReopen").asBoolean());
        assertFalse(closed.path("closedAt").asText().isBlank());
        assertEquals("Privada", closed.path("note").asText());
        assertEquals("Sumas.", closed.path("lesson").asText());
        assertEquals("Restas (a medias) y divisiones (no dado).", closed.path("pendingLesson").asText());
        assertEquals(3, closed.at("/rollCall/roster").size());
        for (String id : List.of("u-family", "u-head", "u-admin", "u-director", "u-tutor", "u-student"))
            assertFalse(JSON.valueToTree(state.snapshot(id, false, true)).toString().contains("Privada"));
        var grant = Map.<String,Object>of("centerId","demo-campus","group","3A","familyId","u-family","studentId","s1","version",0);
        state.execute("family-homework-grant", grant, "u-director", UUID.randomUUID(), false, true);
        var summary = JSON.valueToTree(state.snapshot("u-family", false, true)).at("/family/daySummary");
        assertTrue(summary.toString().contains("Sumas."));
        assertTrue(summary.toString().contains("Ejercicio cinco"));
        assertFalse(summary.toString().contains("Privada"));
        assertFalse(summary.toString().contains("divisiones"));
        var tutor = teachingLogin("u-tutor", true);
        assertThrows(ApiException.class, () -> classCommand(api, ClassClosure.REOPEN, CLASS_1, tutor, UUID.randomUUID()));
        var key = UUID.randomUUID();
        classCommand(api, ClassClosure.REOPEN, CLASS_1, teacher, key);
        var reopened = sessionView(classCommand(api, ClassClosure.REOPEN, CLASS_1, teacher, key), "session-1");
        assertFalse(reopened.path("closed").asBoolean());
        assertFalse(reopened.has("closedAt"));
        assertEquals("Privada", reopened.path("note").asText());
        assertEquals("Ejercicio cinco", reopened.path("homework").asText());
        assertTrue(reopened.at("/rollCall/readyToContinue").asBoolean());
        assertEquals(1, JSON.valueToTree(service(db).snapshot("u-family", false, true)).at("/family/daySummary").size());
        classCommand(api, action, with(fields, "homework", ""), teacher, UUID.randomUUID());
        assertEquals(2, JSON.valueToTree(service(db).snapshot("u-family", false, true)).at("/family/daySummary").size());
    }

    @Test void datedCloseRequiresAssignmentAndConfirmedRosterBeforePersisting() throws Exception {
        Db db = database();
        var api = new ApiController(null, service(db));
        var teacher = teachingLogin("u-teacher", true);
        String action = "academic-close";
        var fields = with(with(CLASS_1, "covered", "Sumas"), "homework", "Ficha");
        classDenied(api, action, fields, teacher, 409, "roll_call_pending", "Completa la asistencia antes de continuar");
        classDenied(api, action, with(fields, "date", "2026-11-10"), teacher, 403, "forbidden", "Acceso no autorizado");
        classDenied(api, action, fields, teachingLogin("u-tutor", true), 403, "forbidden", "Acceso no autorizado");
        classCommand(api, START, CLASS_1, teacher, UUID.randomUUID());
        classCommand(api, CONFIRM, with(CLASS_1, "marks", Map.of("s1","P","s2","R","s3","S")), teacher, UUID.randomUUID());
        var id = UUID.randomUUID();
        var closed = sessionView(classCommand(api, action, fields, teacher, id), "session-1");
        assertTrue(closed.path("closed").asBoolean());
        assertEquals("Sumas", closed.path("lesson").asText());
        assertEquals("Ficha", closed.path("homework").asText());
        var again = new ApiController(null, service(db));
        assertEquals(closed, sessionView(classCommand(again, action, fields, teacher, id), "session-1"));
    }

    @Test void classStartsAfterAcceptedCoverageAndConfirmsOneCanonicalRoster() throws Exception {
        Db db=database(); var state=service(db); var api=new ApiController(null,state);
        var teacher=teachingLogin("u-teacher",true); var tutor=teachingLogin("u-tutor",true);
        var nominal=teachingLogin("u-tutor",false);
        var initial=classStorage(db);
        classDenied(api, START, CLASS_1, tutor, 403,"forbidden","Acceso no autorizado");
        assertEquals(initial,classStorage(db));
        state.execute("academic-coverage-offer",Map.of("sessionId","session-1","teacherId","u-tutor"),"u-head",UUID.randomUUID());
        String offer=(String)state.coverageOffers("u-tutor").getFirst().get("id");
        classCommand(api,"academic-coverage-respond",Map.of("offerId",offer,"decision","ACCEPTED"),tutor,UUID.randomUUID());
        var assigned=classStorage(db);
        classDenied(api, START, CLASS_1, teacher, 403,"forbidden","Acceso no autorizado");
        classDenied(api, START, CLASS_1, nominal, 403,"forbidden","Acceso no autorizado");
        classDenied(api, START, CLASS_1, teachingLogin("u-head",true), 403,"forbidden","Acceso no autorizado");
        classDenied(api, START, with(CLASS_1,"date","2026-02-30"), tutor, 400,"invalid_session_date","Fecha de sesión no válida");
        var confirm=with(CLASS_1,"marks",Map.of("s1","F","s2","R","s3","S"));
        classDenied(api, CONFIRM, confirm, tutor, 409,"roll_call_not_started","La clase no ha empezado");
        classDenied(api, START, with(CLASS_1,"date","2026-11-08"), tutor, 403,"forbidden","Acceso no autorizado");
        classDenied(api, START, with(CLASS_1,"sessionId","session-2"), tutor, 409,"session_closed","La sesión está cerrada");
        assertEquals(assigned,classStorage(db));
        UUID startKey=UUID.randomUUID();
        var started=sessionView(classCommand(api,START,CLASS_1,tutor,startKey),"session-1");
        assertEquals(JSON.readTree("""
            {"readyToContinue":false,"roster":[{"studentId":"s1","status":null},{"studentId":"s2","status":null},{"studentId":"s3","status":null}]}
            """), started.path("rollCall"));
        var readback=new ApiController(null,service(db));
        assertEquals(started,sessionView(readback.bootstrap(tutor,new org.springframework.mock.web.MockHttpServletResponse()),"session-1"));
        assertFalse(sessionView(readback.bootstrap(nominal,new org.springframework.mock.web.MockHttpServletResponse()),"session-1").has("rollCall"));
        assertTrue(sessionView(readback.bootstrap(teacher,new org.springframework.mock.web.MockHttpServletResponse()),"session-1").isMissingNode());
        var before=classStorage(db);
        assertEquals(started,sessionView(classCommand(api,START,CLASS_1,tutor,startKey),"session-1"));
        for (var marks : List.of(Map.of("s1","P"),Map.of("s1","P","s2","R","s4","F"),Map.of("s1","P","s2","R","s3","J")))
            classDenied(api, CONFIRM, with(CLASS_1,"marks",marks), tutor, 400,"invalid_roll_call","Marca la lista completa con P, F, R o S");
        classDenied(api, CONFIRM, confirm, nominal, 403,"forbidden","Acceso no autorizado");
        classDenied(api, START, CLASS_1, tutor, 409,"class_already_started","La clase ya ha empezado");
        var close=Map.<String,Object>of("sessionId","session-1","covered","Tema","homework","Ficha");
        classDenied(api,"academic-close",close,tutor,409,"roll_call_pending","Completa la asistencia antes de continuar");
        classDenied(api,"academic-attendance",with(with(CLASS_1,"studentId","s1"),"status","Justificada"),tutor,
            409,"roll_call_managed","La sesión usa la lista completa de asistencia");
        assertEquals(before,classStorage(db));
        UUID confirmKey=UUID.randomUUID();
        var confirmed=sessionView(classCommand(api,CONFIRM,confirm,tutor,confirmKey),"session-1");
        assertEquals(JSON.readTree("""
            {"readyToContinue":true,"roster":[{"studentId":"s1","status":"F"},{"studentId":"s2","status":"R"},{"studentId":"s3","status":"S"}]}
            """),confirmed.path("rollCall"));
        assertEquals(List.of("Ausente","Tardanza","Se ha ido"),
            java.util.stream.StreamSupport.stream(confirmed.path("attendance").spliterator(),false)
                .map(row -> row.path("status").asText()).toList());
        assertEquals(confirmed,sessionView(readback.bootstrap(tutor,new org.springframework.mock.web.MockHttpServletResponse()),"session-1"));
        var after=classStorage(db);
        assertEquals(confirmed,sessionView(classCommand(api,CONFIRM,confirm,tutor,confirmKey),"session-1"));
        classDenied(api, CONFIRM, confirm, tutor, 409,"roll_call_confirmed","La asistencia ya está confirmada");
        assertEquals(after,classStorage(db));
        var closed=sessionView(classCommand(api,"academic-close",close,tutor,UUID.randomUUID()),"session-1");
        assertTrue(closed.path("closed").asBoolean());
        assertFalse(closed.path("rollCall").path("readyToContinue").asBoolean());
        var class3=with(CLASS_1,"sessionId","session-3");
        classCommand(api,START,class3,teacher,UUID.randomUUID());
        var present=sessionView(classCommand(api,CONFIRM,with(class3,"marks",Map.of("s1","P","s2","P","s3","P")),
            teacher,UUID.randomUUID()),"session-3");
        assertTrue(present.path("rollCall").path("readyToContinue").asBoolean());
        for (var pupil : present.path("rollCall").path("roster")) assertEquals("P",pupil.path("status").asText());
    }

    @Test void classStartDoesNotConsumeRecordedAttendanceOrAcceptAnUnknownRoster() throws Exception {
        Db db=database(); var state=service(db); var api=new ApiController(null,state); var teacher=teachingLogin("u-teacher",true);
        var legacy=with(with(CLASS_1,"studentId","s1"),"status","Justificada");
        classCommand(api,"academic-attendance",legacy,teacher,UUID.randomUUID());
        var before=classStorage(db);
        classDenied(api,START,CLASS_1,teacher,409,"attendance_already_recorded","La sesión ya tiene asistencia registrada");
        assertEquals(before,classStorage(db));
        String query="SELECT payload FROM module_state WHERE module='academic'";
        var academic=JSON.readTree(db.jdbc().queryForObject(query,String.class));
        ((com.fasterxml.jackson.databind.node.ArrayNode)academic.path("sessions").get(2).path("attendance")).remove(0);
        db.jdbc().update("UPDATE module_state SET payload=? WHERE module='academic'",JSON.writeValueAsString(academic));
        var incomplete=classStorage(db);
        classDenied(api,START,with(CLASS_1,"sessionId","session-3"),teacher,409,"roster_unavailable","La lista completa no está disponible");
        assertEquals(incomplete,classStorage(db));
    }

    @Test void incidentDraftUsesOnlyConfirmedPupilsAndSurvivesReloadForItsAuthor() throws Exception {
        String action = StudentIncidentDraft.ACTION;
        Db db = database();
        var api = new ApiController(null,service(db));
        var teacher = teachingLogin("u-teacher",true);
        var input = new java.util.LinkedHashMap<>(CLASS_1);
        input.putAll(Map.of("category","work","type","missed-work","severity","2",
            "studentIds",List.of("s2","s1"),"description","Nota privada","measures","Intervención de aula"));
        classDenied(api,action,input,null,401,"unauthorized","Autenticación requerida.");
        classCommand(api,START,CLASS_1,teacher,UUID.randomUUID());
        classDenied(api,action,input,teacher,409,"roll_call_pending","Completa la asistencia antes de continuar");
        classCommand(api,CONFIRM,with(CLASS_1,"marks",Map.of("s1","P","s2","P","s3","R")),teacher,UUID.randomUUID());
        var before = classStorage(db);
        for (var ids : List.of(List.of(),List.of("s1","s1"),List.of("s1","foreign"),List.of(1),"s1"))
            classDenied(api,action,with(input,"studentIds",ids),teacher,400,"invalid_field","Campo no válido: studentIds");
        for (var bad : Map.of("type","injury","category","none","severity","4","description","x".repeat(501)).entrySet())
            classDenied(api,action,with(input,bad.getKey(),bad.getValue()),teacher,400,"invalid_field","Campo no válido: "+bad.getKey());
        classDenied(api,action,with(with(input,"type","other"),"description"," "),teacher,400,"invalid_field","Campo no válido: description");
        for (var bad : List.of(" ", "x".repeat(501), 2, List.of("medida"))) {
            classDenied(api,action,with(input,"measures",bad),teacher,400,"invalid_field","Campo no válido: measures");
        }
        classDenied(api,ClassDisruptionDraft.ACTION,with(with(CLASS_1,"category","external"),"measures","Texto"),
            teacher,400,"invalid_fields","Campos no permitidos en el comando");
        classDenied(api,action,with(input,"author","u-tutor"),teacher,400,"invalid_fields","Campos no permitidos en el comando");
        for (String field : List.of("date","centerId","group","sessionId"))
            classDenied(api,action,with(input,field,"date".equals(field)?"2026-11-08":"elsewhere"),teacher,403,"forbidden","Acceso no autorizado");
        assertEquals(before,classStorage(db));

        UUID key = UUID.randomUUID();
        var saved = sessionView(classCommand(api,action,input,teacher,key),"session-1");
        var expected = new java.util.LinkedHashMap<>(input);
        expected.keySet().removeAll(CLASS_1.keySet());
        expected.put("id",key.toString());
        assertEquals(JSON.valueToTree(List.of(expected)),saved.path("incidentDrafts"));
        assertFalse(saved.has("studentIncidentDrafts"));
        assertFalse(saved.has("disruptionDrafts"));
        var reloaded = new ApiController(null,service(db));
        assertEquals(saved,bootstrapSession(reloaded,teacher,"session-1"));
        assertFalse(bootstrapSession(reloaded,teacher,"session-3").has("incidentDrafts"));
        var after = classStorage(db);
        assertEquals(before.get(2),after.get(2));
        assertEquals(saved,sessionView(classCommand(reloaded,action,input,teacher,key),"session-1"));
        assertEquals(409,assertThrows(ApiException.class,() ->
            classCommand(reloaded,action,with(input,"severity","3"),teacher,key)).getStatusCode().value());
        for (var login : List.of(teachingLogin("u-teacher",false),teachingLogin("u-tutor",true),
                teachingLogin("u-family",true),teachingLogin("u-student",true),teachingLogin("u-admin",true),
                teachingLogin("u-head",true),teachingLogin("u-director",true))) {
            classDenied(reloaded,action,input,login,403,"forbidden","Acceso no autorizado");
            String projection = JSON.writeValueAsString(reloaded.bootstrap(login,new org.springframework.mock.web.MockHttpServletResponse()));
            assertFalse(projection.contains("Nota privada"));
            assertFalse(projection.contains("Intervención de aula"));
            assertFalse(projection.toLowerCase(java.util.Locale.ROOT).contains("incidentdraft"));
        }
        assertEquals(after,classStorage(db));
        var legacy = new java.util.LinkedHashMap<>(input);
        legacy.remove("measures");
        var two = sessionView(classCommand(reloaded,action,legacy,teacher,UUID.randomUUID()),"session-1");
        assertFalse(two.at("/incidentDrafts/1").has("measures"));
        assertEquals("Intervención de aula", two.at("/incidentDrafts/0/measures").asText());
        var three = sessionView(classCommand(reloaded,action,with(input,"measures","x".repeat(500)),teacher,UUID.randomUUID()),"session-1");
        assertEquals(500, three.at("/incidentDrafts/2/measures").asText().length());
        classCommand(reloaded,"academic-close",Map.of("sessionId","session-1","covered","Tema","homework","Ficha"),teacher,UUID.randomUUID());
        assertFalse(bootstrapSession(reloaded,teacher,"session-1").toString().contains("Intervención de aula"));
        classDenied(reloaded,action,input,teacher,409,"session_closed","La sesión está cerrada");
        assertFalse(bootstrapSession(reloaded,teacher,"session-1").has("incidentDrafts"));
    }

    @Test void disruptionDraftIsPrivateToTheSignedAssigneeAndOnlyWritesAcademic() throws Exception {
        final String action="academic-class-disruption-draft";
        Db db=database(); var api=new ApiController(null,service(db));
        var teacher=teachingLogin("u-teacher",true);
        var input=with(with(CLASS_1,"category","equipment"),"description","  Proyector sin señal  ");
        var initial=classStorage(db);
        classDenied(api,action,input,teacher,409,"roll_call_pending","Completa la asistencia antes de continuar");
        assertEquals(initial,classStorage(db));
        classCommand(api,START,CLASS_1,teacher,UUID.randomUUID());
        var pending=classStorage(db);
        classDenied(api,action,input,teacher,409,"roll_call_pending","Completa la asistencia antes de continuar");
        assertEquals(pending,classStorage(db));
        classCommand(api,CONFIRM,with(CLASS_1,"marks",Map.of("s1","P","s2","F","s3","R")),teacher,UUID.randomUUID());
        var before=classStorage(db);
        var original=bootstrapSession(api,teacher,"session-1");
        classDenied(api,action,input,null,401,"unauthorized","Autenticación requerida.");
        for (var login : List.of(teachingLogin("u-teacher",false),teachingLogin("u-tutor",true),
                teachingLogin("u-family",true),teachingLogin("u-head",true)))
            classDenied(api,action,input,login,403,"forbidden","Acceso no autorizado");
        classDenied(api,action,with(input,"date","2026-11-08"),teacher,403,"forbidden","Acceso no autorizado");
        classDenied(api,action,with(input,"centerId","another-center"),teacher,403,"forbidden","Acceso no autorizado");
        classDenied(api,action,with(input,"studentId","s1"),teacher,400,"invalid_fields","Campos no permitidos en el comando");
        classDenied(api,action,with(input,"category","unknown"),teacher,400,"invalid_field","Campo no válido: category");
        for (var description : List.of(42," ","x".repeat(501)))
            classDenied(api,action,with(input,"description",description),teacher,400,"invalid_field","Campo no válido: description");
        assertEquals(before,classStorage(db));

        UUID key=UUID.randomUUID();
        var saved=sessionView(classCommand(api,action,input,teacher,key),"session-1");
        assertEquals(JSON.readTree("[{\"category\":\"equipment\",\"description\":\"Proyector sin señal\"}]"),saved.path("disruptionDrafts"));
        var withoutDraft=(com.fasterxml.jackson.databind.node.ObjectNode)saved.deepCopy();
        withoutDraft.remove("disruptionDrafts");
        assertEquals(original,withoutDraft);
        var reloaded=new ApiController(null,service(db));
        assertEquals(saved,bootstrapSession(reloaded,teacher,"session-1"));
        for (var login : List.of(teachingLogin("u-teacher",false),teachingLogin("u-tutor",true),
                teachingLogin("u-family",true),teachingLogin("u-student",true),teachingLogin("u-admin",true),
                teachingLogin("u-head",true),teachingLogin("u-director",true))) {
            String projection=JSON.writeValueAsString(reloaded.bootstrap(login,new org.springframework.mock.web.MockHttpServletResponse()));
            assertFalse(projection.contains("Proyector sin señal"));
            assertFalse(projection.toLowerCase(java.util.Locale.ROOT).contains("disruptiondraft"));
        }
        var after=classStorage(db);
        var beforeModules=(List<?>)before.get(0); var afterModules=(List<?>)after.get(0);
        assertEquals(beforeModules.subList(1,beforeModules.size()),afterModules.subList(1,afterModules.size()));
        var oldAcademic=(Map<?,?>)beforeModules.getFirst(); var newAcademic=(Map<?,?>)afterModules.getFirst();
        assertEquals(((Number)oldAcademic.get("REVISION")).longValue()+1,((Number)newAcademic.get("REVISION")).longValue());
        var academic=JSON.readTree((String)newAcademic.get("CAST(PAYLOAD AS CHARACTER VARYING)"));
        ((com.fasterxml.jackson.databind.node.ObjectNode)academic.path("sessions").get(0)).remove("classDisruptionDrafts");
        assertEquals(JSON.readTree((String)oldAcademic.get("CAST(PAYLOAD AS CHARACTER VARYING)")),academic);
        assertEquals((Integer)before.get(1)+1,after.get(1));
        assertEquals(before.get(2),after.get(2));
        assertEquals(saved,sessionView(classCommand(reloaded,action,input,teacher,key),"session-1"));
        var conflict=assertThrows(ApiException.class,()->classCommand(reloaded,action,with(input,"category","other"),teacher,key));
        assertEquals(409,conflict.getStatusCode().value());
        assertEquals("idempotency_conflict",conflict.code());
        assertEquals("Clave de comando reutilizada con otro contenido",conflict.getReason());
        assertEquals(after,classStorage(db));

        var optional=sessionView(classCommand(reloaded,action,with(CLASS_1,"category","other"),teacher,UUID.randomUUID()),"session-1");
        assertEquals(JSON.readTree("{\"category\":\"other\"}"),optional.path("disruptionDrafts").get(1));
        for (String category : List.of("drill","special-activity","external")) {
            var example=with(with(CLASS_1,"category",category),"description","x".repeat(500));
            var examples=sessionView(classCommand(reloaded,action,example,teacher,UUID.randomUUID()),"session-1").path("disruptionDrafts");
            assertEquals(JSON.valueToTree(Map.of("category",category,"description","x".repeat(500))),examples.get(examples.size()-1));
        }
        classCommand(reloaded,"academic-close",Map.of("sessionId","session-1","covered","Tema","homework","Ficha"),teacher,UUID.randomUUID());
        var closed=classStorage(db);
        classDenied(reloaded,action,input,teacher,409,"session_closed","La sesión está cerrada");
        assertFalse(bootstrapSession(reloaded,teacher,"session-1").has("disruptionDrafts"));
        assertFalse(sessionView(classCommand(reloaded,action,input,teacher,key),"session-1").has("disruptionDrafts"));
        assertEquals(closed,classStorage(db));
    }

    private static List<?> classStorage(Db db) {
        return List.of(db.jdbc().queryForList("SELECT module, revision, CAST(payload AS VARCHAR) FROM module_state ORDER BY module"),
            db.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class),
            db.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class));
    }

    private static void classDenied(ApiController api, String action, Map<String,Object> input,
            org.springframework.security.core.Authentication login, int status, String code, String message) {
        var failure=assertThrows(ApiException.class,()->classCommand(api,action,input,login,UUID.randomUUID()));
        assertEquals(status,failure.getStatusCode().value());
        assertEquals(code,failure.code());
        assertEquals(message,failure.getReason());
    }

    @Test void c04AuditPersistsSuccessAndResourceWithoutRewritingLegacyEventsOrDenials() throws Exception {
        Db db=database(); ReviewState first=service(db); var mapper=new ObjectMapper();
        String familySql="SELECT payload FROM module_state WHERE module='family'";
        var family=(com.fasterxml.jackson.databind.node.ObjectNode)mapper.readTree(db.jdbc().queryForObject(familySql,String.class));
        family.putArray("c04Audit").addObject().put("action","attendance").put("actor","u-teacher")
            .put("sessionId","session-3").put("studentId","s1").put("at","2026-11-09T08:00:00Z")
            .put("before","Tardanza").put("after","Presente").put("commandId","legacy-command");
        var legacy=family.path("c04Audit").get(0).deepCopy();
        db.jdbc().update("UPDATE module_state SET payload=? WHERE module='family'",mapper.writeValueAsString(family));
        var grant=Map.<String,Object>of("centerId","demo-campus","group","3A","familyId","u-family","studentId","s1","version",0);
        var revoke=new java.util.LinkedHashMap<>(grant); revoke.put("version",1);
        var attendance=Map.<String,Object>of("centerId","demo-campus","group","3A","sessionId","session-1","studentId","s1","status","Ausente");
        UUID mark=UUID.randomUUID(), approve=UUID.randomUUID(), withdraw=UUID.randomUUID();
        first.execute("academic-attendance",attendance,"u-teacher",mark);
        first.execute("family-attendance-grant",grant,"u-director",approve);
        first.execute("family-attendance-revoke",revoke,"u-director",withdraw);
        var restarted=service(db);
        restarted.execute("academic-attendance",attendance,"u-teacher",mark);
        restarted.execute("family-attendance-grant",grant,"u-director",approve);
        String beforeDenial=db.jdbc().queryForObject(familySql,String.class);
        var denied=assertThrows(ApiException.class,()->restarted.execute("family-attendance-grant",grant,"u-admin",UUID.randomUUID()));
        assertEquals(403,denied.getStatusCode().value());
        assertEquals(beforeDenial,db.jdbc().queryForObject(familySql,String.class));
        assertEquals(3,db.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class));
        assertEquals(0,db.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class));
        var events=mapper.readTree(beforeDenial).path("c04Audit");
        assertEquals(4,events.size()); assertEquals(legacy,events.get(0));
        var actions=List.of("attendance","grant","revoke");
        var actors=List.of("u-teacher","u-director","u-director");
        var ids=List.of(mark,approve,withdraw);
        for (int i=0;i<3;i++) {
            var event=events.get(i+1);
            assertEquals("SUCCESS",event.path("result").asText());
            assertEquals(actions.get(i),event.path("action").asText());
            assertEquals(actors.get(i),event.path("actor").asText());
            assertEquals(ids.get(i).toString(),event.path("commandId").asText());
            assertDoesNotThrow(()->java.time.Instant.parse(event.path("at").asText()));
            assertTrue(event.has("before") && event.has("after"));
        }
        assertEquals(mapper.valueToTree(Map.of("type","session-attendance","sessionId","session-1","studentId","s1")),events.get(1).path("resource"));
        assertEquals("session-1",events.get(1).path("sessionId").asText());
        assertEquals("s1",events.get(1).path("studentId").asText());
        assertEquals("Presente",events.get(1).path("before").asText());
        assertEquals("Ausente",events.get(1).path("after").asText());
        var scopedGrant=mapper.valueToTree(Map.of("type","family-attendance-grant","centerId","demo-campus","group","3A",
            "familyId","u-family","studentId","s1","category","C04"));
        assertEquals(scopedGrant,events.get(2).path("resource")); assertEquals(scopedGrant,events.get(3).path("resource"));
        assertTrue(events.get(2).path("after").path("active").asBoolean());
        assertFalse(events.get(3).path("after").path("active").asBoolean());
        Map<?,?> publicFamily=(Map<?,?>)restarted.snapshot("u-director").get("family");
        assertFalse(publicFamily.containsKey("c04Audit"));
    }

    @Test void attendanceUsesAuthorizedSessionDateAndPreservesLegacyFixtures() throws Exception {
        Db db=database(); var state=service(db); var mapper=new ObjectMapper();
        String query="SELECT payload FROM module_state WHERE module='academic'";
        var academic=mapper.readTree(db.jdbc().queryForObject(query,String.class));
        ((com.fasterxml.jackson.databind.node.ObjectNode)academic.path("sessions").get(0)).remove("date");
        var closed=(com.fasterxml.jackson.databind.node.ObjectNode)academic.path("sessions").get(1);
        var pending=(com.fasterxml.jackson.databind.node.ObjectNode)academic.path("sessions").get(2);
        closed.remove("date");
        ((com.fasterxml.jackson.databind.node.ObjectNode)closed.path("attendance").get(0)).put("status","Se ha ido");
        pending.put("date","2026-11-08");
        db.jdbc().update("UPDATE module_state SET payload=? WHERE module='academic'",mapper.writeValueAsString(academic));
        state.execute("family-attendance-grant",Map.of("centerId","demo-campus","group","3A","familyId","u-family","studentId","s1","version",0),
            "u-director",UUID.randomUUID());
        assertEquals("2026-11-09",mapper.valueToTree(state.snapshot("u-teacher")).path("academic").path("sessions").get(0).path("date").asText());
        var command=Map.<String,Object>of("centerId","demo-campus","group","3A","sessionId","session-3","studentId","s1","status","Justificada","date","2026-11-08");
        UUID key=UUID.randomUUID(); state.execute("academic-attendance",command,"u-teacher",key);
        state.execute("academic-attendance",command,"u-teacher",key);
        var days=service(db).familyAttendance("u-family","demo-campus","3A","s1");
        assertEquals(List.of("2026-11-09","2026-11-08"),days.stream().map(row->row.get("date")).toList());
        assertEquals(List.of("Se ha ido","Justificada"),days.stream().map(row->row.get("status")).toList());
        var audit=mapper.readTree(db.jdbc().queryForObject("SELECT payload FROM module_state WHERE module='family'",String.class)).path("c04Audit");
        assertEquals(2,audit.size());
        assertEquals("u-teacher",audit.get(1).path("actor").asText());
        assertEquals("Justificada",audit.get(1).path("after").asText());
        var outside=new java.util.LinkedHashMap<>(command); outside.put("date","2026-11-09");
        String saved=db.jdbc().queryForObject(query,String.class);
        long revisions=db.jdbc().queryForObject("SELECT SUM(revision) FROM module_state",Long.class);
        var denied=assertThrows(ApiException.class,()->state.execute("academic-attendance",outside,"u-teacher",UUID.randomUUID()));
        assertEquals(409,denied.getStatusCode().value()); assertEquals("session_date_mismatch",denied.code());
        var legacyOutside=new java.util.LinkedHashMap<>(command);
        legacyOutside.remove("date");
        var legacyDenied=assertThrows(ApiException.class,()->state.execute("academic-attendance",legacyOutside,"u-teacher",UUID.randomUUID()));
        assertEquals(409,legacyDenied.getStatusCode().value()); assertEquals("session_date_mismatch",legacyDenied.code());
        assertEquals("La sesión no pertenece a la fecha operativa",legacyDenied.getReason());
        for (Object badDate : java.util.Arrays.asList(null,"", "2026-02-29", "2026-11-08T00:00:00Z", 20261108)) {
            var malformed=new java.util.LinkedHashMap<>(command);
            malformed.put("date",badDate);
            var bad=assertThrows(ApiException.class,()->state.execute("academic-attendance",malformed,"u-teacher",UUID.randomUUID()));
            assertEquals(400,bad.getStatusCode().value()); assertEquals("invalid_attendance_date",bad.code());
        }
        var unapproved=new java.util.LinkedHashMap<>(command); unapproved.put("status","Desconocida");
        var invalid=assertThrows(ApiException.class,()->state.execute("academic-attendance",unapproved,"u-teacher",UUID.randomUUID()));
        assertEquals(400,invalid.getStatusCode().value()); assertEquals("invalid_status",invalid.code());
        for (var scope : Map.of("centerId","otro-centro","group","3B","sessionId","session-2","studentId","otro-alumno").entrySet()) {
            var unauthorized=new java.util.LinkedHashMap<>(command);
            unauthorized.put(scope.getKey(),scope.getValue());
            var forbidden=assertThrows(ApiException.class,()->state.execute("academic-attendance",unauthorized,"u-teacher",key));
            assertEquals(403,forbidden.getStatusCode().value()); assertEquals("forbidden",forbidden.code());
        }
        var alternate=new java.util.LinkedHashMap<>(command); alternate.put("status","Presente");
        var conflict=assertThrows(ApiException.class,()->state.execute("academic-attendance",alternate,"u-teacher",key));
        assertEquals(409,conflict.getStatusCode().value()); assertEquals("idempotency_conflict",conflict.code());
        assertEquals(saved,db.jdbc().queryForObject(query,String.class));
        assertEquals(revisions,db.jdbc().queryForObject("SELECT SUM(revision) FROM module_state",Long.class));
        assertEquals(2,db.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class));
        assertEquals(0,db.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class));
        state.execute("family-attendance-revoke",Map.of("centerId","demo-campus","group","3A","familyId","u-family","studentId","s1","version",1),
            "u-director",UUID.randomUUID());
        var revoked=assertThrows(ApiException.class,()->state.familyAttendance("u-family","demo-campus","3A","s1"));
        assertEquals(403,revoked.getStatusCode().value()); assertEquals("forbidden",revoked.code());
        assertTrue(mapper.valueToTree(state.snapshot("u-family")).path("family").path("attendance").isEmpty());
    }

    @Test void committedStateSurvivesServiceReloadAndReceiptReplayDoesNotDoubleReceive() {
        Db db=database(); ReviewState first=service(db); UUID command=UUID.randomUUID();
        first.execute("erp-receive",Map.of("id","po-demo"),"u-admin",command);
        ReviewState restarted=service(db);
        Map<?,?> erp=(Map<?,?>)restarted.snapshot("u-admin").get("erp");
        Map<?,?> item=(Map<?,?>)((java.util.List<?>)erp.get("inventory")).get(0);
        assertEquals(290,((Number)item.get("quantity")).intValue());
        restarted.execute("erp-receive",Map.of("id","po-demo"),"u-admin",command);
        Map<?,?> after=(Map<?,?>)restarted.snapshot("u-admin").get("erp");
        Map<?,?> unchanged=(Map<?,?>)((java.util.List<?>)after.get("inventory")).get(0);
        assertEquals(290,((Number)unchanged.get("quantity")).intValue());
    }

    @Test void rejectedUnauthorizedCommandLeavesPersistedStateAndOutboxUnchanged() {
        Db db=database(); ReviewState state=service(db);
        Map<?,?> before=(Map<?,?>)state.snapshot("u-admin").get("erp");
        assertThrows(RuntimeException.class,()->state.execute("erp-receive",Map.of("id","po-demo"),"u-teacher",UUID.randomUUID()));
        Map<?,?> after=(Map<?,?>)state.snapshot("u-admin").get("erp");
        assertEquals(before.get("inventory"),after.get("inventory"));
        assertEquals(0,db.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class));
        assertEquals(0,db.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class));
        assertEquals(0L,db.jdbc().queryForObject("SELECT SUM(revision) FROM module_state",Long.class));
    }

    @Test void assignmentAndDurableNotificationOutboxCommitTogether() {
        Db db=database(); ReviewState state=service(db);
        var input=Map.<String,Object>of("sessionId","session-1","teacherId","u-tutor");
        assertThrows(ApiException.class,()->state.execute("academic-assign",input,"u-admin",UUID.randomUUID()));
        assertEquals(0,db.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class));
        state.execute("academic-coverage-offer",input,"u-head",UUID.randomUUID());
        var id=state.coverageOffers("u-tutor").getFirst().get("id");
        state.execute("academic-coverage-respond",Map.of("offerId",id,"decision","ACCEPTED"),"u-tutor",UUID.randomUUID());
        assertEquals(2,db.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class));
        assertEquals(2,db.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class));
    }

    @Test void coverageOfferPersistsARecipientOnlyNoticeWithoutChangingTheAssignment() throws Exception {
        Db db=database(); var state=service(db); var mapper=new ObjectMapper();
        var input=Map.<String,Object>of("sessionId","session-1","teacherId","u-tutor");
        UUID command=UUID.randomUUID();
        state.execute("academic-coverage-offer",input,"u-head",command);
        var restarted=service(db);
        var bootstrap=mapper.valueToTree(restarted.execute("academic-coverage-offer",input,"u-head",command));
        assertFalse(bootstrap.path("academic").has("coverageOffers"));
        var academic=mapper.readTree(db.jdbc().queryForObject("SELECT payload FROM module_state WHERE module='academic'",String.class));
        assertEquals("u-teacher",academic.path("sessions").get(0).path("teacherId").asText());
        var offers=academic.path("coverageOffers"); assertEquals(1,offers.size());
        var offer=offers.get(0);
        assertEquals("session-1",offer.path("sessionId").asText());
        assertEquals("u-head",offer.path("offeredBy").asText());
        assertEquals("u-tutor",offer.path("recipientId").asText());
        assertEquals("PENDING",offer.path("status").asText());
        var event=mapper.readTree(db.jdbc().queryForObject("SELECT payload FROM outbox",String.class));
        assertEquals(offer.path("id").asText(),event.path("eventId").asText());
        assertEquals(offer.path("id").asText(),db.jdbc().queryForObject("SELECT event_id FROM outbox",UUID.class).toString());
        assertEquals("u-tutor",event.path("recipientId").asText());
        assertEquals(1,db.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class));
        assertEquals(1L,db.jdbc().queryForObject("SELECT SUM(revision) FROM module_state",Long.class));
    }

    @Test void coverageOfferRejectsUnauthorizedClosedAndOverlappingRequestsWithoutWrites() throws Exception {
        Db db=database(); var state=service(db); var mapper=new ObjectMapper();
        String query="SELECT payload FROM module_state WHERE module='academic'";
        var academic=mapper.readTree(db.jdbc().queryForObject(query,String.class));
        var sessions=academic.path("sessions");
        ((com.fasterxml.jackson.databind.node.ObjectNode)sessions.get(0)).put("time","09:45–10:15");
        ((com.fasterxml.jackson.databind.node.ObjectNode)sessions.get(2)).put("centerId","otro-centro");
        db.jdbc().update("UPDATE module_state SET payload=? WHERE module='academic'",mapper.writeValueAsString(academic));
        String before=db.jdbc().queryForObject(query,String.class);
        record Denial(String actor,String session,String teacher,int status,String code) {}
        for (var denial : List.of(new Denial("u-teacher","session-1","u-tutor",403,"forbidden"),
                new Denial("u-admin","session-1","u-tutor",403,"forbidden"),
                new Denial("u-head","session-3","u-tutor",403,"forbidden"),
                new Denial("u-head","session-1","u-director",403,"forbidden"),
                new Denial("u-head","session-2","u-tutor",409,"session_closed"),
                new Denial("u-head","session-1","u-tutor",409,"timetable_conflict"))) {
            var failure=assertThrows(ApiException.class,()->state.execute("academic-coverage-offer",
                Map.of("sessionId",denial.session(),"teacherId",denial.teacher()),denial.actor(),UUID.randomUUID()));
            assertEquals(denial.status(),failure.getStatusCode().value());
            assertEquals(denial.code(),failure.code());
        }
        assertEquals(before,db.jdbc().queryForObject(query,String.class));
        assertEquals(0,db.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class));
        assertEquals(0,db.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class));
        assertEquals(0L,db.jdbc().queryForObject("SELECT SUM(revision) FROM module_state",Long.class));
    }

    @Test void issuedCoverageIdentifiesOnlyTheCurrentlyAssignedAcceptedSubstitution() throws Exception {
        for (String decision : List.of("REJECTED","ACCEPTED")) {
            Db db=database(); var api=new ApiController(null,service(db));
            var head=teachingLogin("u-head",true); var tutor=teachingLogin("u-tutor",true);
            classCommand(api,"academic-coverage-offer",Map.of("sessionId","session-1","teacherId","u-tutor"),head,UUID.randomUUID());
            var pending=issuedCoverage(api,head);
            assertEquals("PENDING",pending.path("status").asText());
            assertFalse(pending.has("acceptance"));
            var answer=Map.<String,Object>of("offerId",pending.path("id").asText(),"decision",decision);
            UUID key=UUID.randomUUID();
            classCommand(api,"academic-coverage-respond",answer,tutor,key);
            classCommand(api,"academic-coverage-respond",answer,tutor,key);
            var beforeRead=classStorage(db);
            var issued=issuedCoverage(api,head);
            assertEquals(decision,issued.path("status").asText());
            assertEquals("session-1",issued.path("sessionId").asText());
            assertEquals("2026-11-09",issued.path("date").asText());
            assertEquals("09:00–09:50",issued.path("time").asText());
            boolean accepted="ACCEPTED".equals(decision);
            assertEquals(accepted,issued.path("schedule").path("assignedToRecipient").booleanValue());
            if (accepted) assertEquals(JSON.readTree("""
                {"teacherName":"Clara Romero","subject":"Matemáticas"}
                """),issued.path("acceptance"));
            else assertFalse(issued.has("acceptance"));
            var recipient=JSON.valueToTree(api.coverageOffers(tutor,new org.springframework.mock.web.MockHttpServletResponse()));
            assertFalse(recipient.path("offers").get(0).has("acceptance"));
            for (var denied : List.of(tutor,teachingLogin("u-head",false))) {
                var failure=assertThrows(ApiException.class,()->issuedCoverage(api,denied));
                assertEquals(403,failure.getStatusCode().value());
                assertEquals("forbidden",failure.code());
            }
            assertEquals(beforeRead,classStorage(db));
            int headNotices=0;
            for (String payload : db.jdbc().queryForList("SELECT payload FROM outbox",String.class)) {
                var notice=JSON.readTree(payload);
                if (!"u-head".equals(notice.path("recipientId").asText())) continue;
                headNotices++;
                assertEquals(accepted ? "Cobertura aceptada" : "Cobertura rechazada",notice.path("title").asText());
            }
            assertEquals(1,headNotices);
            if (accepted) {
                classCommand(api,"academic-assign",Map.of("sessionId","session-1","teacherId","u-teacher"),head,UUID.randomUUID());
                var stale=issuedCoverage(api,head);
                assertEquals("ACCEPTED",stale.path("status").asText());
                assertFalse(stale.path("schedule").path("assignedToRecipient").booleanValue());
                assertFalse(stale.has("acceptance"));
            }
        }
    }

    private static com.fasterxml.jackson.databind.JsonNode issuedCoverage(ApiController api,
            org.springframework.security.core.Authentication login) {
        var response=new org.springframework.mock.web.MockHttpServletResponse();
        var offers=JSON.valueToTree(api.issuedCoverageOffers(login,response)).path("offers");
        assertEquals(200,response.getStatus());
        assertEquals("no-store",response.getHeader("Cache-Control"));
        assertEquals(1,offers.size());
        return offers.get(0);
    }

    @Test void issuedCoverageDoesNotReviveAnOlderAcceptanceForTheSameOccurrence() throws Exception {
        Db db=database(); var api=new ApiController(null,service(db));
        var head=teachingLogin("u-head",true); var tutor=teachingLogin("u-tutor",true);
        var current=new java.util.ArrayList<List<String>>();
        String first=issueAndAcceptCoverage(api,head,tutor,"session-1");
        current.add(acceptanceIds(issuedCoverageHistory(api,head)));
        String other=issueAndAcceptCoverage(api,head,tutor,"session-3");
        current.add(acceptanceIds(issuedCoverageHistory(api,head)));
        classCommand(api,"academic-assign",Map.of("sessionId","session-1","teacherId","u-teacher"),head,UUID.randomUUID());
        assertTrue(bootstrapSession(api,tutor,"session-1").isMissingNode());
        current.add(acceptanceIds(issuedCoverageHistory(api,head)));
        String replacement=issueAndAcceptCoverage(api,head,tutor,"session-1");
        assertNotEquals(first,replacement);
        var beforeRead=classStorage(db);
        var history=issuedCoverageHistory(api,head);
        current.add(acceptanceIds(history));
        assertEquals(3,history.size());
        for (int i=0;i<3;i++) {
            var row=history.get(i);
            assertEquals(List.of(first,other,replacement).get(i),row.path("id").asText());
            assertEquals(List.of("session-1","session-3","session-1").get(i),row.path("sessionId").asText());
            assertEquals("2026-11-09",row.path("date").asText());
            assertEquals(List.of("09:00–09:50","11:20–12:10","09:00–09:50").get(i),row.path("time").asText());
            assertEquals("ACCEPTED",row.path("status").asText());
        }
        assertEquals(beforeRead,classStorage(db));
        var bodies=new java.util.ArrayList<String>();
        for (String payload : db.jdbc().queryForList("SELECT payload FROM outbox",String.class)) {
            var event=JSON.readTree(payload);
            if (!"u-head".equals(event.path("recipientId").asText())) continue;
            assertEquals("Cobertura aceptada",event.path("title").asText());
            bodies.add(event.path("body").asText());
        }
        assertEquals(3,bodies.size());
        assertEquals(java.util.Set.of("Oferta "+first+" · Matemáticas · 2026-11-09 · 09:00–09:50",
            "Oferta "+other+" · Ciencias · 2026-11-09 · 11:20–12:10",
            "Oferta "+replacement+" · Matemáticas · 2026-11-09 · 09:00–09:50"),java.util.Set.copyOf(bodies));
        assertEquals(List.of(1,2,1,2),current.stream().map(List::size).toList());
        assertEquals(List.of(List.of(first),List.of(first,other),List.of(other),List.of(other,replacement)),current);
    }

    private static String issueAndAcceptCoverage(ApiController api, org.springframework.security.core.Authentication head,
            org.springframework.security.core.Authentication tutor,String sessionId) {
        classCommand(api,"academic-coverage-offer",Map.of("sessionId",sessionId,"teacherId","u-tutor"),head,UUID.randomUUID());
        var pending=issuedCoverageHistory(api,head).getLast();
        assertEquals(sessionId,pending.path("sessionId").asText());
        assertEquals("PENDING",pending.path("status").asText());
        assertFalse(pending.has("acceptance"));
        String offer=pending.path("id").asText();
        var bootstrap=classCommand(api,"academic-coverage-respond",Map.of("offerId",offer,"decision","ACCEPTED"),tutor,UUID.randomUUID());
        assertEquals("u-tutor",sessionView(bootstrap,sessionId).path("teacherId").asText());
        return offer;
    }

    private static java.util.List<com.fasterxml.jackson.databind.JsonNode> issuedCoverageHistory(ApiController api,
            org.springframework.security.core.Authentication head) {
        var response=new org.springframework.mock.web.MockHttpServletResponse();
        var offers=JSON.valueToTree(api.issuedCoverageOffers(head,response)).path("offers");
        assertEquals(200,response.getStatus());
        assertEquals("no-store",response.getHeader("Cache-Control"));
        assertTrue(offers.isArray());
        var history=new java.util.ArrayList<com.fasterxml.jackson.databind.JsonNode>();
        offers.forEach(history::add);
        return history;
    }

    private static List<String> acceptanceIds(List<com.fasterxml.jackson.databind.JsonNode> offers) {
        return offers.stream().filter(row -> row.has("acceptance")).map(row -> row.path("id").asText()).toList();
    }

    @Test void coverageResponseRevalidatesCurrentSessionAndSlotBeforeAnyWrite() throws Exception {
        var mapper=new ObjectMapper();
        String query="SELECT payload FROM module_state WHERE module='academic'";
        for (String code : List.of("session_closed","coverage_session_changed","timetable_conflict","coverage_already_answered")) {
            Db db=database(); var state=service(db);
            state.execute("academic-coverage-offer",Map.of("sessionId","session-1","teacherId","u-tutor"),"u-head",UUID.randomUUID());
            var academic=mapper.readTree(db.jdbc().queryForObject(query,String.class));
            var first=(com.fasterxml.jackson.databind.node.ObjectNode)academic.path("sessions").get(0);
            var second=(com.fasterxml.jackson.databind.node.ObjectNode)academic.path("sessions").get(1);
            var offer=(com.fasterxml.jackson.databind.node.ObjectNode)academic.path("coverageOffers").get(0);
            switch (code) {
                case "session_closed" -> first.put("closed",true);
                case "coverage_session_changed" -> first.put("time","09:05–09:45");
                case "timetable_conflict" -> second.put("time","09:45–10:15");
                default -> offer.put("status","UNKNOWN");
            }
            String before=mapper.writeValueAsString(academic);
            db.jdbc().update("UPDATE module_state SET payload=? WHERE module='academic'",before);
            var input=Map.<String,Object>of("offerId",offer.path("id").asText(),"decision","ACCEPTED");
            var failure=assertThrows(ApiException.class,()->state.execute("academic-coverage-respond",input,"u-tutor",UUID.randomUUID()));
            assertEquals(409,failure.getStatusCode().value()); assertEquals(code,failure.code());
            assertEquals(before,db.jdbc().queryForObject(query,String.class));
            assertEquals(1,db.jdbc().queryForObject("SELECT COUNT(*) FROM outbox",Integer.class));
            assertEquals(1,db.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class));
            assertEquals(1L,db.jdbc().queryForObject("SELECT SUM(revision) FROM module_state",Long.class));
        }
    }

    @Test void familyConversationIsNotEnabledByTheAttendanceSlice() {
        Db db=database(); ReviewState state=service(db);
        var input=Map.<String,Object>of("message","Hola","threadId","thread-s1-family-tutor","studentId","s1");
        for (String actor : List.of("u-family","u-tutor")) {
            assertThrows(ApiException.class, () -> state.execute("family-message",input,actor,UUID.randomUUID()));
            assertFalse(state.snapshot(actor).get("family").toString().contains("thread-s1-family-tutor"));
        }
        assertEquals(0,db.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class));
    }

    @Test void crossThreadAndUnassignedMessagesRejectWithoutChangingAggregateOrReceipt() {
        Db db=database(); ReviewState state=service(db);
        String before=db.jdbc().queryForObject("SELECT payload FROM module_state WHERE module='family'",String.class);
        assertThrows(RuntimeException.class,()->state.execute("family-message",Map.of("message","No","threadId","other-thread","studentId","s2"),"u-family",UUID.randomUUID()));
        assertThrows(RuntimeException.class,()->state.execute("family-message",Map.of("message","No","threadId","thread-s1-family-tutor","studentId","s1"),"u-teacher",UUID.randomUUID()));
        assertEquals(before,db.jdbc().queryForObject("SELECT payload FROM module_state WHERE module='family'",String.class));
        assertEquals(0,db.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts",Integer.class));
        assertFalse(state.snapshot("u-family").get("family").toString().contains("thread-s1-family-tutor"));
        assertFalse(state.snapshot("u-teacher").get("family").toString().contains("<script>alert(1)</script>"));
    }

    @Test void legacyConversationRemainsStoredButIsNotProjected() throws Exception {
        Db db=database(); ReviewState seeded=service(db);
        String payload=db.jdbc().queryForObject("SELECT payload FROM module_state WHERE module='family'",String.class);
        Map<String,Object> family=new ObjectMapper().readValue(payload,new com.fasterxml.jackson.core.type.TypeReference<>(){});
        family.remove("threads"); Map<String,Object> legacy=(Map<String,Object>)((java.util.List<?>)family.get("messages")).get(0);
        legacy.remove("threadId"); legacy.remove("studentId"); legacy.remove("senderId");
        db.jdbc().update("UPDATE module_state SET payload=? WHERE module='family'",new ObjectMapper().writeValueAsString(family));
        ReviewState restarted=service(db);
        Map<?,?> familyView=(Map<?,?>)restarted.snapshot("u-family").get("family");
        Map<?,?> tutorView=(Map<?,?>)restarted.snapshot("u-tutor").get("family");
        assertFalse(familyView.toString().contains("<script>alert(1)</script>"));
        assertFalse(familyView.toString().contains("thread-s1-family-tutor"));
        assertFalse(tutorView.toString().contains("<script>alert(1)</script>"));
    }

    @Test void familySnapshotDeniesGradesAndIncidentsWithoutSeparateGrant() {
        ReviewState state=service(database());
        Map<?,?> snapshot=state.snapshot("u-family");
        Map<?,?> academic=(Map<?,?>)snapshot.get("academic");
        assertTrue(((java.util.List<?>)academic.get("sessions")).isEmpty());
        assertFalse(academic.toString().contains("incident"));
        assertFalse(academic.toString().contains("8,5"));
        assertFalse(academic.toString().contains("Daniel"));
    }
}
