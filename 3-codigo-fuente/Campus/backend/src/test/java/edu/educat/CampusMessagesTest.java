package edu.educat;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.support.TransactionTemplate;
import static org.junit.jupiter.api.Assertions.*;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

class CampusMessagesTest {
    private static final CampusMessages.Actor TUTOR = new CampusMessages.Actor("u-tutor","tutor",true);
    private static final CampusMessages.Actor TEACHER = new CampusMessages.Actor("u-teacher","teacher",true);
    private static final CampusMessages.Actor FAMILY = new CampusMessages.Actor("u-family","family",true);
    private static final CampusMessages.Actor DIRECTOR = new CampusMessages.Actor("u-director","director",true);
    private static final CampusMessages.Actor HEAD = new CampusMessages.Actor("u-head","head",true);
    private static final CampusMessages.Actor NEW_TUTOR = new CampusMessages.Actor("staff-" + UUID.randomUUID(),"tutor",true);

    @Test void refusesWrongRoleStaleIdentityAndMalformedCommandsBeforeAccessingStorage() {
        var controller = new CampusMessageController(null, new DemoAccounts(true, new BCryptPasswordEncoder(4)));
        var wrong = new UsernamePasswordAuthenticationToken("u-teacher", null,
                List.of(new SimpleGrantedAuthority("ROLE_TUTOR")));
        wrong.setDetails(DemoAccounts.SESSION_MARKER);
        assertThrows(ApiException.class, () -> controller.inbox(wrong, null, null));
        var tutor = new UsernamePasswordAuthenticationToken("u-tutor", null,
                List.of(new SimpleGrantedAuthority("ROLE_TUTOR")));
        assertThrows(ApiException.class, () -> controller.inbox(tutor, null, null));
        tutor.setDetails(DemoAccounts.SESSION_MARKER);
        var body = new ObjectMapper().createObjectNode().put("recipientId","u-family")
                .put("text","Hola").put("commandId",UUID.randomUUID().toString());
        assertEquals(403, assertThrows(ApiException.class, () -> controller.send(tutor, "u-family", body))
                .getStatusCode().value());
        for (String invalid : List.of("  ", "x".repeat(2001), "x" + (char)0)) {
            body.put("text", invalid);
            assertEquals(400, assertThrows(ApiException.class, () -> controller.send(tutor, "u-tutor", body))
                    .getStatusCode().value());
        }
        body.put("text","Hola").put("senderId","u-teacher");
        assertThrows(ApiException.class, () -> controller.send(tutor,"u-tutor",body));
        assertThrows(ApiException.class, () -> controller.read(tutor,"u-tutor",body));
    }

    @Test void rejectsInvalidSubjectsAndClientCountsBeforeAccessingStorage() {
        var controller = new CampusMessageController(null, new DemoAccounts(true, new BCryptPasswordEncoder(4)));
        var auth = new UsernamePasswordAuthenticationToken(HEAD.id(), null,
                List.of(new SimpleGrantedAuthority("ROLE_HEAD")));
        auth.setDetails(DemoAccounts.SESSION_MARKER);
        var body = new ObjectMapper().createObjectNode().put("recipientId","notice:example")
                .put("text","Texto").put("commandId",UUID.randomUUID().toString());
        for (String invalid : List.of("  ", "x".repeat(81), "x" + (char)0, "x" + (char)0xd800)) {
            body.put("subject", invalid);
            assertEquals(400, assertThrows(ApiException.class, () -> controller.send(auth, HEAD.id(), body))
                    .getStatusCode().value());
        }
        for (var invalid : List.of(body.deepCopy().putNull("subject"), body.deepCopy().put("subject",false),
                body.deepCopy().put("subject","Aviso").put("text","x".repeat(2001)),
                body.deepCopy().put("subject","Aviso").put("recipientId",TUTOR.id()),
                body.deepCopy().put("subject","Aviso").put("recipientCount",1),
                body.deepCopy().put("subject","Aviso").put("readCount",1))) {
            assertEquals(400, assertThrows(ApiException.class, () -> controller.send(auth, HEAD.id(), invalid))
                    .getStatusCode().value());
        }
    }

    private Set<String> contacts(CampusMessages box, CampusMessages.Actor actor) {
        return box.inbox(actor,null,null).contacts().stream().map(CampusMessages.Contact::id).collect(Collectors.toSet());
    }

    private String destination(CampusMessages box, CampusMessages.Actor sender, String label) {
        var matches = box.inbox(sender, null, null).contacts().stream()
                .filter(c -> c.role().equals("announcement") && c.canReply() && c.name().startsWith(label))
                .map(CampusMessages.Contact::id).toList();
        assertEquals(1, matches.size());
        return matches.getFirst();
    }

    private void checkAnnouncements(CampusMessages box, JdbcTemplate db, TransactionTemplate tx) {
        String key = destination(box, HEAD, "Profesorado y tutorías");
        String stage = destination(box, HEAD, "Comunidad de etapa");
        assertEquals(Set.of("u-tutor","u-teacher","u-director",key,stage), contacts(box,HEAD));
        assertThrows(ApiException.class, () -> box.inbox(TEACHER,key,null));
        var request = UUID.randomUUID();
        var before = db.queryForObject("SELECT count(*) FROM outbox",Integer.class);
        var auth = new UsernamePasswordAuthenticationToken(HEAD.id(), null,
                List.of(new SimpleGrantedAuthority("ROLE_HEAD")));
        auth.setDetails(DemoAccounts.SESSION_MARKER);
        var controller = new CampusMessageController(box, new DemoAccounts(true, new BCryptPasswordEncoder(4)));
        var json = new ObjectMapper().findAndRegisterModules();
        String subject = "A".repeat(80);
        var body = json.createObjectNode().put("recipientId", key).put("subject", subject)
                .put("text","Aviso").put("commandId",request.toString());
        var notice = tx.execute(st -> controller.send(auth, HEAD.id(), body));
        assertEquals(subject, notice.subject());
        assertEquals(0, notice.readCount());
        assertEquals(2, notice.recipientCount());
        assertEquals(notice,tx.execute(st -> controller.send(auth, HEAD.id(), body)));
        assertEquals(409, assertThrows(ApiException.class, () ->
                tx.execute(st -> box.send(HEAD,key,"Aviso",request,"Otro asunto"))).getStatusCode().value());
        assertEquals(409, assertThrows(ApiException.class, () ->
                tx.execute(st -> box.send(HEAD,key,"Aviso",request))).getStatusCode().value());
        assertEquals(2, db.queryForObject("SELECT count(*) FROM campus_message_delivery",Integer.class));
        assertEquals(before+2,db.queryForObject("SELECT count(*) FROM outbox",Integer.class));
        assertEquals(409,assertThrows(ApiException.class,()->box.send(HEAD,"u-tutor","Aviso",request))
                .getStatusCode().value());
        var ids = List.of(notice.id());
        for (var user : List.of(TEACHER,TUTOR)) {
            var inbox = box.inbox(user,key,null);
            assertEquals(1,inbox.messages().size());
            assertEquals(user.id(),inbox.messages().getFirst().recipientId());
            var delivered = json.valueToTree(inbox.messages().getFirst());
            assertEquals(subject, delivered.path("subject").asText());
            assertFalse(delivered.has("readCount"));
            assertFalse(delivered.has("recipientCount"));
            var c = inbox.contacts().stream().filter(p -> p.id().equals(key)).findFirst().orElseThrow();
            assertFalse(c.canReply());
            assertEquals(1,c.unread());
            assertThrows(ApiException.class,()->box.send(user,key,"x",UUID.randomUUID()));
        }
        for (var user : List.of(NEW_TUTOR, FAMILY, DIRECTOR)) {
            assertThrows(ApiException.class,()->box.inbox(user,key,null));
            assertThrows(ApiException.class,()->box.markRead(user,key,ids));
            assertThrows(ApiException.class,()->box.send(user,key,"x",UUID.randomUUID()));
        }
        assertEquals(0,box.markRead(TUTOR,HEAD.id(),ids));
        assertEquals(1,box.markRead(TUTOR,key,ids));
        assertEquals(0,box.markRead(TUTOR,key,ids));
        assertNull(box.inbox(TEACHER,key,null).messages().getFirst().readAt());
        assertTrue(box.inbox(HEAD,TUTOR.id(),null).messages().isEmpty());
        var retried = tx.execute(st -> controller.send(auth, HEAD.id(), body));
        assertEquals(notice.id(), retried.id());
        assertEquals(1, retried.readCount());
        assertEquals(2, retried.recipientCount());
        assertEquals(retried, new CampusMessages(db).inbox(HEAD,key,null).messages().getFirst());
        assertEquals(before+2,db.queryForObject("SELECT count(*) FROM outbox",Integer.class));
        assertFalse(json.valueToTree(retried).toString().contains(TUTOR.id()));
        var direct = box.send(TUTOR,HEAD.id(),"Privado",UUID.randomUUID());
        assertEquals(6, json.valueToTree(direct).size());
        for (String field : List.of("subject", "readCount", "recipientCount"))
            assertFalse(json.valueToTree(direct).has(field));
        assertEquals(0,box.markRead(TUTOR,key,List.of(direct.id())));
        assertEquals(1,box.inbox(HEAD,TUTOR.id(),null).messages().size());
        assertEquals(1,box.inbox(TUTOR,key,null).messages().size());
    }

    private void checkCenterAndStage(CampusMessages box, JdbcTemplate db, TransactionTemplate tx) {
        String center = destination(box, DIRECTOR, "Comunidad del centro");
        String stage = destination(box, HEAD, "Comunidad de etapa");
        assertThrows(ApiException.class, () -> box.send(HEAD, center, "x", UUID.randomUUID()));
        assertThrows(ApiException.class, () -> box.send(DIRECTOR, stage, "x", UUID.randomUUID()));
        var command = UUID.randomUUID();
        var all = tx.execute(st -> box.send(DIRECTOR, center, "Centro", command));
        assertEquals(all, tx.execute(st -> box.send(DIRECTOR, center, "Centro", command)));
        var year = tx.execute(st -> box.send(HEAD, stage, "Etapa", UUID.randomUUID()));
        for (var sent : List.of(all, year)) {
            var readers = db.queryForList("SELECT recipient_id FROM campus_message_delivery WHERE message_id=?",
                    String.class, sent.id());
            assertEquals(sent == all ? Set.of("u-head","u-teacher","u-tutor","u-family")
                    : Set.of("u-teacher","u-tutor","u-family"), Set.copyOf(readers));
            for (var member : List.of(FAMILY, TEACHER, TUTOR)) {
                var inbox = box.inbox(member, sent.recipientId(), null);
                assertEquals(1, inbox.messages().size());
                assertEquals(member.id(), inbox.messages().getFirst().recipientId());
                assertEquals(sent.text(), inbox.messages().getFirst().text());
                assertFalse(inbox.contacts().stream().filter(c -> c.id().equals(sent.recipientId()))
                        .findFirst().orElseThrow().canReply());
                assertThrows(ApiException.class, () -> box.send(member, sent.recipientId(), "x", UUID.randomUUID()));
            }
            assertThrows(ApiException.class, () -> box.inbox(NEW_TUTOR, sent.recipientId(), null));
        }
        assertEquals(0,box.markRead(FAMILY,center,List.of(year.id())));
        assertEquals(1,box.markRead(FAMILY,center,List.of(all.id())));
        assertEquals(4, all.recipientCount());
        assertEquals(3, year.recipientCount());
        assertNull(all.subject());
        assertEquals(1, box.inbox(DIRECTOR, center, null).messages().getFirst().readCount());
        assertEquals(0, box.inbox(HEAD, stage, null).messages().getFirst().readCount());
        assertNull(box.inbox(TEACHER,center,null).messages().getFirst().readAt());
        assertNull(box.inbox(DIRECTOR,center,null).messages().getFirst().readAt());
        assertThrows(ApiException.class, () -> box.send(FAMILY,DIRECTOR.id(),"x",UUID.randomUUID()));
        assertThrows(ApiException.class, () -> box.send(FAMILY,HEAD.id(),"x",UUID.randomUUID()));
        assertThrows(ApiException.class, () -> box.inbox(TEACHER,HEAD.id(),null));
        assertThrows(ApiException.class, () -> box.send(TEACHER,HEAD.id(),"x",UUID.randomUUID()));
        var message = box.send(HEAD,TEACHER.id(),"Privado",UUID.randomUUID());
        assertEquals(List.of(message),box.inbox(TEACHER,HEAD.id(),null).messages());
        assertEquals(1,box.markRead(TEACHER,HEAD.id(),List.of(message.id())));
        box.send(TEACHER,HEAD.id(),"Respuesta",UUID.randomUUID());
        assertEquals(2,box.inbox(HEAD,TEACHER.id(),null).messages().size());
        assertEquals(1,box.inbox(TEACHER,stage,null).messages().size());
        db.update("UPDATE accounts SET student_id=NULL WHERE id='u-family'");
        assertTrue(contacts(box,FAMILY).isEmpty());
        assertThrows(ApiException.class, () -> box.inbox(FAMILY,center,null));
        assertThrows(ApiException.class, () -> box.markRead(FAMILY,stage,List.of(year.id())));
        db.update("UPDATE accounts SET student_id='s1' WHERE id='u-family'");
    }

    private void checkAssignments(CampusMessages box, JdbcTemplate db) {
        var teacher = new CampusMessages.Actor("staff-docente","teacher",true);
        var tutor = new CampusMessages.Actor("staff-tutoria","tutor",true);
        var head = new CampusMessages.Actor("staff-jefatura","head",true);
        for (var a : List.of(teacher,tutor,head)) {
            db.update("INSERT INTO users VALUES (?,'unused',true)",a.id());
            db.update("INSERT INTO accounts VALUES (?,?,?,'prueba',null,'3A')",a.id(),a.id(),a.role());
            db.update("INSERT INTO authorities VALUES (?,?)",a.id(),"ROLE_"+a.role().toUpperCase(java.util.Locale.ROOT));
            assertTrue(contacts(box,a).isEmpty());
        }
        db.execute("""
            INSERT INTO academic_center VALUES (1,'A'),(2,'B');
            INSERT INTO academic_year VALUES (1,'2026-27'),(2,'2026-27');
            INSERT INTO academic_stage VALUES ('PRI'),('ESO');
            INSERT INTO academic_grade VALUES ('PRI',3),('ESO',3);
            INSERT INTO academic_group VALUES (11,1,'2026-27','PRI',3,'3A'),(12,1,'2026-27','PRI',3,'3B'),
                (13,1,'2026-27','ESO',3,'3A'),(21,2,'2026-27','PRI',3,'3A');
            INSERT INTO academic_subject VALUES (1,1,'MAT');
            INSERT INTO academic_group_subject VALUES (1,11,1);
            INSERT INTO academic_educator VALUES (1),(2),(3);
            INSERT INTO academic_educator_center VALUES (1,1),(2,1),(2,2),(3,1);
            INSERT INTO academic_teacher_account VALUES ('staff-docente',1,current_date-2,current_date+2),
                ('staff-tutoria',2,current_date-2,current_date+2);
            INSERT INTO academic_teaching VALUES (1,1,1,11,1,current_date-2,current_date+2);
            INSERT INTO academic_tutorship VALUES (1,2,2,21,current_date-2,current_date+2);
            INSERT INTO coverage_primary VALUES (1,'PRI');
            INSERT INTO coverage_head VALUES ('staff-jefatura',1,current_date-2,current_date+2);
            INSERT INTO campus_message_direction VALUES ('u-director',2,current_date-2,current_date+2);
            """);
        assertThrows(ApiException.class, () -> box.inbox(head,DIRECTOR.id(),null));
        assertThrows(ApiException.class, () -> box.inbox(teacher,tutor.id(),null));
        assertThrows(ApiException.class, () -> box.send(head,tutor.id(),"x",UUID.randomUUID()));
        assertEquals(Set.of("u-director"),contacts(box,tutor));
        db.update("UPDATE academic_tutorship SET center_id=1, group_id=13");
        assertTrue(contacts(box,tutor).isEmpty());
        db.update("UPDATE academic_tutorship SET group_id=12");
        assertEquals(Set.of(head.id()),contacts(box,tutor));
        db.update("UPDATE academic_tutorship SET group_id=11");
        db.update("UPDATE campus_message_direction SET center_id=1");
        assertEquals(Set.of(teacher.id(),head.id(),DIRECTOR.id()),contacts(box,tutor));
        assertTrue(contacts(box,head).contains(DIRECTOR.id()));
        var nominalHead = new CampusMessages.Actor(head.id(), "head", false);
        var nominalDirector = new CampusMessages.Actor("staff-direccion","director",false);
        assertFalse(contacts(box,nominalHead).contains(DIRECTOR.id()));
        db.update("INSERT INTO users VALUES ('staff-direccion','unused',true)");
        db.update("INSERT INTO accounts VALUES ('staff-direccion','Dirección','director','prueba',null,null)");
        db.update("INSERT INTO authorities VALUES ('staff-direccion','ROLE_DIRECTOR')");
        assertThrows(ApiException.class, () -> box.inbox(nominalDirector,null,null));
        db.update("INSERT INTO campus_message_direction VALUES ('staff-direccion',1,current_date-2,current_date+2)");
        String center = destination(box, nominalDirector, "Comunidad del centro");
        assertEquals(Set.of(tutor.id(),teacher.id(),head.id(),center),contacts(box,nominalDirector));
        box.send(nominalDirector,center,"Comunidad uno",UUID.randomUUID());
        assertEquals(1,box.inbox(nominalHead,center,null).messages().size());
        assertThrows(ApiException.class,()->box.inbox(TEACHER,center,null));
        assertThrows(ApiException.class,()->box.send(teacher,head.id(),"x",UUID.randomUUID()));
        box.send(head,teacher.id(),"Aviso privado",UUID.randomUUID());
        box.send(teacher,head.id(),"Recibido",UUID.randomUUID());
        var toHead = box.send(nominalDirector,head.id(),"Solo centro 1",UUID.randomUUID());
        assertEquals(toHead,box.inbox(nominalHead,nominalDirector.id(),null).messages().getFirst());
        db.update("UPDATE campus_message_direction SET center_id=2 WHERE account_id='staff-direccion'");
        assertThrows(ApiException.class, () -> box.inbox(nominalHead,nominalDirector.id(),null));
        assertThrows(ApiException.class, () -> box.inbox(nominalHead,center,null));
        assertThrows(ApiException.class, () -> box.send(nominalDirector,center,"x",UUID.randomUUID()));
        assertThrows(ApiException.class, () -> box.send(nominalDirector,tutor.id(),"x",UUID.randomUUID()));
        var sent = box.send(teacher,tutor.id(),"Grupo autorizado",UUID.randomUUID());
        assertEquals(sent,box.inbox(tutor,teacher.id(),null).messages().getFirst());
        String key = destination(box,head,"Profesorado y tutorías");
        var keyForStage = UUID.randomUUID();
        var sentToStage = box.send(head,key,"Al equipo",keyForStage);
        assertEquals(1,box.inbox(teacher,key,null).messages().size());
        assertThrows(ApiException.class,()-> box.inbox(TEACHER,key,null));
        db.update("INSERT INTO academic_teacher_account VALUES (?,3,current_date-2,current_date+2)",NEW_TUTOR.id());
        db.update("INSERT INTO academic_tutorship VALUES (2,3,1,11,current_date-2,current_date+2)");
        assertEquals(sentToStage,box.send(head,key,"Al equipo",keyForStage));
        assertThrows(ApiException.class,()->box.inbox(NEW_TUTOR,key,null));
        box.send(head,key,"Segundo comunicado",UUID.randomUUID());
        assertEquals(1,box.inbox(NEW_TUTOR,key,null).messages().size());
        db.update("UPDATE coverage_head SET ends_on=(now() AT TIME ZONE 'Europe/Madrid')::date");
        assertThrows(ApiException.class,()->box.send(teacher,head.id(),"x",UUID.randomUUID()));
        assertThrows(ApiException.class,()->box.inbox(teacher,head.id(),null));
        assertFalse(contacts(box,DIRECTOR).contains(head.id()));
        assertThrows(ApiException.class,()->box.inbox(tutor,key,null));
        assertThrows(ApiException.class,()->box.send(head,key,"Fuera de plazo",UUID.randomUUID()));
        db.update("UPDATE academic_tutorship SET ends_on=(now() AT TIME ZONE 'Europe/Madrid')::date");
        assertThrows(ApiException.class,()->box.inbox(tutor,teacher.id(),null));
        assertThrows(ApiException.class,()->box.markRead(tutor,teacher.id(),List.of(sent.id())));
        assertThrows(ApiException.class,()->box.send(teacher,tutor.id(),"x",UUID.randomUUID()));
        db.update("UPDATE users SET enabled=false WHERE username=?",teacher.id());
        assertThrows(ApiException.class,()->box.inbox(teacher,null,null));
    }

    @Test void postgresRestrictsConversationsPersistsHistoryAndSerializesRetries() throws Exception {
        String url = System.getenv("TEACHER_CLOCK_TEST_JDBC_URL");
        assumeTrue(url != null, "Requires the isolated Campus PostgreSQL test database");
        assertTrue(url.matches("jdbc:postgresql://[^/]+/educat_demo_[a-z0-9_]+"));
        var ds = new DriverManagerDataSource(url, System.getenv("TEACHER_CLOCK_TEST_JDBC_USER"),
                System.getenv("TEACHER_CLOCK_TEST_JDBC_PASSWORD"));
        var db = new JdbcTemplate(ds);
        String schema = "messages_test_" + UUID.randomUUID().toString().replace("-", "");
        db.execute("CREATE SCHEMA " + schema);
        try {
            ds.setSchema(schema);
            new ResourceDatabasePopulator(new ClassPathResource("db/migration/V1__baseline_core.sql"),
                    new ClassPathResource("db/migration/V2__academic_commands.sql"),
                    new ClassPathResource("db/migration/V6__staff_directory.sql"),
                    new ClassPathResource("db/migration/V7__campus_messages.sql"),
                    new ClassPathResource("db/migration/V8__teacher_schedule.sql"),
                    new ClassPathResource("db/migration/V9__coverage_schedule.sql"),
                    new ClassPathResource("db/migration/V11__message_scope.sql"),
                    new ClassPathResource("db/migration/V12__announcement_subject.sql")).execute(ds);
            for (var a : List.of(FAMILY, TUTOR, TEACHER, DIRECTOR, NEW_TUTOR, HEAD)) {
                db.update("INSERT INTO users VALUES (?, 'unused', ?)", a.id(), a == NEW_TUTOR);
                db.update("INSERT INTO accounts VALUES (?,?,?,'demo',?,'3A')", a.id(), a.id(), a.role(),
                        a == FAMILY ? "s1" : null);
            }
            var box = new CampusMessages(db);
            assertEquals(Set.of("u-tutor"), contacts(box, FAMILY));
            assertEquals(Set.of("u-family","u-director","u-teacher","u-head"), contacts(box, TUTOR));
            assertEquals(Set.of("u-director","u-tutor"), contacts(box, TEACHER));
            assertEquals(Set.of("u-teacher","u-tutor","u-head",destination(box,DIRECTOR,"Comunidad del centro")),
                    contacts(box, DIRECTOR));
            assertThrows(ApiException.class, () -> contacts(box, NEW_TUTOR));
            db.update("INSERT INTO staff_audit(account_id,actor_id,action) VALUES (?, 'u-director','create')",NEW_TUTOR.id());
            db.update("INSERT INTO authorities VALUES (?, 'ROLE_TUTOR')", NEW_TUTOR.id());
            assertEquals(Set.of("u-director"), contacts(box, NEW_TUTOR));
            assertTrue(contacts(box, DIRECTOR).contains(NEW_TUTOR.id()));
            assertThrows(ApiException.class, () -> box.inbox(DIRECTOR,"u-family",null));
            assertThrows(ApiException.class, () -> box.send(TEACHER,"u-head","x",UUID.randomUUID()));

            var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
            var command = UUID.randomUUID();
            var start = new CountDownLatch(1);
            try (var pool = Executors.newFixedThreadPool(2)) {
                java.util.concurrent.Callable<CampusMessages.Message> send = () -> {
                    start.await(5, TimeUnit.SECONDS);
                    return tx.execute(status -> box.send(TUTOR,"u-family","Solo en este hilo",command));
                };
                var a = pool.submit(send);
                var b = pool.submit(send);
                start.countDown();
                assertEquals(a.get(10, TimeUnit.SECONDS), b.get(10, TimeUnit.SECONDS));
            }
            assertEquals(1, db.queryForObject("SELECT count(*) FROM outbox", Integer.class));
            assertFalse(db.queryForObject("SELECT payload::text FROM outbox",String.class).contains("Solo en este hilo"));
            assertThrows(ApiException.class, () -> box.send(TUTOR,"u-director","Solo en este hilo",command));
            var persisted = new CampusMessages(db).inbox(FAMILY,"u-tutor",null);
            assertEquals(1, persisted.contacts().getFirst().unread());
            assertEquals(1, persisted.messages().size());
            long id = persisted.messages().getFirst().id();
            assertEquals(0, box.markRead(DIRECTOR,"u-tutor",List.of(id)));
            assertEquals(0, box.markRead(TUTOR,"u-family",List.of(id)));
            assertEquals(1, box.markRead(FAMILY,"u-tutor",List.of(id)));
            assertEquals(0, box.markRead(FAMILY,"u-tutor",List.of(id)));
            assertNotNull(box.inbox(TUTOR,"u-family",null).messages().getFirst().readAt());
            tx.executeWithoutResult(status -> {
                for (int i = 0; i < CampusMessages.PAGE; i++)
                    box.send(FAMILY,"u-tutor","Fila " + i,UUID.randomUUID());
            });
            var latest = box.inbox(TUTOR,"u-family",null);
            assertTrue(latest.hasOlder());
            assertEquals(CampusMessages.PAGE,latest.messages().size());
            var oldest = box.inbox(TUTOR,"u-family",latest.messages().getFirst().id());
            assertFalse(oldest.hasOlder());
            assertEquals(id, oldest.messages().getFirst().id());
            checkAnnouncements(box, db, tx);
            checkAssignments(box, db);
            checkCenterAndStage(box, db, tx);
            db.update("UPDATE accounts SET group_id='3B' WHERE id='u-tutor'");
            assertFalse(contacts(box,FAMILY).contains(TUTOR.id()));
            assertThrows(ApiException.class, () -> box.inbox(TEACHER,"u-tutor",null));
            assertThrows(ApiException.class, () -> box.send(HEAD,"u-tutor","x",UUID.randomUUID()));
            assertThrows(ApiException.class, () -> box.markRead(TUTOR,"u-head",List.of(id)));
            db.update("UPDATE accounts SET group_id='3A' WHERE id='u-tutor'");
            db.update("INSERT INTO staff_departures(account_id,departed_by) VALUES ('u-tutor','u-director')");
            assertFalse(contacts(box,FAMILY).contains(TUTOR.id()));
            assertThrows(ApiException.class, () -> box.inbox(FAMILY,"u-tutor",null));
            assertThrows(ApiException.class, () -> box.inbox(TUTOR,null,null));
            assertThrows(ApiException.class, () -> box.send(DIRECTOR,"u-tutor","x",UUID.randomUUID()));
            assertThrows(ApiException.class, () -> box.markRead(FAMILY,"u-tutor",List.of(id)));
            assertThrows(ApiException.class, () -> box.inbox(HEAD,"u-tutor",null));
            assertThrows(ApiException.class, () -> box.send(TEACHER,"u-tutor","x",UUID.randomUUID()));
        } finally {
            ds.setSchema("public");
            db.execute("DROP SCHEMA " + schema + " CASCADE");
        }
    }
}
