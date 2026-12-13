package edu.educat;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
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
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.assumeTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class TeacherClockMonthTest {
    private static final String CLOCK = "/api/teacher-clock";
    private static final String MONTH = CLOCK + "?calendar=month";
    private static final String DEMO = CLOCK + "/demo?calendar=month";
    private final String schema = "mes_" + UUID.randomUUID().toString().replace("-", "");
    private final UsernamePasswordAuthenticationToken teacher = actor("staff-a", "ROLE_TEACHER");
    private final UsernamePasswordAuthenticationToken tutor = actor("staff-b", "ROLE_TUTOR");
    private final UsernamePasswordAuthenticationToken demo = actor("u-teacher", "ROLE_TEACHER");
    private DriverManagerDataSource ds;
    private JdbcTemplate db;
    private MockMvc mvc;

    private static UsernamePasswordAuthenticationToken actor(String id, String role) {
        return UsernamePasswordAuthenticationToken.authenticated(id, null, List.of(new SimpleGrantedAuthority(role)));
    }

    @BeforeEach void setup() {
        String url = System.getenv("TEACHER_CLOCK_TEST_JDBC_URL");
        assumeTrue(url != null, "Requiere PostgreSQL de pruebas");
        assertTrue(url.matches("jdbc:postgresql://[^/]+/educat_demo_[a-z0-9_]+"));
        ds = new DriverManagerDataSource(url, System.getenv("TEACHER_CLOCK_TEST_JDBC_USER"),
            System.getenv("TEACHER_CLOCK_TEST_JDBC_PASSWORD"));
        db = new JdbcTemplate(ds);
        db.execute("CREATE SCHEMA " + schema);
        ds.setSchema(schema);
        new ResourceDatabasePopulator(new ClassPathResource("db/migration/V1__baseline_core.sql"),
            new ClassPathResource("db/migration/V2__academic_commands.sql"),
            new ClassPathResource("db/migration/V4__teacher_clock_demo.sql"),
            new ClassPathResource("db/migration/V6__staff_directory.sql"),
            new ClassPathResource("db/migration/V8__teacher_schedule.sql")).execute(ds);
        db.update("INSERT INTO users VALUES ('staff-a','unused',true), ('staff-b','unused',true)");
        db.update("INSERT INTO authorities VALUES ('staff-a','ROLE_TEACHER'), ('staff-b','ROLE_TUTOR')");
        db.update("""
            INSERT INTO accounts (id,name,role,label) VALUES
            ('staff-a','A','teacher','Docente'), ('staff-b','B','tutor','Tutoría')
            """);
        db.update("INSERT INTO academic_educator VALUES (1), (2)");
        db.update("""
            INSERT INTO academic_teacher_account VALUES
            ('staff-a',1,'2026-01-01','2027-01-01'), ('staff-b',2,'2026-01-01','2027-01-01')
            """);
        demo.setDetails(DemoAccounts.SESSION_MARKER);
        mvc = application("2026-03-14T23:30:00Z", true);
    }

    private MockMvc application(String instant, boolean enabled) {
        var clock = Clock.fixed(Instant.parse(instant), ZoneOffset.UTC);
        var schedule = new TeacherSchedule(db, new ObjectMapper(), clock);
        var store = new TeacherClockRepository(db, new DataSourceTransactionManager(ds));
        var demos = new DemoAccounts(enabled, new BCryptPasswordEncoder(4));
        return MockMvcBuilders.standaloneSetup(new TeacherWorkdayController(schedule, db, clock),
            new TeacherClockController(store, demos, true, clock)).setControllerAdvice(new ApiErrorHandler()).build();
    }

    @AfterEach void cleanup() {
        if (db != null) {
            ds.setSchema(null);
            db.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        }
    }

    @Test void onlyOwnMarksFromFirstThroughTodayInMadrid() throws Exception {
        db.update("""
            INSERT INTO teacher_workday VALUES
            ('staff-a','2026-03-15','2026-03-14 23:01:00+00',null),
            ('staff-b','2026-03-13','2026-03-13 08:15:00+01',null),
            ('staff-a','2026-03-16','2026-03-16 08:00:00+01',null),
            ('staff-a','2026-02-28','2026-02-28 08:00:00+01',null),
            ('staff-a','2026-03-01','2026-03-01 08:00:00+01','2026-03-01 14:00:00+01')
            """);
        mvc.perform(get(MONTH).principal(teacher).param("account_id", "staff-b").param("day", "2026-03-16"))
            .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
            .andExpect(content().json("""
                {"day":"2026-03-15","days":[
                    {"day":"2026-03-01","entry":"2026-03-01T07:00:00Z","exit":"2026-03-01T13:00:00Z"},
                    {"day":"2026-03-15","entry":"2026-03-14T23:01:00Z","exit":null}]}
                """, JsonCompareMode.STRICT));
        mvc.perform(get(MONTH).principal(tutor)).andExpect(status().isOk())
            .andExpect(content().json("""
                {"day":"2026-03-15","days":[{"day":"2026-03-13","entry":"2026-03-13T07:15:00Z","exit":null}]}
                """, JsonCompareMode.STRICT));
        mvc.perform(get(CLOCK).principal(teacher)).andExpect(status().isOk())
            .andExpect(content().json("""
                {"code":"ok","day":"2026-03-15","entry":"2026-03-14T23:01:00Z","exit":null}
                """, JsonCompareMode.STRICT));
    }

    @Test void demoHasItsOwnUtcMonthAndOpenMark() throws Exception {
        db.update("""
            INSERT INTO teacher_clock_demo VALUES
            ('2026-03-14','2026-03-14 23:02:00+00',null),
            ('2026-03-15','2026-03-15 08:00:00+00',null),
            ('2026-02-28','2026-02-28 08:00:00+00',null),
            ('2026-03-01','2026-03-01 08:00:00+00','2026-03-01 15:00:00+00')
            """);
        mvc.perform(get(DEMO).principal(demo)).andExpect(status().isOk())
            .andExpect(header().string("Cache-Control", "no-store"))
            .andExpect(content().json("""
                {"day":"2026-03-14","days":[
                    {"day":"2026-03-01","entry":"2026-03-01T08:00:00Z","exit":"2026-03-01T15:00:00Z"},
                    {"day":"2026-03-14","entry":"2026-03-14T23:02:00Z","exit":null}]}
                """, JsonCompareMode.STRICT));
    }

    @Test void emptyMonthsRollOverAtDifferentInstants() throws Exception {
        var app = application("2026-03-31T22:10:00Z", true);
        app.perform(get(MONTH).principal(teacher)).andExpect(status().isOk())
            .andExpect(content().json("{\"day\":\"2026-04-01\",\"days\":[]}", JsonCompareMode.STRICT));
        app.perform(get(DEMO).principal(demo)).andExpect(status().isOk())
            .andExpect(content().json("{\"day\":\"2026-03-31\",\"days\":[]}", JsonCompareMode.STRICT));
    }

    @Test void calendarsKeepTheDailyAccessRules() throws Exception {
        mvc.perform(get(DEMO)).andExpect(status().isUnauthorized());
        mvc.perform(get(DEMO).principal(teacher)).andExpect(status().isForbidden());
        mvc.perform(get(DEMO).principal(actor("u-teacher", "ROLE_TEACHER"))).andExpect(status().isForbidden());
        mvc.perform(get(MONTH).principal(demo)).andExpect(status().isForbidden());
        mvc.perform(get(MONTH).principal(actor("staff-a", "ROLE_DIRECTOR"))).andExpect(status().isForbidden());
        db.update("UPDATE academic_teacher_account SET ends_on='2026-03-15' WHERE account_id='staff-a'");
        db.update("INSERT INTO staff_departures (account_id,departed_by) VALUES ('staff-b','staff-a')");
        mvc.perform(get(MONTH).principal(teacher)).andExpect(status().isForbidden());
        mvc.perform(get(MONTH).principal(tutor)).andExpect(status().isForbidden());
        application("2026-03-14T23:30:00Z", false).perform(get(DEMO).principal(demo))
            .andExpect(status().isNotFound());
    }
}
