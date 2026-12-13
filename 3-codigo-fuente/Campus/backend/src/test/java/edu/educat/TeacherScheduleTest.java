package edu.educat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.transaction.support.TransactionTemplate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

class TeacherScheduleTest {
    private static final String A = "staff-a", B = "staff-b", C = "staff-c";
    private static final String DAY = "2026-12-14";
    private static final Clock NOW = Clock.fixed(Instant.parse("2026-12-13T23:15:00Z"), ZoneOffset.UTC);
    private final ObjectMapper json = new ObjectMapper();
    private final String schema = "jornada_" + UUID.randomUUID().toString().replace("-", "");
    private DriverManagerDataSource ds;
    private JdbcTemplate db;
    private TransactionTemplate tx;
    private TeacherSchedule service;

    @BeforeEach void fixture() {
        String url = System.getenv("TEACHER_CLOCK_TEST_JDBC_URL");
        assumeTrue(url != null, "Requiere PostgreSQL de pruebas");
        assertTrue(url.matches("jdbc:postgresql://[^/]+/educat_demo_[a-z0-9_]+"));
        ds = new DriverManagerDataSource(url, System.getenv("TEACHER_CLOCK_TEST_JDBC_USER"),
                System.getenv("TEACHER_CLOCK_TEST_JDBC_PASSWORD"));
        db = new JdbcTemplate(ds);
        db.execute("CREATE SCHEMA " + schema);
        ds.setSchema(schema);
        tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
        new ResourceDatabasePopulator(new ClassPathResource("db/migration/V1__baseline_core.sql"),
                new ClassPathResource("db/migration/V2__academic_commands.sql"),
                new ClassPathResource("db/migration/V6__staff_directory.sql"),
                new ClassPathResource("db/migration/V8__teacher_schedule.sql")).execute(ds);
        for (String id : List.of(A,B,C)) {
            db.update("INSERT INTO users VALUES (?, 'unused', true)", id);
            db.update("INSERT INTO accounts VALUES (?,?,?,'docente',null,null)", id,id,role(id));
            db.update("INSERT INTO authorities VALUES (?,?)", id,authority(id));
        }
        tx.executeWithoutResult(status -> {
            db.queryForObject("SELECT set_config('educat.today',?,true)",String.class,DAY);
            db.queryForObject("SELECT set_config('educat.teacher',?,true)",String.class,A);
            db.queryForObject("SELECT set_config('educat.tutor',?,true)",String.class,B);
            new ResourceDatabasePopulator(new ClassPathResource("teacher-schedule.sql")).execute(ds);
            db.update("INSERT INTO academic_teacher_account SELECT * FROM muestra_cuentas");
            db.update("INSERT INTO academic_student_label SELECT * FROM muestra_alumnos");
            db.update("""
                INSERT INTO academic_occurrence(id,center_id,group_id,subject_id,teacher_id,substitute_id,class_day,starts_at,ends_at,room)
                SELECT id,center_id,group_id,subject_id,teacher_id,substitute_id,class_day,starts_at,ends_at,room FROM muestra_clases
                """);
        });
        service = new TeacherSchedule(db,json,NOW);
    }

    @AfterEach void cleanup() {
        if (db!=null) {
            ds.setSchema(null);
            db.execute("DROP SCHEMA " + schema + " CASCADE");
        }
    }

    private static String role(String id) { return B.equals(id) ? "tutor" : "teacher"; }
    private static String authority(String id) { return B.equals(id) ? "ROLE_TUTOR" : "ROLE_TEACHER"; }
    private static UsernamePasswordAuthenticationToken auth(String id) {
        return new UsernamePasswordAuthenticationToken(id, "", List.of(new SimpleGrantedAuthority(authority(id))));
    }

    private JsonNode bootstrap(String id) {
        return json.valueToTree(service.bootstrap(auth(id),Map.of("id",id,"name",id,"role",role(id))));
    }

    private JsonNode slots(String id) {
        return bootstrap(id).at("/state/academic/sessions");
    }

    private Map<String,Object> scope(JsonNode slot) {
        var scope = new LinkedHashMap<String,Object>();
        scope.put("sessionId",slot.path("id").asText());
        for (String key : List.of("centerId","group","date")) scope.put(key,slot.path(key).asText());
        return scope;
    }

    private Map<String,Object> with(Map<String,Object> original, String key, Object value) {
        var input = new LinkedHashMap<>(original);
        input.put(key,value);
        return input;
    }

    private void run(String id,String cmd,Map<String,Object> payload,UUID key) {
        tx.executeWithoutResult(status -> service.execute(auth(id),cmd,payload,key));
    }

    private void run(String id,String cmd,Map<String,Object> payload) {
        run(id,cmd,payload,UUID.randomUUID());
    }

    @Test void weekIsOrderedAndOnlyEffectiveTeacherCanStartToday() {
        assertEquals(DAY,bootstrap(A).path("today").asText());
        var list = slots(A);
        assertEquals(7,list.size());
        assertEquals(6,bootstrap(A).path("students").size());
        assertEquals(4,bootstrap(B).path("students").size());
        assertEquals(1,slots(B).size());
        assertTrue(slots(C).isEmpty());
        assertFalse(bootstrap(C).at("/capabilities/teacherDay").asBoolean());
        assertEquals("08:00–08:50",list.get(0).path("time").asText());
        assertEquals("5B",list.get(1).path("group").asText());
        assertTrue(list.get(2).path("substitution").asBoolean());
        assertTrue(slots(B).get(0).path("substitution").asBoolean());
        assertFalse(list.get(6).has("startClassAvailable"));
        var assigned = scope(list.get(2));
        String start = AcademicClassSession.START;
        assertThrows(ApiException.class, () -> run(B,start,assigned));
        assertThrows(ApiException.class, () -> run(C,start,assigned));
        assertThrows(ApiException.class, () -> run(A,start,with(assigned,"centerId","100")));
        assertThrows(ApiException.class, () -> run(A,start,with(assigned,"group","5B")));
        assertThrows(ApiException.class, () -> run(A,start,scope(list.get(6))));
        assertThrows(ApiException.class, () -> run(A,start,with(scope(list.get(6)),"date",DAY)));
        assertEquals(0,db.queryForObject("SELECT count(*) FROM command_receipts",Integer.class));
        run(A,start,assigned);
        assertThrows(DataIntegrityViolationException.class, () -> db.update(
            "UPDATE academic_occurrence SET substitute_id=NULL WHERE id=?",
            UUID.fromString(assigned.get("sessionId").toString())));
        db.update("UPDATE academic_teaching SET ends_on=?::date",DAY);
        assertEquals(1,slots(A).size());
        assertTrue(slots(B).isEmpty());
        db.update("UPDATE academic_tutorship SET ends_on=?::date",DAY);
        assertTrue(slots(A).isEmpty());
    }

    @Test void exactRosterPrivateDraftsAndCloseSurviveRestartAndRetries() {
        var scope = scope(slots(A).get(0));
        String start = AcademicClassSession.START, confirm = AcademicClassSession.CONFIRM;
        var roll = with(scope,"marks",Map.of("student-86101","P","student-86102","F"));
        assertThrows(ApiException.class, () -> run(A,confirm,roll));
        var key = UUID.randomUUID();
        run(A,start,scope,key);
        run(A,start,scope,key);
        assertThrows(ApiException.class, () -> run(A,start,scope(slots(A).get(1)),key));
        assertThrows(ApiException.class, () -> run(A,start,scope));
        assertThrows(ApiException.class, () -> run(A,"academic-close",scope));
        assertThrows(ApiException.class, () -> run(A,confirm,with(scope,"marks",Map.of("student-86101","P"))));
        assertThrows(ApiException.class, () -> run(A,confirm,with(scope,"marks",Map.of("student-86101","P","student-86107","S"))));
        assertEquals(1,db.queryForObject("SELECT count(*) FROM command_receipts",Integer.class));
        run(A,confirm,roll);
        var draft = with(scope,"category","equipment");
        run(A,ClassDisruptionDraft.ACTION,with(draft,"description","Proyector"));
        var incident = new LinkedHashMap<>(scope);
        incident.putAll(Map.of("category","behavior","type","interrupts","severity","1","studentIds",List.of("student-86101")));
        assertThrows(ApiException.class, () -> run(A,StudentIncidentDraft.ACTION,with(incident,"studentIds",List.of("student-86103"))));
        incident.put("measures","  Acuerdo de aula  ");
        run(A,StudentIncidentDraft.ACTION,incident);
        service = new TeacherSchedule(db,json,NOW);
        var saved = slots(A).get(0);
        assertEquals("F", saved.at("/rollCall/roster/1/status").asText());
        assertEquals("Proyector", saved.at("/disruptionDrafts/0/description").asText());
        assertEquals("student-86101",saved.at("/incidentDrafts/0/studentIds/0").asText());
        assertEquals("Acuerdo de aula",saved.at("/incidentDrafts/0/measures").asText());
        assertFalse(bootstrap(B).toString().contains("Acuerdo de aula"));
        assertFalse(bootstrap(B).toString().contains("Proyector"));
        var close = with(with(scope,"covered","Tema 1"),"homework","Ejercicios");
        run(A,"academic-close",close);
        assertThrows(ApiException.class, () -> run(A,"academic-close",close));
        assertTrue(slots(A).get(0).path("closed").asBoolean());
        assertFalse(slots(A).get(1).path("closed").asBoolean());
        assertEquals(1,db.queryForObject("SELECT count(*) FROM academic_class_record",Integer.class));
    }

    @Test void markedLessonReopensOnlyForAssignedTeacherAndKeepsAttendance() {
        var scope = scope(slots(A).get(0));
        run(A, AcademicClassSession.START, scope);
        run(A, AcademicClassSession.CONFIRM, with(scope, "marks", Map.of("student-86101","P","student-86102","F")));
        run(A, ClassDisruptionDraft.ACTION, with(scope, "category", "equipment"));
        var partial = with(scope, "progress", List.of(Map.of("title", "Lectura", "status", "")));
        run(A, ClassClosure.PROGRESS, partial);
        assertThrows(ApiException.class, () -> run(A, "academic-close", partial));
        var marked = with(scope, "progress", List.of(Map.of("title", "Lectura", "status", "N")));
        var close = with(marked, "note", "x".repeat(300));
        var key = UUID.randomUUID();
        run(A, "academic-close", close, key);
        service = new TeacherSchedule(db, json, NOW);
        run(A, "academic-close", close, key);
        var lesson = slots(A).get(0);
        assertTrue(lesson.path("canReopen").asBoolean());
        assertEquals("Nada marcado como hecho.", lesson.path("lesson").asText());
        assertEquals("Lectura (no dado).", lesson.path("pendingLesson").asText());
        assertEquals(1, lesson.path("disruptionCount").asInt());
        assertFalse(lesson.has("disruptionDrafts"));
        assertThrows(ApiException.class, () -> run(B, ClassClosure.REOPEN, scope));
        assertThrows(ApiException.class, () -> run(A, ClassClosure.REOPEN, with(scope, "group", "5B")));
        run(A, ClassClosure.REOPEN, scope);
        var reopened = slots(A).get(0);
        assertTrue(reopened.at("/rollCall/readyToContinue").asBoolean());
        assertEquals(300, reopened.path("note").asText().length());
        assertEquals("equipment", reopened.at("/disruptionDrafts/0/category").asText());
        assertEquals(0, db.queryForObject("SELECT count(*) FROM teacher_workday", Integer.class));
    }

    @Test void collisionOrNoActiveEnrollmentBlocksStartWithoutLosingTheRest() {
        db.update("UPDATE academic_occurrence SET ends_at=time '09:15' WHERE starts_at=time '08:00' AND class_day=?::date",DAY);
        var list = slots(A);
        assertTrue(list.get(0).has("unavailableReason"));
        assertTrue(list.get(1).has("unavailableReason"));
        assertThrows(ApiException.class, () -> run(A,AcademicClassSession.START,scope(list.get(0))));
        db.update("UPDATE academic_enrollment SET ends_on=?::date WHERE group_id=86001",DAY);
        assertFalse(slots(A).get(2).has("startClassAvailable"));
        assertThrows(ApiException.class, () -> run(A,AcademicClassSession.START,scope(list.get(2))));
        run(A,AcademicClassSession.START,scope(list.get(3)));
        assertEquals(4,slots(A).get(3).at("/rollCall/roster").size());
    }

    @Test void clockUsesLocalDaySeparatelyFromLessonsAndRejectsRevokedAccounts() {
        var clock = new TeacherWorkdayController(service,db,NOW);
        JsonNode in = json.valueToTree(Map.of("action","in"));
        JsonNode out = json.valueToTree(Map.of("action","out"));
        assertThrows(ApiException.class, () -> clock.read(auth(C)));
        assertThrows(IllegalArgumentException.class, () -> clock.mark(auth(A),json.valueToTree(Map.of("action","in","day",DAY))));
        assertEquals("entry-required",clock.mark(auth(A),out).getBody().code());
        tx.executeWithoutResult(status -> assertEquals("saved",clock.mark(auth(A),in).getBody().code()));
        assertEquals("unchanged",clock.mark(auth(A),in).getBody().code());
        assertEquals(DAY,clock.read(auth(A)).getBody().day());
        assertEquals("saved",clock.mark(auth(A),out).getBody().code());
        assertEquals("unchanged",clock.mark(auth(A),out).getBody().code());
        assertNull(clock.read(auth(B)).getBody().entry());
        assertFalse(slots(A).get(0).path("closed").asBoolean());
        var later = Clock.offset(NOW,Duration.ofDays(2));
        service = new TeacherSchedule(db,json,later);
        var laterClock = new TeacherWorkdayController(service,db,later);
        assertNull(laterClock.read(auth(A)).getBody().entry());
        assertEquals("saved",laterClock.mark(auth(A),in).getBody().code());
        assertEquals(2,db.queryForObject("SELECT count(*) FROM teacher_workday",Integer.class));
        db.update("INSERT INTO staff_departures(account_id,departed_by) VALUES ('staff-a','staff-b')");
        assertThrows(ApiException.class, () -> laterClock.mark(auth(A),out));
        assertThrows(ApiException.class, () -> bootstrap(A));
        db.update("UPDATE users SET enabled=false WHERE username='staff-b'");
        assertThrows(ApiException.class, () -> bootstrap(B));
    }
}
