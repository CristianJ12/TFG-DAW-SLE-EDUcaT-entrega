package edu.educat;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;

/** Scope and civil time rules for the synthetic SIS coverage offer. */
final class CoverageOffer {
    static final String ACTION = "academic-coverage-offer";
    static final String RESPOND = "academic-coverage-respond";
    static final Set<String> DECISIONS = Set.of("ACCEPTED", "REJECTED");
    static final String STORE = "coverageOffers";

    private CoverageOffer() {}

    record Grant(String head, String center, String group, String recipient, Set<String> sessions) {
        boolean includes(Map<String,Object> session) {
            // Old snapshots omit center on these exact SIS fixture sessions.
            return sessions.contains(session.get("id")) && group.equals(session.get("group"))
                && center.equals(session.getOrDefault("centerId", center));
        }
    }

    record Window(LocalDate date, LocalTime start, LocalTime end) {
        boolean overlaps(Window other) {
            return date.equals(other.date) && start.isBefore(other.end) && other.start.isBefore(end);
        }
    }

    static Window window(Map<String,Object> row) {
        LocalDate date = AttendanceSessionDate.parse(row.get("date"))
            .or(() -> AttendanceSessionDate.from(row)).orElseThrow(CoverageOffer::unavailable);
        if (!(row.get("time") instanceof String time) || !time.matches("[0-9]{2}:[0-9]{2}–[0-9]{2}:[0-9]{2}"))
            throw unavailable();
        try {
            LocalTime start = LocalTime.parse(time.substring(0,5));
            LocalTime end = LocalTime.parse(time.substring(6));
            if (!start.isBefore(end)) throw unavailable();
            return new Window(date,start,end);
        } catch (DateTimeParseException ex) {
            throw unavailable();
        }
    }

    private static ApiException unavailable() {
        return new ApiException(HttpStatus.CONFLICT,"Franja de cobertura SIS no disponible","coverage_slot_unavailable");
    }
}
