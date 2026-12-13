package edu.educat;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;

/** Una ocurrencia autorizada, su matrícula vigente y el parte vinculado a la misma clase. */
record ScheduledClass(UUID id, String center, String group, String subject, LocalDate day,
                      LocalTime start, LocalTime end, String room, boolean substitution,
                      boolean conflict, Map<String,String> students, Map<String,Object> record) {
    private static final String MARKS = "marks";

    boolean matches(Map<String,Object> scope) {
        return id.toString().equals(scope.get("sessionId")) && center.equals(scope.get("centerId"))
            && group.equals(scope.get("group")) && day.toString().equals(scope.get("date"));
    }

    private boolean closed() { return Boolean.TRUE.equals(record.get("closed")); }

    private boolean confirmed() {
        return AcademicClassSession.CONFIRMED.equals(record.get(AcademicClassSession.STATE));
    }

    private Map<String,String> marks() {
        return AcademicClassSession.marks(record.get(MARKS), students.keySet());
    }

    private boolean usable() {
        return !conflict && !students.isEmpty() && (!confirmed() || !marks().isEmpty());
    }

    private static ApiException conflict(String message, String code) {
        return new ApiException(HttpStatus.CONFLICT, message, code);
    }

    void apply(String action, Map<String,Object> input, String actor, UUID commandId) {
        if (closed() && !ClassClosure.REOPEN.equals(action)) throw conflict("La sesión está cerrada", "session_closed");
        if (conflict) throw conflict("Hay sesiones solapadas. Revisa el horario.", "timetable_conflict");
        if (!usable()) throw conflict("Revisa la matrícula de esta clase.", "roster_unavailable");
        boolean begin = AcademicClassSession.START.equals(action);
        if (begin || AcademicClassSession.CONFIRM.equals(action)) {
            record.putIfAbsent("closed", false);
            ReviewState.checkClassPhase(record, begin);
            if (begin) {
                record.put(AcademicClassSession.STATE, AcademicClassSession.PENDING);
            } else {
                if (AcademicClassSession.marks(input.get(MARKS), students.keySet()).isEmpty())
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Marca toda la lista con P, F, R o S", "invalid_roll_call");
                record.put(MARKS, input.get(MARKS));
                record.put(AcademicClassSession.STATE, AcademicClassSession.CONFIRMED);
            }
            return;
        }
        if (!confirmed()) throw conflict("Confirma la asistencia antes de continuar.", "roll_call_pending");
        switch (action) {
            case ClassDisruptionDraft.ACTION -> ClassDisruptionDraft.append(record, input, actor);
            case StudentIncidentDraft.ACTION -> StudentIncidentDraft.append(record, input, actor, commandId, students.keySet());
            case ClassClosure.PROGRESS -> ClassClosure.save(record, input, actor, false);
            case ClassClosure.REOPEN -> ClassClosure.reopen(record, actor);
            case "academic-close" -> ClassClosure.apply(record, input, true, actor);
            default -> throw TeacherSchedule.denied();
        }
    }

    Map<String,Object> view(String actor, LocalDate today) {
        var row = new LinkedHashMap<String,Object>();
        row.put("id", id.toString());
        row.put("date", day.toString());
        row.put("time", start + "–" + end);
        row.put("centerId", center);
        row.put("group", group);
        row.put("teacherId", actor);
        row.put("subject", subject);
        row.put("room", room);
        row.put("substitution", substitution);
        row.put("closed", closed());
        row.put("attendance", List.of());
        if (closed()) {
            row.put("lesson", record.get("lesson"));
            row.put("homework", record.get("homework"));
            if (record.containsKey("incident")) row.put("incident", record.get("incident"));
        }
        if (!day.equals(today)) return row;
        if (!usable()) {
            row.put("unavailableReason", conflict ? "Horario solapado" : "Revisar la matrícula del grupo");
            return row;
        }
        if (!record.containsKey(AcademicClassSession.STATE)) {
            if (!closed()) row.put("startClassAvailable", true);
            return row;
        }
        var roster = new LinkedHashMap<String,Map<String,Object>>();
        var saved = marks();
        for (String id : students.keySet()) {
            var entry = new LinkedHashMap<String,Object>();
            entry.put("studentId", id);
            entry.put("status", saved.get(id));
            entry.put("recorded", confirmed());
            roster.put(id, entry);
        }
        row.put("attendance", new ArrayList<>(roster.values()));
        row.put("rollCall", AcademicClassSession.view(roster, confirmed(), closed()));
        if (confirmed()) {
            var disruptions = ClassDisruptionDraft.own(record.get(ClassDisruptionDraft.STORE), actor);
            var incidents = StudentIncidentDraft.own(record.get(StudentIncidentDraft.STORE), actor, students.keySet());
            ClassClosure.project(row, record.get(ClassClosure.STORE), actor, closed(), disruptions, incidents);
            if (!closed()) {
                row.put(ClassDisruptionDraft.VIEW, disruptions);
                row.put(StudentIncidentDraft.VIEW, incidents);
            }
        }
        return row;
    }
}
