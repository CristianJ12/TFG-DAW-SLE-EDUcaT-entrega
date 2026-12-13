package edu.educat;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

/** Clasifica solo las guardias disponibles durante toda la clase. */
final class CoveragePlanner {
    static final List<String> DEFAULT = List.of("GREEN","BLACK","PT");
    static final Map<String,String> TITLES = Map.of(
        "GREEN","Guardia verde","BLACK","Guardia negra","PT","Apoyo PT");

    record Duty(String account, long person, String name, String kind, int day, int week, LocalDateTime last) {}
    record Slot(String id, LocalDate date, LocalTime start, LocalTime end, String subject, String group,
                String room, List<String> order, boolean consult) {
        String time() { return start + "–" + end; }
    }

    record Plan(Slot slot, String status, List<Duty> candidates, String version) {
        String token(Duty duty) { return digest(version + "/" + duty.account()); }

        Duty selected(String proposal) {
            return candidates.stream().filter(d -> token(d).equals(proposal)).findFirst().orElseThrow(() ->
                new ApiException(org.springframework.http.HttpStatus.CONFLICT,
                    "La disponibilidad ha cambiado. Actualiza la propuesta.", "stale_proposal"));
        }

        Map<String,Object> view() {
            var options = candidates.stream().map(d -> Map.of("name",d.name(), "priority",TITLES.get(d.kind()),
                "dayMinutes",d.day(), "weekMinutes",d.week(), "proposalId",token(d))).toList();
            return Map.of("id",slot.id(), "subject",slot.subject(), "group",slot.group(), "room",slot.room(),
                "date",slot.date().toString(), "time",slot.time(), "status",status, "candidates",options);
        }
    }

    static Plan rank(String scope, Slot slot, List<Duty> available, boolean pending, boolean assigned) {
        var order = slot.order();
        var sorted = new ArrayList<Duty>();
        if (!pending && !assigned) {
            var seen = new java.util.HashSet<Long>();
            available.stream().filter(d -> order.contains(d.kind()) && TITLES.containsKey(d.kind()))
                .sorted(Comparator.comparingInt((Duty d) -> order.indexOf(d.kind()))
                    .thenComparingInt(Duty::day).thenComparingInt(Duty::week)
                    .thenComparing(Duty::last, Comparator.nullsFirst(Comparator.naturalOrder()))
                    .thenComparing(d -> d.name().toLowerCase(Locale.ROOT)).thenComparingLong(Duty::person))
                .filter(d -> seen.add(d.person())).forEach(sorted::add);
        }
        boolean consult = slot.consult() && sorted.size()>1
                && Objects.equals(sorted.getFirst().kind(), sorted.get(1).kind());
        String status = assigned ? "ASSIGNED" : pending ? "PENDING" : sorted.isEmpty() ? "UNCOVERED"
                : consult ? "CONSULT" : "AVAILABLE";
        return new Plan(slot, status, List.copyOf(sorted), digest(scope + "/" + slot + "/" + sorted));
    }

    static String digest(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private CoveragePlanner() {}
}
