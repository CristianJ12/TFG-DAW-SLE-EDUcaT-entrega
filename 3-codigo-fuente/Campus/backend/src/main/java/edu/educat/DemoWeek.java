package edu.educat;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.Authentication;

/** Horario ficticio de lectura, separado de las sesiones académicas. */
record DemoWeek(Week teacher, Week student) {
    record Week(String monday, List<Slot> slots) {
        Week { slots = List.copyOf(slots); }
    }

    record Slot(String date, String start, String end, String kind, String title, String group) { }

    static DemoWeek load() {
        try (var source = DemoWeek.class.getResourceAsStream("/demo/horario-3a.json")) {
            if (source == null) throw new IllegalStateException("Falta el horario de demostración.");
            return new ObjectMapper().readValue(source, DemoWeek.class);
        } catch (IOException error) {
            throw new IllegalStateException("No se pudo leer el horario de demostración.", error);
        }
    }

    Week forAccount(Authentication authentication, Map<String, Object> account) {
        if (!authentication.isAuthenticated() || !DemoAccounts.SESSION_MARKER.equals(authentication.getDetails())
                || !"3A".equals(account.get("group"))) return null;
        return switch (authentication.getName()) {
            case "u-teacher" -> "teacher".equals(account.get("role")) && hasRole(authentication, "ROLE_TEACHER")
                ? teacher : null;
            case "u-student-normal" -> "student".equals(account.get("role")) && "s2".equals(account.get("studentId"))
                && hasRole(authentication, "ROLE_STUDENT") ? student : null;
            default -> null;
        };
    }

    private static boolean hasRole(Authentication authentication, String authority) {
        return authentication.getAuthorities().stream().anyMatch(role -> authority.equals(role.getAuthority()));
    }
}
