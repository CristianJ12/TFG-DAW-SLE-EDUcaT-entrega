package edu.educat;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Validación de listas y estados compartida por la jornada nominal y la demostración. */
final class AcademicClassSession {
    static final String START = "academic-class-start", CONFIRM = "academic-roll-call-confirm";
    static final String STATE = "classAttendanceState", PENDING = "PENDING", CONFIRMED = "CONFIRMED";
    private static final Map<String,String> STATUSES = Map.of(
        "P","Presente", "F","Ausente", "R","Tardanza", "S","Se ha ido");
    // Solo para la muestra firmada de ReviewState. TeacherSchedule consulta la matrícula fechada.
    private static final Set<String> FIXTURE_SESSIONS = Set.of("session-1", "session-2", "session-3");
    private static final List<?> FIXTURE_ROSTER = studentIds(WorkspaceData.fixtures(), "3A");

    private AcademicClassSession() {}

    static boolean handles(String action) {
        return START.equals(action) || CONFIRM.equals(action) || ClassDisruptionDraft.ACTION.equals(action)
            || StudentIncidentDraft.ACTION.equals(action) || ClassClosure.PROGRESS.equals(action)
            || ClassClosure.REOPEN.equals(action);
    }

    static boolean confirmedRoster(Map<String,Object> session, Map<String,Object> workspace, String group) {
        if (!CONFIRMED.equals(session.get(STATE))) return false;
        var roster = roster(session,workspace,group);
        return !roster.isEmpty() && roster.values().stream().allMatch(row ->
            Boolean.TRUE.equals(row.get("recorded")) && STATUSES.containsValue(row.get("status")));
    }

    static boolean fixtureDate(Map<String,Object> row) {
        return row.get("id") instanceof String id && FIXTURE_SESSIONS.contains(id)
            && AttendanceSessionDate.operatingDay().toString().equals(row.get("date"));
    }

    private static List<?> studentIds(Map<String,Object> workspace, String group) {
        return rows(workspace.get("students")).stream().filter(row -> WorkspaceData.inDemoGroup(row,group))
            .map(row -> row.get("id")).toList();
    }

    static Map<String,Map<String,Object>> roster(Map<String,Object> session, Map<String,Object> workspace, String group) {
        var students = studentIds(workspace,group);
        if (students.size()!=FIXTURE_ROSTER.size() || !students.containsAll(FIXTURE_ROSTER)) return Map.of();
        var rows = new LinkedHashMap<String,Map<String,Object>>();
        for (var row : rows(session.get("attendance"))) {
            if (!(row.get("studentId") instanceof String id) || !FIXTURE_ROSTER.contains(id)
                    || !(row.get("status") instanceof String) || !WorkspaceData.visiblePersonalRow(row,group)
                    || rows.putIfAbsent(id,row)!=null) return Map.of();
        }
        return rows.size()==FIXTURE_ROSTER.size() ? rows : Map.of();
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String,Object>> rows(Object raw) {
        if (!(raw instanceof List<?> list) || list.stream().anyMatch(row -> !(row instanceof Map<?,?>))) return List.of();
        return (List<Map<String,Object>>)list;
    }

    static Map<String,String> marks(Object raw, Set<String> roster) {
        if (!(raw instanceof Map<?,?> marks) || !marks.keySet().equals(roster)) return Map.of();
        var result = new LinkedHashMap<String,String>();
        for (String id : roster) {
            if (!(marks.get(id) instanceof String code) || !STATUSES.containsKey(code)) return Map.of();
            result.put(id,STATUSES.get(code));
        }
        return result;
    }

    static Map<String,Object> view(Map<String,Map<String,Object>> roster, boolean confirmed, boolean closed) {
        var entries = new ArrayList<Map<String,Object>>();
        for (var entry : roster.entrySet()) {
            var pupil = new LinkedHashMap<String,Object>();
            pupil.put("studentId", entry.getKey());
            pupil.put("status", confirmed ? STATUSES.entrySet().stream()
                .filter(mark -> mark.getValue().equals(entry.getValue().get("status")))
                .map(Map.Entry::getKey).findFirst().orElse(null) : null);
            entries.add(pupil);
        }
        return Map.of("readyToContinue",confirmed && !closed,"roster",entries);
    }
}
