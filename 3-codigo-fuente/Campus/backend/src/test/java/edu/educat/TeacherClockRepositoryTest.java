package edu.educat;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import static org.junit.jupiter.api.Assertions.*;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

class TeacherClockRepositoryTest {
    private static final LocalDate DAY = LocalDate.parse("2026-11-09");
    private static final Instant ENTRY = Instant.parse("2026-11-09T08:00:00Z");
    private static final Instant EXIT = Instant.parse("2026-11-09T16:00:00Z");

    @Test void postgresSerializesDuplicatesAndPersistsAcrossRepositoryInstances() throws Exception {
        String url = System.getenv("TEACHER_CLOCK_TEST_JDBC_URL");
        assumeTrue(url != null, "Requires a dedicated PostgreSQL demo database");
        assertTrue(url.matches("jdbc:postgresql://[^/]+/educat_demo_[a-z0-9_]+"), "Use a dedicated educat_demo_* database");
        String username = System.getenv("TEACHER_CLOCK_TEST_JDBC_USER");
        String password = System.getenv("TEACHER_CLOCK_TEST_JDBC_PASSWORD");
        var admin = new JdbcTemplate(new DriverManagerDataSource(url, username, password));
        String schema = "teacher_clock_test_" + UUID.randomUUID().toString().replace("-", "");
        admin.execute("CREATE SCHEMA " + schema);
        try {
            var ds = new DriverManagerDataSource(url, username, password);
            ds.setSchema(schema);
            new ResourceDatabasePopulator(new ClassPathResource("db/migration/V4__teacher_clock_demo.sql")).execute(ds);
            var jdbc = new JdbcTemplate(ds);
            var tx = new DataSourceTransactionManager(ds);
            var store = new TeacherClockRepository(jdbc, tx);
            assertEquals("entry-required", store.mark(DAY, TeacherClock.Action.OUT, EXIT).code());
            assertEquals(TeacherClock.Marks.EMPTY, store.read(DAY));
            race(store, TeacherClock.Action.IN, ENTRY);
            assertEquals("clock-regressed", store.mark(DAY, TeacherClock.Action.OUT, ENTRY.minusSeconds(1)).code());
            race(store, TeacherClock.Action.OUT, EXIT);
            var reopened = new TeacherClockRepository(new JdbcTemplate(ds), new DataSourceTransactionManager(ds));
            assertEquals(new TeacherClock.Marks(ENTRY, EXIT), reopened.read(DAY));
            assertEquals("unchanged", reopened.mark(DAY, TeacherClock.Action.OUT, EXIT.plusSeconds(60)).code());
            assertEquals(new TeacherClock.Marks(ENTRY, EXIT), reopened.read(DAY));
            assertEquals(TeacherClock.Marks.EMPTY, reopened.read(DAY.plusDays(1)));
        } finally {
            admin.execute("DROP SCHEMA " + schema + " CASCADE");
        }
    }

    private static void race(TeacherClockRepository store, TeacherClock.Action action, Instant at) throws Exception {
        var ready = new CountDownLatch(2);
        var go = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            java.util.concurrent.Callable<String> mark = () -> {
                ready.countDown();
                assertTrue(go.await(5, TimeUnit.SECONDS));
                return store.mark(DAY, action, at).code();
            };
            var first = pool.submit(mark);
            var second = pool.submit(mark);
            assertTrue(ready.await(5, TimeUnit.SECONDS));
            go.countDown();
            assertEquals(java.util.Set.of("saved", "unchanged"),
                java.util.Set.of(first.get(8, TimeUnit.SECONDS), second.get(8, TimeUnit.SECONDS)));
        }
    }
}
