package edu.educat;

import java.util.Set;

public final class CommandRules {
    private static final Set<String> ATTENDANCE = Set.of("Presente", "Ausente", "Tardanza", "Justificada", "Se ha ido");
    private CommandRules() {}
    public static boolean validAttendance(String status) { return ATTENDANCE.contains(status); }
    public static boolean validMark(double mark) { return Double.isFinite(mark) && mark >= 0 && mark <= 10; }
    public static String text(Object value, int max, String field) {
        if (!(value instanceof String text) || text.isBlank() || text.length() > max)
            throw new IllegalArgumentException("Campo no válido: " + field);
        return text.trim();
    }
}
