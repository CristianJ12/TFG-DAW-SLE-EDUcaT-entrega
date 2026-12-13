package edu.educat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.transaction.support.TransactionTemplate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

class ScheduledCoverageTest {
    private static final String HEAD="staff-head", A="staff-a", B="staff-b", C="staff-c", D="staff-d";
    private static final String DATE="2026-12-16";
    private static final ObjectMapper JSON=new ObjectMapper();
    private final String schema="guardias_"+UUID.randomUUID().toString().replace("-","");
    private DriverManagerDataSource ds;
    private JdbcTemplate db;
    private TransactionTemplate tx;
    private ScheduledCoverage service;
    private String session;

    private void at(String time) {
        service=new ScheduledCoverage(db,Clock.fixed(Instant.parse(DATE+"T"+time+"Z"),ZoneOffset.UTC));
    }

    private static String role(String actor) {
        return switch (actor) {
            case HEAD,"staff-other" -> "head";
            case B -> "tutor";
            case "staff-director" -> "director";
            default -> "teacher";
        };
    }

    private static UsernamePasswordAuthenticationToken auth(String actor) {
        return new UsernamePasswordAuthenticationToken(actor,"",List.of(
            new SimpleGrantedAuthority("ROLE_"+role(actor).toUpperCase(java.util.Locale.ROOT))));
    }

    @BeforeEach void fixture() {
        String url=System.getenv("TEACHER_CLOCK_TEST_JDBC_URL");
        assumeTrue(url!=null,"Se necesita PostgreSQL desechable");
        assertTrue(url.matches("jdbc:postgresql://[^/]+/educat_demo_[a-z0-9_]+"));
        ds=new DriverManagerDataSource(url,System.getenv("TEACHER_CLOCK_TEST_JDBC_USER"),
            System.getenv("TEACHER_CLOCK_TEST_JDBC_PASSWORD"));
        db=new JdbcTemplate(ds);
        db.execute("CREATE SCHEMA "+schema);
        ds.setSchema(schema);
        tx=new TransactionTemplate(new DataSourceTransactionManager(ds));
        for (String file:List.of("V1__baseline_core","V2__academic_commands","V6__staff_directory",
                "V8__teacher_schedule","V9__coverage_schedule"))
            new ResourceDatabasePopulator(new ClassPathResource("db/migration/"+file+".sql")).execute(ds);
        for (String id:List.of(HEAD,A,B,C,D,"staff-other","staff-director")) {
            db.update("INSERT INTO users VALUES (?,'unused',true)",id);
            db.update("INSERT INTO accounts VALUES (?,?,?,'Prueba',null,null)",id,id,role(id));
            db.update("INSERT INTO authorities VALUES (?,?)",id,auth(id).getAuthorities().iterator().next().getAuthority());
        }
        tx.executeWithoutResult(status -> {
            db.queryForObject("SELECT set_config('educat.today',?,true)",String.class,DATE);
            db.queryForObject("SELECT set_config('educat.teacher',?,true)",String.class,A);
            db.queryForObject("SELECT set_config('educat.tutor',?,true)",String.class,B);
            new ResourceDatabasePopulator(new ClassPathResource("teacher-schedule.sql")).execute(ds);
            db.update("INSERT INTO academic_teacher_account SELECT * FROM muestra_cuentas");
            db.update("""
                INSERT INTO academic_occurrence(id,center_id,group_id,subject_id,teacher_id,substitute_id,class_day,starts_at,ends_at,room)
                SELECT id,center_id,group_id,subject_id,teacher_id,substitute_id,class_day,starts_at,ends_at,room FROM muestra_clases
                """);
        });
        db.update("INSERT INTO academic_educator VALUES (86301),(86302)");
        db.update("INSERT INTO academic_educator_center VALUES (86301,86000),(86302,86000)");
        db.update("""
            INSERT INTO academic_teacher_account VALUES ('staff-c',86301,'2026-09-01','2027-07-01'),
                ('staff-d',86302,'2026-09-01','2027-07-01')
            """);
        db.update("INSERT INTO coverage_primary VALUES (86000,'JORNADA')");
        db.update("INSERT INTO coverage_head VALUES (?,86000,'2026-09-01','2027-07-01')",HEAD);
        db.update("INSERT INTO coverage_day VALUES (86000,'2026-12-16',true)");
        db.update("INSERT INTO coverage_calendar(occurrence_id) SELECT id FROM academic_occurrence WHERE room IN ('Aula 0','Aula 1') AND class_day='2026-12-16'");
        db.update("""
            INSERT INTO coverage_duty VALUES
             (86000,'2026-12-16',86005,'07:00','12:00','GREEN'),
             (86000,'2026-12-16',86006,'08:00','10:00','GREEN'),
             (86000,'2026-12-16',86301,'08:00','10:00','GREEN'),
             (86000,'2026-12-16',86302,'07:00','12:00','BLACK')
            """);
        at("06:00:00");
        session=first().path("id").asText();
    }

    @AfterEach void cleanup() {
        if (db!=null) {
            ds.setSchema(null);
            db.execute("DROP SCHEMA "+schema+" CASCADE");
        }
    }

    private JsonNode first() { return board().get(0); }
    private JsonNode board() { return JSON.valueToTree(service.issued(auth(HEAD))).path("sessions"); }
    private JsonNode inbox(String who) { return JSON.valueToTree(service.received(auth(who))).path("offers"); }

    private Map<String,Object> request() {
        return Map.of("sessionId",session,"proposalId",first().at("/candidates/0/proposalId").asText());
    }

    private void command(String who,String action,Map<String,Object> input,UUID key) {
        tx.executeWithoutResult(status -> service.command(auth(who),action,input,key));
    }

    private void send() { command(HEAD,CoverageOffer.ACTION,request(),UUID.randomUUID()); }
    private void advance() { tx.executeWithoutResult(status -> service.advanceDue()); }

    private String scalar(String sql) { return db.queryForObject(sql,String.class); }

    @Test void orderCountsConfirmedAndPendingMinutesIgnoresOtherWeeksAndExcludesTheOwner() {
        var list=first().path("candidates");
        assertEquals(3,list.size());
        assertEquals(C,list.get(0).path("name").asText());
        assertEquals(B,list.get(1).path("name").asText());
        assertEquals(50,list.get(1).path("dayMinutes").asInt());
        assertEquals(D,list.get(2).path("name").asText());
        db.update("""
            INSERT INTO academic_occurrence(center_id,group_id,subject_id,teacher_id,substitute_id,class_day,starts_at,ends_at,room)
            SELECT 86000,86001,86003,86005,86301,d,'11:00','11:35','Semanal'
            FROM (VALUES (date '2026-12-13'),(date '2026-12-14'),(date '2026-12-20'),(date '2026-12-21')) x(d)
            """);
        assertEquals(70,first().at("/candidates/0/weekMinutes").asInt());
        send();
        assertEquals("PENDING",first().path("status").asText());
        var next=board().get(1);
        assertEquals(B,next.at("/candidates/0/name").asText());
        assertEquals(120,next.at("/candidates/1/weekMinutes").asInt());
        assertEquals(50,next.at("/candidates/1/dayMinutes").asInt());
    }

    @Test void overlappingDutyWindowsNeverMultiplyConfirmedOrPendingMinutes() {
        var original=first();
        db.update("""
            INSERT INTO coverage_duty VALUES
              (86000,'2026-12-16',86006,'07:30','10:30','GREEN'),
              (86000,'2026-12-16',86301,'07:30','10:30','GREEN')
            """);
        assertEquals(50,first().at("/candidates/1/dayMinutes").asInt());
        assertEquals(original,first());
        send();
        var next=board().get(1).path("candidates");
        assertEquals(3,next.size());
        for (int i=0;i<2;i++) {
            assertEquals(50,next.get(i).path("dayMinutes").asInt());
            assertEquals(50,next.get(i).path("weekMinutes").asInt());
        }
    }

    @Test void onlyHeadChoosesAndOnlyRecipientCanAcceptOnce() {
        var data=request();
        for (String other:List.of(A,B,"staff-director","staff-other")) {
            assertThrows(ApiException.class,()->service.issued(auth(other)));
            assertThrows(ApiException.class,()->command(other,CoverageOffer.ACTION,data,UUID.randomUUID()));
        }
        assertThrows(ApiException.class,()->command(HEAD,CoverageOffer.ACTION,
            Map.of("sessionId",session,"teacherId",D),UUID.randomUUID()));
        UUID key=UUID.randomUUID();
        command(HEAD,CoverageOffer.ACTION,data,key);
        command(HEAD,CoverageOffer.ACTION,data,key);
        assertEquals(1,inbox(C).size());
        assertEquals(0,inbox(D).size());
        Map<String,Object> response=Map.of("offerId",inbox(C).get(0).path("id").asText(),"decision","ACCEPTED");
        assertThrows(ApiException.class,()->command(B,CoverageOffer.RESPOND,response,UUID.randomUUID()));
        command(C,CoverageOffer.RESPOND,response,key);
        command(C,CoverageOffer.RESPOND,response,key);
        assertThrows(ApiException.class,()->command(C,CoverageOffer.RESPOND,response,UUID.randomUUID()));
        assertEquals("ASSIGNED",first().path("status").asText());
        assertEquals("86301",scalar("SELECT substitute_id FROM academic_occurrence WHERE id='"+session+"'"));
        assertEquals("2",scalar("SELECT COUNT(*) FROM outbox"));
        assertEquals(DATE,scalar("SELECT class_day FROM academic_occurrence WHERE id='"+session+"'"));
    }

    @Test void preferenceCalendarChecksAvailabilityAndRefreshesAStaleChoice() {
        var old=request();
        db.update("UPDATE coverage_calendar SET priority='BLACK,PT,GREEN'");
        assertEquals(D,first().at("/candidates/0/name").asText());
        assertThrows(ApiException.class,()->command(HEAD,CoverageOffer.ACTION,old,UUID.randomUUID()));
        db.update("UPDATE coverage_calendar SET priority='GREEN,BLACK,PT',consult=true");
        assertEquals("CONSULT",first().path("status").asText());
        db.update("INSERT INTO coverage_duty VALUES (86000,'2026-12-16',86006,'08:35','08:36','ABSENT')");
        db.update("INSERT INTO coverage_duty VALUES (86000,'2026-12-16',86301,'08:49','09:00','PROTECTED')");
        db.update("UPDATE coverage_duty SET starts_at='08:01' WHERE person_id=86302");
        assertEquals("UNCOVERED",first().path("status").asText());
        db.update("UPDATE coverage_duty SET starts_at='08:00' WHERE person_id=86302");
        assertEquals("AVAILABLE",first().path("status").asText());
        db.update("UPDATE coverage_day SET teaching=false");
        assertEquals("UNCOVERED",first().path("status").asText());
        db.update("UPDATE coverage_day SET teaching=true");
        db.update("UPDATE users SET enabled=false WHERE username=?",D);
        assertEquals("UNCOVERED",first().path("status").asText());
        assertEquals("0",scalar("SELECT count(*) FROM outbox"));
    }

    @Test void refusalWaitsForHeadAndSilenceAdvancesOnlyOnceAtOneMinute() {
        send();
        String id=inbox(C).get(0).path("id").asText();
        command(C,CoverageOffer.RESPOND,Map.of("offerId",id,"decision","REJECTED"),UUID.randomUUID());
        assertTrue(inbox(B).isEmpty());
        assertEquals(B,first().at("/candidates/0/name").asText());
        send();
        at("06:58:59");
        advance();
        assertEquals("PENDING",inbox(B).get(0).path("status").asText());
        at("06:59:00");
        advance();
        advance();
        assertEquals("EXPIRED",inbox(B).get(0).path("status").asText());
        assertEquals(1,inbox(D).size());
        assertEquals("PENDING",inbox(D).get(0).path("status").asText());
        at("07:00:00");
        advance();
        assertEquals("EXPIRED",inbox(D).get(0).path("status").asText());
        assertEquals("UNCOVERED",first().path("status").asText());
        assertEquals("0",scalar("SELECT COUNT(*) FROM coverage_offer WHERE status='ACCEPTED'"));
    }

    @Test void partialAbsenceCoversWholeLessonAndNeverPublishesTheReason() {
        db.update("DELETE FROM coverage_calendar");
        assertTrue(board().isEmpty());
        db.update("INSERT INTO coverage_duty VALUES (86000,'2026-12-16',86005,'08:49','09:00','ABSENT')");
        assertEquals(1,board().size());
        assertEquals("08:00–08:50",first().path("time").asText());
        assertFalse(board().toString().contains("ABSENT"));
        db.update("UPDATE coverage_duty SET starts_at='08:01' WHERE person_id=86301");
        assertEquals(B,first().at("/candidates/0/name").asText());
        send();
        assertEquals("08:00–08:50",inbox(B).get(0).path("time").asText());
    }

    @Test void teacherCannotCoverAnotherClassEvenIfTheDutyClaimsAvailability() {
        db.update("""
            INSERT INTO academic_occurrence(center_id,group_id,subject_id,teacher_id,substitute_id,class_day,starts_at,ends_at,room)
            VALUES (86000,86002,86004,86005,86301,'2026-12-16','08:45','09:00','Otra clase')
            """);
        assertEquals(B,first().at("/candidates/0/name").asText());
        assertFalse(first().path("candidates").toString().contains(C));
        assertTrue(board().get(1).path("candidates").toString().contains(C));
    }

    @Test void tieRequiringConsultationDoesNotAdvanceSilently() {
        db.update("UPDATE coverage_calendar SET consult=true");
        db.update("UPDATE coverage_duty SET kind='GREEN' WHERE kind='BLACK'");
        assertEquals("CONSULT",first().path("status").asText());
        send();
        at("06:59:01");
        advance();
        assertEquals("CONSULT",first().path("status").asText());
        assertEquals("0",scalar("SELECT count(*) FROM coverage_offer WHERE status='PENDING'"));
    }

    @Test void classWithRecordCannotBeReassignedAndClosedDayCannotReceiveAnOffer() {
        db.update("""
            INSERT INTO academic_class_record
                SELECT id,'staff-a',teacher_id,center_id,group_id,subject_id,class_day,starts_at,ends_at,'{}',now()
                FROM academic_occurrence WHERE id=?
            """,UUID.fromString(session));
        assertEquals("UNCOVERED",first().path("status").asText());
        assertTrue(first().path("candidates").isEmpty());
        db.update("UPDATE coverage_day SET teaching=false");
        assertTrue(board().get(1).path("candidates").isEmpty());
    }

    @Test void revalidateOnAnswerAndProtectPersonalAccess() {
        send();
        db.update("INSERT INTO coverage_duty VALUES (86000,'2026-12-16',86301,'08:45','09:00','ABSENT')");
        var id=inbox(C).get(0).path("id").asText();
        assertThrows(ApiException.class,()->command(C,CoverageOffer.RESPOND,
            Map.of("offerId",id,"decision","ACCEPTED"),UUID.randomUUID()));
        db.update("UPDATE coverage_head SET ends_on='2026-12-16'");
        assertFalse(service.canIssue(auth(HEAD)));
        db.update("UPDATE academic_teacher_account SET ends_on='2026-12-16' WHERE account_id=?",C);
        assertThrows(ApiException.class,()->service.received(auth(C)));
        at("06:59:00");
        advance();
        assertEquals("0",scalar("SELECT count(*) FROM coverage_offer WHERE status='PENDING'"));
    }

    private JsonNode preview(Map<String,Object> input) {
        return JSON.valueToTree(tx.execute(s->service.planning(auth(HEAD),input,false)));
    }

    private void confirm(Map<String,Object> input, JsonNode result) {
        var copy=new java.util.LinkedHashMap<>(input);
        copy.put("version",result.path("version").asText());
        tx.executeWithoutResult(s->service.planning(auth(HEAD),copy,true));
    }

    private Map<String,Object> absent(String actor, String from, String to) {
        return Map.of("date",DATE,"answers",List.of(),"absences",List.of(Map.of("teacherId",actor,"from",from,"to",to)));
    }

    @Test void confirmedPreviewIsBoundToCurrentScheduleAndDoesNotSendAnOffer() {
        db.update("DELETE FROM coverage_calendar");
        var input=absent(A,"08:04","08:05");
        var result=preview(input);
        assertEquals(C,result.at("/rows/0/teacher").asText());
        assertTrue(board().isEmpty());
        assertTrue(result.path("canApply").asBoolean());
        assertThrows(ApiException.class,()->tx.executeWithoutResult(s->service.planning(auth(B),input,false)));
        assertThrows(ApiException.class,()->preview(absent("staff-other","","")));
        db.update("INSERT INTO coverage_duty VALUES (86000,'2026-12-16',86301,'08:32','08:33','PROTECTED')");
        assertThrows(ApiException.class,()->confirm(input,result));
        assertTrue(board().isEmpty());
        var changed=preview(input);
        assertEquals(B,changed.at("/rows/0/teacher").asText());
        confirm(input,changed);
        assertEquals(1,board().size());
        assertEquals(B,first().at("/candidates/0/name").asText());
        assertEquals("0",scalar("SELECT count(*) FROM outbox"));
    }

    @Test void conditionsCannotBypassTheTimetableAndAuthorizationRequiresAConfirmedAnswer() {
        db.update("DELETE FROM coverage_calendar");
        db.update("""
            INSERT INTO coverage_condition(occurrence_id,person_id,requirement,step)
            SELECT id,86302,'AUTHORIZATION',1 FROM academic_occurrence WHERE room='Aula 0'
            """);
        var input=absent(A,"08:10","08:11");
        var wait=preview(input);
        assertFalse(wait.path("canApply").asBoolean());
        assertThrows(ApiException.class,()->confirm(input,wait));
        assertTrue(board().isEmpty());
        var yes=new java.util.LinkedHashMap<>(input);
        yes.put("answers",List.of(Map.of("id",wait.at("/questions/0/id").asText(),"value",true)));
        var ready=preview(yes);
        assertEquals(D,ready.at("/rows/0/teacher").asText());
        assertEquals("0",scalar("SELECT count(*) FROM coverage_condition WHERE answer IS NOT NULL"));
        confirm(yes,ready);
        assertEquals(D,first().at("/candidates/0/name").asText());
        assertEquals(1,first().path("candidates").size());
        db.update("DELETE FROM coverage_duty WHERE person_id=86302");
        assertEquals("UNCOVERED",first().path("status").asText());
    }

    @Test void acceptedClassIsPreservedUnlessItsOwnSubstituteIsAbsentAndHeadConfirms() {
        send();
        command(C,CoverageOffer.RESPOND,Map.of("offerId",inbox(C).get(0).path("id").asText(),"decision","ACCEPTED"),UUID.randomUUID());
        var other=absent(D,"08:10","08:20");
        confirm(other,preview(other));
        assertEquals("ASSIGNED",first().path("status").asText());
        var affected=absent(C,"08:10","08:20");
        var changes=preview(affected);
        assertTrue(changes.toString().contains("retirará la sustitución aceptada"));
        assertEquals("ASSIGNED",first().path("status").asText());
        assertEquals("2",scalar("SELECT COUNT(*) FROM outbox"));
        confirm(affected,changes);
        assertEquals("EXPIRED",inbox(C).get(0).path("status").asText());
        assertEquals(B,first().at("/candidates/0/name").asText());
        assertEquals("3",scalar("SELECT COUNT(*) FROM outbox"));
    }

    @Test void twoExplicitPartsOfOneLessonAreCoveredWithoutChangingTheDates() {
        db.update("DELETE FROM coverage_calendar");
        db.update("UPDATE academic_occurrence SET group_id=86001,subject_id=86003,starts_at='08:50' WHERE room='Aula 1'");
        db.update("""
            INSERT INTO coverage_activity(occurrence_id,block_id)
            SELECT id,? FROM academic_occurrence WHERE room IN ('Aula 0','Aula 1')
            """,UUID.randomUUID());
        var input=absent(A,"08:04","08:05");
        var result=preview(input);
        assertEquals(2,result.path("rows").size());
        assertTrue(board().isEmpty());
        confirm(input,result);
        assertEquals(2,board().size());
        assertEquals("08:50–09:50",board().get(1).path("time").asText());
    }

    @Test void twoSimultaneousOffersForOneClassProduceOneNotification() throws Exception {
        var proposal=request();
        var latch=new CountDownLatch(1);
        try (var pool=Executors.newFixedThreadPool(2)) {
            var results=List.of(1,2).stream().map(i->pool.submit(()->{
                latch.await();
                try { command(HEAD,CoverageOffer.ACTION,proposal,UUID.randomUUID()); return 200; }
                catch (ApiException ex) { return ex.getStatusCode().value(); }
            })).toList();
            latch.countDown();
            assertEquals(609,results.get(0).get()+results.get(1).get());
        }
        assertEquals("1",scalar("SELECT count(*) FROM coverage_offer"));
        assertEquals("1",scalar("SELECT count(*) FROM outbox"));
    }
}
