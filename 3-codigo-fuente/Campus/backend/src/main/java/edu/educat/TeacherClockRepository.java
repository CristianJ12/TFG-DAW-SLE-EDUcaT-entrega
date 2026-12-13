package edu.educat;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Repository
class TeacherClockRepository {
    private static final String SELECT = "SELECT entered_at, exited_at FROM teacher_clock_demo WHERE clock_day = ?";
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transactions;

    TeacherClockRepository(JdbcTemplate jdbc, PlatformTransactionManager manager) {
        this.jdbc = jdbc;
        transactions = new TransactionTemplate(manager);
        transactions.setIsolationLevel(TransactionDefinition.ISOLATION_READ_COMMITTED);
    }

    TeacherClock.Marks read(LocalDate day) {
        return read(day, false);
    }

    TeacherClockMonth month(LocalDate today) {
        var days = jdbc.query("""
            SELECT clock_day, entered_at, exited_at FROM teacher_clock_demo
            WHERE clock_day BETWEEN ? AND ? ORDER BY clock_day
            """, TeacherClockMonth::row, today.withDayOfMonth(1), today);
        return new TeacherClockMonth(today.toString(), days);
    }

    TeacherClock.Result mark(LocalDate day, TeacherClock.Action action, Instant at) {
        // PostgreSQL stores microseconds; truncate instead of letting JDBC round into another UTC day.
        var timestamp = at.truncatedTo(ChronoUnit.MICROS).atOffset(ZoneOffset.UTC);
        if (!timestamp.toLocalDate().equals(day)) throw new IllegalArgumentException("Clock day mismatch");
        return transactions.execute(status -> {
            if (action == TeacherClock.Action.IN) {
                int inserted = jdbc.update("""
                    INSERT INTO teacher_clock_demo (clock_day, entered_at) VALUES (?, ?)
                    ON CONFLICT DO NOTHING
                    """, day, timestamp);
                return new TeacherClock.Result(inserted == 1 ? "saved" : "unchanged", read(day));
            }
            // A missing entry is a valid observation, including when a concurrent entry has not committed yet.
            var current = read(day, true);
            if (current.entry() == null) return new TeacherClock.Result("entry-required", current);
            if (current.exit() != null) return new TeacherClock.Result("unchanged", current);
            if (timestamp.toInstant().isBefore(current.entry())) return new TeacherClock.Result("clock-regressed", current);
            jdbc.update("UPDATE teacher_clock_demo SET exited_at = ? WHERE clock_day = ?", timestamp, day);
            return new TeacherClock.Result("saved", read(day));
        });
    }

    private TeacherClock.Marks read(LocalDate day, boolean lock) {
        return jdbc.query(SELECT + (lock ? " FOR UPDATE" : ""), rs -> {
            if (!rs.next()) return TeacherClock.Marks.EMPTY;
            var exit = rs.getObject("exited_at", OffsetDateTime.class);
            return new TeacherClock.Marks(rs.getObject("entered_at", OffsetDateTime.class).toInstant(),
                exit == null ? null : exit.toInstant());
        }, day);
    }
}
