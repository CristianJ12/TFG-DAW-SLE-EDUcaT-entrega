package edu.educat;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FamilyClassSummaryTest {
    private final ObjectMapper json = new ObjectMapper();
    private final JdbcTemplate db = new JdbcTemplate(new DriverManagerDataSource(
            "jdbc:h2:mem:"+UUID.randomUUID()+";DB_CLOSE_DELAY=-1","sa",""));
    private static final String GRANT = "family-homework-grant";
    private static final String REVOKE = "family-homework-revoke";
    private static final String FAMILY = "u-family";
    private static final String DIRECTOR = "u-director";

    @BeforeEach void setup() {
        db.execute("CREATE TABLE module_state(module VARCHAR(40) PRIMARY KEY, revision BIGINT NOT NULL, payload CLOB NOT NULL)");
        db.execute("CREATE TABLE command_receipts(actor_id VARCHAR(100), action VARCHAR(100), command_id UUID, body_hash VARCHAR(64), response CLOB, PRIMARY KEY(actor_id,action,command_id))");
    }

    private ReviewState service() {
        return new ReviewState(json, db, new DataSourceTransactionManager(db.getDataSource()));
    }

    private Map<String,Object> scope(int version) {
        return Map.of("centerId","demo-campus","group","3A","familyId",FAMILY,"studentId","s1","version",version);
    }

    @Test void permissionSurvivesRestartWithoutGivingAttendanceOrPrivateData() throws Exception {
        var before = service();
        var key = UUID.randomUUID();
        before.execute(GRANT,scope(0),DIRECTOR,key,false,true);
        var state = service();
        state.execute(GRANT,scope(0),DIRECTOR,key,false,true);
        var adminView = json.valueToTree(state.snapshot(DIRECTOR,false,true))
                .path("family").path("homeworkGrants").get(0);
        assertEquals("Elena Vega",adminView.path("familyLabel").asText());
        assertEquals("Lucía Vega",adminView.path("studentLabel").asText());
        var visible = json.valueToTree(state.snapshot(FAMILY,false,true));
        assertTrue(visible.path("capabilities").path("familyHomeworkRead").asBoolean());
        assertFalse(visible.path("capabilities").path("familyAttendanceRead").asBoolean());
        var summary = visible.path("family").path("daySummary");
        assertEquals(1,summary.size());
        assertEquals(json.valueToTree(Map.of("date","2026-11-09","subject","Lengua",
                "covered","Comprensión lectora","homework","Lectura breve")),summary.get(0));
        assertTrue(visible.path("family").path("attendance").isEmpty());
        assertFalse(visible.toString().contains("c06Audit"));
        assertFalse(visible.path("family").has("homeworkGrants"));
        assertTrue(json.valueToTree(state.snapshot(FAMILY,false,false)).path("family").path("daySummary").isEmpty());
        state.execute(REVOKE,scope(1),DIRECTOR,UUID.randomUUID(),false,true);
        assertTrue(json.valueToTree(service().snapshot(FAMILY,false,true)).path("family").path("daySummary").isEmpty());
        var stored = json.readTree(db.queryForObject("SELECT payload FROM module_state WHERE module='family'",String.class));
        assertEquals(2,stored.path("c06Audit").size());
        assertEquals("C06",stored.path("c06Audit").get(1).path("resource").path("category").asText());
        assertTrue(stored.path("c04Audit").isEmpty());
    }

    @Test void expiredGrantCannotRevealContentOrBeRestoredByReplayingAnOldCommand() throws Exception {
        var state = service();
        var key = UUID.randomUUID();
        state.execute(GRANT,scope(0),DIRECTOR,key,false,true);
        var stored = json.readTree(db.queryForObject("SELECT payload FROM module_state WHERE module='family'",String.class));
        var entry = (com.fasterxml.jackson.databind.node.ObjectNode)stored.path("c06Grants").get(0);
        entry.put("from", "2020-01-01T00:00:00Z");
        entry.put("until", "2020-01-31T00:00:00Z");
        db.update("UPDATE module_state SET payload=?, revision=revision+1 WHERE module='family'",stored.toString());
        state.execute(GRANT,scope(0),DIRECTOR,key,false,true);
        var response = json.valueToTree(state.snapshot(FAMILY,false,true));
        assertFalse(response.path("capabilities").path("familyHomeworkRead").asBoolean());
        assertTrue(response.path("family").path("daySummary").isEmpty());
        state.execute(GRANT,scope(1),DIRECTOR,UUID.randomUUID(),false,true);
        assertTrue(json.valueToTree(state.snapshot(FAMILY,false,true)).path("capabilities").path("familyHomeworkRead").asBoolean());
    }

    @Test void checksEveryScopeAndKeepsAttendanceIndependent() {
        var state = service();
        for (String id : List.of("u-teacher","u-tutor","u-head","u-admin",FAMILY))
            assertThrows(ApiException.class, () -> state.execute(GRANT,scope(0),id,UUID.randomUUID(),false,true));
        assertThrows(ApiException.class, () -> state.execute(GRANT,scope(0),DIRECTOR,UUID.randomUUID(),false,false));
        for (String field : Set.of("studentId","centerId","group","familyId","category")) {
            var input = new LinkedHashMap<>(scope(0));
            input.put(field,"otro");
            assertThrows(ApiException.class, () -> state.execute(GRANT,input,DIRECTOR,UUID.randomUUID(),false,true));
        }
        state.execute("family-attendance-grant",scope(0),DIRECTOR,UUID.randomUUID(),false,true);
        var family = json.valueToTree(state.snapshot(FAMILY,false,true));
        assertTrue(family.path("capabilities").path("familyAttendanceRead").asBoolean());
        assertTrue(family.path("family").path("daySummary").isEmpty());
        state.execute(GRANT,scope(0),DIRECTOR,UUID.randomUUID(),false,true);
        assertEquals(409,assertThrows(ApiException.class, () ->
                state.execute(REVOKE,scope(0),DIRECTOR,UUID.randomUUID(),false,true)).getStatusCode().value());
        state.execute(REVOKE,scope(1),DIRECTOR,UUID.randomUUID(),false,true);
        assertTrue(json.valueToTree(state.snapshot(FAMILY,false,true)).path("capabilities").path("familyAttendanceRead").asBoolean());
    }

    @Test @SuppressWarnings("unchecked")
    void publishesOnlyClosedClassesForTheEnrolledChildAndNeverCopiesInternalNotes() {
        var state = Fixtures.state();
        var academic = (Map<String,Object>) state.get("academic");
        var workspace = (Map<String,Object>) state.get("workspace");
        var one = new LinkedHashMap<>(((List<Map<String,Object>>)academic.get("sessions")).getFirst());
        one.put("lesson","Ejercicios en clase");
        one.put("homework","Repasar");
        one.put("incident","privado");
        one.put("notes","contenido interno");
        assertTrue(FamilyClassSummary.published(List.of(one),workspace,"3A","s1").isEmpty());
        one.put("closed",true);
        var visible = FamilyClassSummary.published(List.of(one),workspace,"3A","s1");
        assertEquals(1,visible.size());
        assertEquals(Set.of("date","subject","covered","homework"),visible.getFirst().keySet());
        assertTrue(FamilyClassSummary.published(List.of(one),workspace,"3A","s9").isEmpty());
        var invalid = new ArrayList<Map<String,Object>>();
        for (String field : List.of("group","centerId","date","closed","attendance","lesson","homework")) {
            var copy = new LinkedHashMap<>(one);
            copy.put(field,null);
            invalid.add(copy);
        }
        assertTrue(FamilyClassSummary.published(invalid,workspace,"3A","s1").isEmpty());
        assertTrue(FamilyClassSummary.published(List.of(one),Map.of(),"3A","s1").isEmpty());
    }
}
