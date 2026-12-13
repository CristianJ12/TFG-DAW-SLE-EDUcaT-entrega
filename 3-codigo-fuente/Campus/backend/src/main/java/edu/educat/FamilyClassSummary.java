package edu.educat;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/** Proyección C06 sin asistencia, observaciones ni borradores de aula. */
final class FamilyClassSummary {
    private FamilyClassSummary() {}

    static List<Map<String,String>> published(List<Map<String,Object>> sessions, Map<String,Object> workspace,
                                               String group, String student) {
        var result = new ArrayList<Map<String,String>>();
        for (var session : sessions) {
            if (!Boolean.TRUE.equals(session.get("closed")) || !WorkspaceData.inDemoGroup(session, group)) continue;
            var date = AttendanceSessionDate.from(session);
            if (date.isEmpty() || !AcademicClassSession.roster(session, workspace, group).containsKey(student)) continue;
            if (!(session.get("subject") instanceof String subject) || subject.isBlank()
                    || !(session.get("lesson") instanceof String lesson)
                    || !(session.get("homework") instanceof String homework)
                    || (lesson.isBlank() && homework.isBlank())) continue;
            result.add(Map.of("date", date.get().toString(), "subject", subject,
                    "covered", lesson, "homework", homework));
        }
        result.sort(Comparator.comparing(row -> row.get("date"), Comparator.reverseOrder()));
        return List.copyOf(result);
    }
}
