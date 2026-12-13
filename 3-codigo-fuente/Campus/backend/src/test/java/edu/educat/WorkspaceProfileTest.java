package edu.educat;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import static org.junit.jupiter.api.Assertions.*;

class WorkspaceProfileTest {
    private final ObjectMapper mapper = new ObjectMapper();
    private record Db(JdbcTemplate jdbc, DataSourceTransactionManager tx) {}
    private Db database() {
        var source = new DriverManagerDataSource("jdbc:h2:mem:" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1", "sa", "");
        var jdbc = new JdbcTemplate(source);
        jdbc.execute("CREATE TABLE module_state(module VARCHAR(40) PRIMARY KEY, revision BIGINT NOT NULL, payload CLOB NOT NULL)");
        jdbc.execute("CREATE TABLE command_receipts(actor_id VARCHAR(100), action VARCHAR(100), command_id UUID, body_hash VARCHAR(64), response CLOB, PRIMARY KEY(actor_id,action,command_id))");
        jdbc.execute("CREATE TABLE outbox(id UUID PRIMARY KEY,event_id UUID UNIQUE,payload CLOB,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,delivered_at TIMESTAMP)");
        return new Db(jdbc, new DataSourceTransactionManager(source));
    }
    private ReviewState service(Db db) { return new ReviewState(mapper, db.jdbc(), db.tx()); }
    @SuppressWarnings("unchecked") private Map<String,Object> map(Object value) { return (Map<String,Object>)value; }
    @SuppressWarnings("unchecked") private List<Map<String,Object>> rows(Object value) { return (List<Map<String,Object>>)value; }
    private String stored(Db db, String module) { return db.jdbc().queryForObject("SELECT payload FROM module_state WHERE module=?", String.class, module); }
    private String png(int width, int height) throws Exception {
        var out = new ByteArrayOutputStream(); ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB), "png", out);
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(out.toByteArray());
    }

    @Test void upgradeAddsOnlyNamespacesAndNeverResetsExistingRecordsOrRevisions() throws Exception {
        Db db = database();
        for (String module : List.of("academic", "lms", "family", "erp")) {
            Map<String,Object> original = mapper.convertValue(Fixtures.state().get(module), new TypeReference<>() {});
            original.put("preserveCustomField", "existing " + module);
            db.jdbc().update("INSERT INTO module_state VALUES(?,17,?)", module, mapper.writeValueAsString(original));
        }
        Map<String,String> before = new LinkedHashMap<>();
        for (String module : List.of("academic", "lms", "family", "erp")) before.put(module, stored(db, module));
        ReviewState state = service(db);
        assertEquals(6, db.jdbc().queryForObject("SELECT COUNT(*) FROM module_state", Integer.class));
        state.snapshot("u-teacher"); service(db).snapshot("u-teacher");
        before.forEach((module, payload) -> {
            assertEquals(payload, stored(db, module));
            assertEquals(17L, db.jdbc().queryForObject("SELECT revision FROM module_state WHERE module=?", Long.class, module));
        });
        assertEquals(0, db.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts", Integer.class));
    }

    @Test void teacherWorkspaceContainsOwnDomainDataOriginalBooksAndNoUnassignedPeople() throws Exception {
        Db db = database(); ReviewState state = service(db);
        Map<String,Object> ws = mapper.readValue(stored(db, "workspace"), new TypeReference<>() {});
        rows(ws.get("students")).add(new LinkedHashMap<>(Map.of("id", "unassigned", "name", "Alumno ajeno", "group", "9Z")));
        rows(ws.get("students")).get(0).put("confidentialSupport", "must not leak");
        rows(ws.get("books")).add(new LinkedHashMap<>(Map.of("id", "other-book", "courseId", "other-course", "title", "Ajeno")));
        db.jdbc().update("UPDATE module_state SET payload=? WHERE module='workspace'", mapper.writeValueAsString(ws));
        Map<String,Object> projection = map(state.snapshot("u-teacher").get("workspace"));
        assertEquals(3, rows(projection.get("students")).size());
        assertEquals(2, rows(projection.get("courses")).size()); assertEquals(3, rows(projection.get("materials")).size());
        assertEquals(2, rows(projection.get("books")).size());
        assertTrue(rows(projection.get("books")).stream().allMatch(b -> rows(b.get("chapters")).size() == 3));
        assertFalse(projection.toString().contains("Alumno ajeno")); assertFalse(projection.toString().contains("must not leak"));
        assertFalse(projection.toString().contains("other-book"));
        assertEquals(2, rows(projection.get("teachers")).size());
        assertTrue(rows(projection.get("teachers")).stream().allMatch(t -> List.of("u-teacher", "u-tutor").contains(t.get("id"))));
        assertEquals(3, rows(projection.get("timetable")).size());
        assertTrue(rows(projection.get("timetable")).stream().filter(t -> "class".equals(t.get("kind"))).allMatch(t -> "u-teacher".equals(t.get("teacherId"))));
        Map<String,Object> tutor = map(state.snapshot("u-tutor").get("workspace"));
        assertEquals(3, rows(tutor.get("students")).size()); assertTrue(rows(tutor.get("books")).isEmpty());
        assertTrue(rows(tutor.get("students")).stream().allMatch(s -> rows(s.get("grades")).isEmpty()));
        String persistedWorkspace = stored(db, "workspace");
        service(db).snapshot("u-teacher");
        assertEquals(persistedWorkspace, stored(db, "workspace"));
        for (String actor : List.of("u-admin", "u-director", "u-head", "u-family", "u-student", "u-student-normal")) {
            Map<String,Object> other = map(state.snapshot(actor).get("workspace"));
            for (String key : List.of("students", "teachers", "books", "materials", "courses", "timetable")) assertTrue(rows(other.get(key)).isEmpty(), actor + ":" + key);
        }
    }

    @Test void explicitForeignScopesNeverExtendTeachingBootstrap() throws Exception {
        Db db=database(); ReviewState state=service(db);
        Map<String,Object> academic = mapper.readValue(stored(db,"academic"),new TypeReference<>() {});
        var foreignSession = new LinkedHashMap<>(rows(academic.get("sessions")).get(0));
        foreignSession.put("id","foreign-session"); foreignSession.put("centerId","foreign-center");
        rows(academic.get("sessions")).add(0,foreignSession);
        var foreignGrade = new LinkedHashMap<>(rows(academic.get("grades")).get(0));
        foreignGrade.put("group","8Z"); foreignGrade.put("grade","foreign-grade");
        rows(academic.get("grades")).add(foreignGrade);
        db.jdbc().update("UPDATE module_state SET payload=? WHERE module='academic'",mapper.writeValueAsString(academic));
        var teacher = UsernamePasswordAuthenticationToken.authenticated("u-teacher",null,List.of());
        var body = new ApiController(null,state).bootstrap(teacher,new org.springframework.mock.web.MockHttpServletResponse());
        assertFalse(body.toString().contains("foreign-session"));
        assertFalse(body.toString().contains("foreign-grade"));
        assertEquals(2,rows(map(map(body.get("state")).get("academic")).get("sessions")).size());
        assertTrue(stored(db,"academic").contains("foreign-session"));
    }

    @Test void teachingBootstrapUsesTheSameAttendanceScopeForRosterGradesAndSessionRows() throws Exception {
        Db db=database(); ReviewState state=service(db);
        Map<String,Object> workspace=mapper.readValue(stored(db,"workspace"),new TypeReference<>() {});
        Map<String,Object> academic=mapper.readValue(stored(db,"academic"),new TypeReference<>() {});
        for (String id : List.of("wrong-center","wrong-group"))
            rows(workspace.get("students")).add(Map.of("id",id,"name",id,"group","3A"));
        var ordinary=rows(academic.get("sessions")).get(1);
        var mixed=new LinkedHashMap<>(ordinary);
        mixed.put("id","mixed-scope"); mixed.put("subject","Scoped subject");
        mixed.put("attendance",List.of(
            Map.of("studentId","s1","status","Presente","centerId","foreign-center"),
            Map.of("studentId","wrong-center","status","Presente","centerId","foreign-center"),
            Map.of("studentId","wrong-group","status","Presente","group","9Z"),
            Map.of("studentId","s2","status","Presente","centerId","demo-campus","group","3A"),
            Map.of("studentId","s3","status","Presente")));
        rows(academic.get("sessions")).add(mixed);
        for (String id : List.of("s1","s2","s3","wrong-center","wrong-group"))
            rows(academic.get("grades")).add(Map.of("studentId",id,"subject","Scoped subject","grade","10","period","Demo"));
        db.jdbc().update("UPDATE module_state SET payload=? WHERE module='academic'",mapper.writeValueAsString(academic));
        db.jdbc().update("UPDATE module_state SET payload=? WHERE module='workspace'",mapper.writeValueAsString(workspace));
        var auth=UsernamePasswordAuthenticationToken.authenticated("u-tutor",null,List.of());
        var body=new ApiController(null,state).bootstrap(auth,new org.springframework.mock.web.MockHttpServletResponse());
        var view=map(body.get("state"));
        var legacy=map(view.get("academic"));
        var pupils=rows(map(view.get("workspace")).get("students"));
        assertEquals(List.of("s1","s2","s3"),pupils.stream().map(p -> p.get("id")).toList());
        var sessions=rows(legacy.get("sessions"));
        assertEquals(List.of("s1","s2","s3"), rows(sessions.get(0).get("attendance")).stream().map(a -> a.get("studentId")).toList());
        assertEquals(List.of("s2","s3"),rows(sessions.get(1).get("attendance")).stream().map(a -> a.get("studentId")).toList());
        assertEquals(List.of("s2","s3"),rows(legacy.get("grades")).stream().map(g -> g.get("studentId")).toList());
        assertEquals(rows(legacy.get("grades")),pupils.stream().flatMap(p -> rows(p.get("grades")).stream()).toList());
        assertFalse(body.toString().contains("wrong-center")); assertFalse(body.toString().contains("wrong-group"));
    }

    @Test void profileIsPrivatePersistsOnReloadAndBootstrapUsesDisplayNameWithoutChangingGrants() {
        Db db = database(); ReviewState first = service(db);
        String originalAcademic = stored(db, "academic"), originalLms = stored(db, "lms");
        var patch = Map.<String,Object>of("displayName", "Mateo de prueba", "email", "mateo@example.test", "phone", "+34 600 000 123", "locale", "ca", "bio", "Docente de la demo");
        UUID command = UUID.randomUUID(); first.execute("profile-update", patch, "u-teacher", command);
        ReviewState restarted = service(db); restarted.execute("profile-update", patch, "u-teacher", command);
        Map<String,Object> profile = map(restarted.snapshot("u-teacher").get("profile"));
        assertEquals("u-teacher", profile.get("userId")); assertEquals("Mateo de prueba", profile.get("displayName"));
        assertEquals("", map(restarted.snapshot("u-tutor").get("profile")).get("email"));
        assertFalse(restarted.snapshot("u-tutor").toString().contains("mateo@example.test"));
        assertEquals(originalAcademic, stored(db, "academic")); assertEquals(originalLms, stored(db, "lms"));
        assertEquals(0L, db.jdbc().queryForObject("SELECT SUM(revision) FROM module_state WHERE module <> 'profile'", Long.class));
        assertEquals(1L, db.jdbc().queryForObject("SELECT revision FROM module_state WHERE module='profile'", Long.class));
        var api = new ApiController(auth -> auth, restarted);
        var response = api.bootstrap(UsernamePasswordAuthenticationToken.authenticated("u-teacher", null, List.of()), new org.springframework.mock.web.MockHttpServletResponse());
        assertEquals("Mateo de prueba", map(response.get("user")).get("name"));
        assertEquals("teacher", map(response.get("user")).get("role")); assertEquals("3A", map(response.get("user")).get("group"));
        assertThrows(ApiException.class, () -> restarted.execute("profile-update", Map.of("bio", "different"), "u-teacher", command));
        restarted.execute("profile-update", Map.of("phone", ""), "u-teacher", UUID.randomUUID());
        assertEquals("", map(restarted.snapshot("u-teacher").get("profile")).get("phone"));
        assertEquals("mateo@example.test", map(restarted.snapshot("u-teacher").get("profile")).get("email"));
    }

    @Test void profileRejectsEscalationCrossUserAndBadValuesAtomically() {
        Db db = database(); ReviewState state = service(db); String before = stored(db, "profile");
        for (String field : List.of("role", "group", "userId", "id", "password", "studentId", "profiles")) {
            assertThrows(ApiException.class, () -> state.execute("profile-update", Map.of(field, "u-admin"), "u-teacher", UUID.randomUUID()));
        }
        List<Map<String,Object>> invalidInputs = List.of(Map.of(), Map.of("displayName", "  "), Map.of("email", "not-an-email"), Map.of("phone", "letters"), Map.of("locale", "admin"), Map.of("bio", "x".repeat(501)), Map.of("displayName", 42));
        for (Map<String,Object> invalid : invalidInputs)
            assertThrows(ApiException.class, () -> state.execute("profile-update", invalid, "u-teacher", UUID.randomUUID()));
        assertEquals(before, stored(db, "profile"));
        assertEquals(0, db.jdbc().queryForObject("SELECT COUNT(*) FROM command_receipts", Integer.class));
        assertThrows(ApiException.class, () -> state.execute("workspace-update", Map.of(), "u-teacher", UUID.randomUUID()));
    }

    @Test void realSmallAvatarPersistsAndCanBeRemovedButSvgFakeMimeLargeAndOversizedImagesReject() throws Exception {
        Db db = database(); ReviewState state = service(db); String photo = png(8, 8);
        state.execute("profile-update", Map.of("avatarDataUrl", photo), "u-teacher", UUID.randomUUID());
        String saved = (String)map(service(db).snapshot("u-teacher").get("profile")).get("avatarDataUrl");
        assertTrue(saved.startsWith("data:image/png;base64,"));
        String before = stored(db, "profile");
        List<String> invalid = List.of("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=", "https://example.test/photo.png", "data:image/png;base64,aGVsbG8=", photo.replace("image/png", "image/jpeg"), png(1025, 1), "data:image/png;base64," + Base64.getEncoder().encodeToString(new byte[128 * 1024 + 1]));
        for (String value : invalid) assertThrows(ApiException.class, () -> state.execute("profile-update", Map.of("avatarDataUrl", value), "u-teacher", UUID.randomUUID()));
        assertEquals(before, stored(db, "profile"));
        state.execute("profile-update", Map.of("avatarDataUrl", ""), "u-teacher", UUID.randomUUID());
        assertEquals("", map(service(db).snapshot("u-teacher").get("profile")).get("avatarDataUrl"));
    }

    @Test void newJpegStripsMetadataAndCanonicalPhotoSurvivesContactEditsAndReload() throws Exception {
        Db db = database(); ReviewState state = service(db);
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < 16; y++) for (int x = 0; x < 16; x++) image.setRGB(x, y, ((x * 17) << 16) | ((y * 17) << 8) | ((x + y) * 8));
        ByteArrayOutputStream out = new ByteArrayOutputStream(); assertTrue(ImageIO.write(image, "jpeg", out));
        byte[] pixels = out.toByteArray();
        byte[] comment = "PRIVATE-METADATA-DEMO".getBytes(java.nio.charset.StandardCharsets.US_ASCII);
        ByteArrayOutputStream upload = new ByteArrayOutputStream();
        upload.write(pixels, 0, 2); upload.write(new byte[]{(byte)0xff, (byte)0xfe, 0, (byte)(comment.length + 2)});
        upload.write(comment); upload.write(pixels, 2, pixels.length - 2);
        String jpeg = "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(upload.toByteArray());
        state.execute("profile-update", Map.of("avatarDataUrl", jpeg), "u-teacher", UUID.randomUUID());
        String canonical = (String)map(service(db).snapshot("u-teacher").get("profile")).get("avatarDataUrl");
        assertFalse(new String(Base64.getDecoder().decode(canonical.substring(canonical.indexOf(',') + 1)), java.nio.charset.StandardCharsets.ISO_8859_1).contains("PRIVATE-METADATA-DEMO"));
        state.execute("profile-update", Map.of("avatarDataUrl", canonical, "bio", "Cambio de texto sin cambiar foto"), "u-teacher", UUID.randomUUID());
        assertEquals(canonical, map(service(db).snapshot("u-teacher").get("profile")).get("avatarDataUrl"));
        state.execute("profile-update", Map.of("phone", "600 000 000"), "u-teacher", UUID.randomUUID());
        assertEquals(canonical, map(service(db).snapshot("u-teacher").get("profile")).get("avatarDataUrl"));
    }
}
