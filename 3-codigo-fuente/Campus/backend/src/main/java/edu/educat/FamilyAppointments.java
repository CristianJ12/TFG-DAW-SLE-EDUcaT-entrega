package edu.educat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;

/** Synthetic appointment ledger. Writes run under the caller's family aggregate lock. */
final class FamilyAppointments {
    private static final String DEFAULT_FAMILY = "u-family";
    private static final String SECOND_FAMILY = "u-family-appointments-2";
    private static final String TUTOR = "u-tutor";
    private record DemoFamily(String name, String studentId) {}
    private static final Map<String,DemoFamily> FAMILIES = Map.of(
        DEFAULT_FAMILY, new DemoFamily("Elena Vega", "s1"),
        SECOND_FAMILY, new DemoFamily("Familia sintética 2", "s-appointments-demo-2"));
    private static final String LEDGER = "syntheticAppointments";
    private static final String PENDING = "Pendiente de confirmación";
    private static final String PROPOSED = "Propuesta de cambio";
    private static final String EXPIRED = "Propuesta caducada";
    private static final String CONFIRMED = "Confirmada";
    private static final int RESPONSE_HOURS = 48;
    private static final Set<String> ACTIONS = Set.of("family-appointment", "family-tutor-confirm",
        "family-tutor-propose", "family-accept-time");
    // Fixed fixture, not user-provided availability or a live timetable.
    private static final List<Map<String,Object>> SLOTS = List.of(
        slot("slot-1", "2026-11-10", "16:00"), slot("slot-2", "2026-11-11", "16:30"),
        slot("slot-3", "2026-11-12", "17:00"));

    private FamilyAppointments() {}

    static boolean handles(String action) { return ACTIONS.contains(action); }

    static boolean allowed(String actor, boolean demoSession) {
        return demoSession && actor != null && (FAMILIES.containsKey(actor) || TUTOR.equals(actor));
    }

    static Map<String,Object> view(Map<String,Object> family, String actor, boolean demoSession, Clock clock) {
        if (!allowed(actor, demoSession)) return Map.of();
        Instant now = clock.instant();
        var rows = rows(family);
        return Map.of("appointments", rows.stream().filter(row -> visibleTo(row, actor)).map(row -> {
            Map<String,Object> copy = new LinkedHashMap<>(row);
            copy.put("status", status(row, now));
            return copy;
        }).toList(), "slots", available(rows, now), "responseHours", RESPONSE_HOURS);
    }

    static void execute(Map<String,Object> family, String action, Map<String,Object> input,
                        String actor, boolean demoSession, Clock clock) {
        if (!allowed(actor, demoSession)) throw new ApiException(HttpStatus.FORBIDDEN, "Tutoría no disponible", "forbidden");
        Instant now = clock.instant();
        var rows = new ArrayList<>(rows(family));
        if ("family-appointment".equals(action)) {
            String familyId = requestedFamily(input, actor);
            DemoFamily target = FAMILIES.get(familyId);
            String title = CommandRules.text(input.get("title"), 80, "title");
            String description = CommandRules.text(input.get("description"), 500, "description");
            var slot = reserve(rows, input.get("slotId"), now);
            Map<String,Object> row = new LinkedHashMap<>();
            row.put("id", "appointment-" + UUID.randomUUID());
            row.put("familyId", familyId);
            row.put("familyName", target.name());
            row.put("studentId", target.studentId());
            row.put("group", "3A");
            row.put("title", title);
            row.put("description", description);
            row.put("requestedBy", actor);
            row.put("requestedAt", now.toEpochMilli());
            row.put("status", PENDING);
            place(row, slot);
            rows.add(row);
        } else {
            var original = rows.stream().filter(row -> visibleTo(row, actor) && row.get("id").equals(input.get("id"))).findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Tutoría no encontrada", "not_found"));
            var row = new LinkedHashMap<>(original);
            switch (action) {
                case "family-tutor-confirm", "family-tutor-propose" -> {
                    if (actor.equals(row.get("requestedBy")) || !PENDING.equals(status(row, now))) throw invalidTransition();
                    if ("family-tutor-confirm".equals(action)) row.put("status", CONFIRMED);
                    else {
                        place(row, reserve(rows, input.get("slotId"), now));
                        row.put("status", PROPOSED);
                        row.put("proposedAt", now.toEpochMilli());
                        row.put("responseHours", RESPONSE_HOURS);
                        row.put("deadline", now.plus(Duration.ofHours(RESPONSE_HOURS)).toString());
                    }
                }
                case "family-accept-time" -> {
                    if (!actor.equals(row.get("requestedBy"))) throw invalidTransition();
                    String current = status(row, now);
                    if (EXPIRED.equals(current)) throw new ApiException(HttpStatus.CONFLICT, "La propuesta ha caducado", "expired");
                    if (!PROPOSED.equals(current)) throw invalidTransition();
                    row.put("status", CONFIRMED);
                }
                default -> throw new ApiException(HttpStatus.NOT_FOUND, "Acción desconocida", "unknown_action");
            }
            rows.set(rows.indexOf(original), row);
        }
        family.put(LEDGER, rows);
    }

    private static boolean visibleTo(Map<String,Object> row, String actor) {
        return row.get("familyId") instanceof String familyId && FAMILIES.containsKey(familyId)
            && (TUTOR.equals(actor) || familyId.equals(actor));
    }

    private static String requestedFamily(Map<String,Object> input, String actor) {
        if (!input.containsKey("familyId")) return TUTOR.equals(actor) ? DEFAULT_FAMILY : actor;
        if (TUTOR.equals(actor) && input.get("familyId") instanceof String familyId && FAMILIES.containsKey(familyId))
            return familyId;
        throw new ApiException(HttpStatus.FORBIDDEN, "Tutoría no disponible", "forbidden");
    }

    private static ApiException invalidTransition() {
        return new ApiException(HttpStatus.CONFLICT, "La tutoría no admite esta acción", "invalid_transition");
    }

    private static Map<String,Object> reserve(List<Map<String,Object>> rows, Object id, Instant now) {
        return available(rows, now).stream().filter(slot -> slot.get("id").equals(id)).findFirst()
            .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "Hueco no disponible", "slot_taken"));
    }

    private static List<Map<String,Object>> available(List<Map<String,Object>> rows, Instant now) {
        return SLOTS.stream().filter(slot -> rows.stream().noneMatch(row ->
            slot.get("id").equals(row.get("slotId")) && !EXPIRED.equals(status(row, now)))).toList();
    }

    private static String status(Map<String,Object> row, Instant now) {
        String status = (String) row.get("status");
        return PROPOSED.equals(status) && !now.isBefore(Instant.parse((String) row.get("deadline"))) ? EXPIRED : status;
    }

    private static void place(Map<String,Object> row, Map<String,Object> slot) {
        row.put("slotId", slot.get("id"));
        row.put("date", slot.get("date"));
        row.put("time", slot.get("time"));
    }

    private static Map<String,Object> slot(String id, String date, String time) {
        return Map.of("id", id, "date", date, "time", time);
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String,Object>> rows(Map<String,Object> family) {
        return (List<Map<String,Object>>) family.getOrDefault(LEDGER, List.of());
    }
}
