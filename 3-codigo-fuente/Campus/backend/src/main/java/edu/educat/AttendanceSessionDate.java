package edu.educat;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.Map;
import java.util.Optional;

/** SIS civil dates; Madrid normalization applies to the known synthetic fixture, not to the current clock. */
final class AttendanceSessionDate {
    private static final ZoneId MADRID = ZoneId.of("Europe/Madrid");
    private static final LocalDate DEMO_DAY = LocalDate.ofInstant(Instant.parse("2026-11-09T08:00:00Z"), MADRID);
    private static final Map<String,String> LEGACY_TIMES = Map.of(
        "session-1", "09:00–09:50", "session-2", "10:00–10:50", "session-3", "11:20–12:10");

    private AttendanceSessionDate() {}

    static LocalDate operatingDay() { return DEMO_DAY; }

    static Optional<LocalDate> from(Map<String,Object> session) {
        if (!"3A".equals(session.get("group")) || (session.containsKey("centerId") && !"demo-campus".equals(session.get("centerId"))))
            return Optional.empty();
        if (session.containsKey("date")) return parse(session.get("date"));
        // Pre-existing synthetic snapshots had no date; only the known fixture slots are recoverable.
        if (session.get("id") instanceof String id && LEGACY_TIMES.containsKey(id)
                && LEGACY_TIMES.get(id).equals(session.get("time"))) return Optional.of(DEMO_DAY);
        return Optional.empty();
    }

    static Optional<LocalDate> parse(Object raw) {
        if (!(raw instanceof String value) || !value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) return Optional.empty();
        try {
            LocalDate day = LocalDate.parse(value);
            return day.getYear() > 0 ? Optional.of(day) : Optional.empty();
        } catch (DateTimeParseException ignored) {
            return Optional.empty();
        }
    }
}
