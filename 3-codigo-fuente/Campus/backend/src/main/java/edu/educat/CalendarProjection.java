package edu.educat;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

/** Read-only synthetic projections, separate from operational dates and timetables. */
final class CalendarProjection {
    private static final String CENTER = "demo-campus";
    private static final String GROUP = "3A";
    private static final String SESSION = "session-1";
    private static final ZoneId ZONE = ZoneId.of("Europe/Madrid");
    private static final OffsetDateTime START = OffsetDateTime.parse("2026-12-08T10:00:02.123456789+01:00");

    private CalendarProjection() {}

    record Lesson(String day, String start, String end, String subject) {}
    record TimetablePreview(String group, List<Lesson> lessons) {}

    static TimetablePreview loadTimetablePreview() {
        try (var source = CalendarProjection.class.getResourceAsStream("/demo/goal-timetable-3a.json")) {
            if (source == null) throw new IllegalStateException("Missing synthetic 3A timetable preview");
            List<Lesson> lessons = new ObjectMapper().readValue(source, new TypeReference<>() {});
            return new TimetablePreview(GROUP, List.copyOf(lessons));
        } catch (IOException ex) {
            throw new IllegalStateException("Invalid synthetic 3A timetable preview", ex);
        }
    }

    static List<Map<String, String>> forTeachingSnapshot(String actor, Map<String, Object> snapshot) {
        return hasTeachingAssignment(actor, snapshot)
            ? List.of(Map.of("sessionId", SESSION, "centerId", CENTER, "group", GROUP,
                "title", "Sesión sintética de calendario", "startsAt", START.toString(), "zone", ZONE.getId()))
            : List.of();
    }

    static boolean hasTeachingAssignment(String actor, Map<String, Object> snapshot) {
        // ReviewState already projected the effective SIS teaching assignment in this same snapshot.
        if (!(snapshot.get("academic") instanceof Map<?, ?> academic)
            || !(academic.get("sessions") instanceof List<?> sessions)) return false;
        for (Object value : sessions) {
            if (value instanceof Map<?, ?> row && SESSION.equals(row.get("id"))
                && actor.equals(row.get("teacherId")) && GROUP.equals(row.get("group"))
                // The SIS fixture has an implicit demo center; an explicit marker must match.
                && (!row.containsKey("centerId") || CENTER.equals(row.get("centerId")))) {
                return true;
            }
        }
        return false;
    }
}
