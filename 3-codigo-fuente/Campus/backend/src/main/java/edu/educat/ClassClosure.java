package edu.educat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;

final class ClassClosure {
    static final String PROGRESS = "academic-progress", REOPEN = "academic-reopen";
    static final String STORE = "privateLessonProgress";
    private static final Set<String> MARKS = Set.of("H", "M", "N", "");

    private ClassClosure() {}

    private static ApiException invalid(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, message, "invalid_progress");
    }

    private static String optionalText(Map<String,Object> input, Map<?,?> previous, String key, int limit) {
        Object fallback = previous.containsKey(key) ? previous.get(key) : "";
        if (!(input.getOrDefault(key, fallback) instanceof String text) || text.length() > limit)
            throw invalid("Revisa el campo " + key + ". El máximo es de " + limit + " caracteres.");
        return text.strip();
    }

    private static String summary(List<String> parts, String empty) {
        if (parts.isEmpty()) return empty;
        int last = parts.size() - 1;
        String phrase = last == 0 ? parts.getFirst() : String.join(", ", parts.subList(0, last)) + " y " + parts.getLast();
        return Character.toUpperCase(phrase.charAt(0)) + phrase.substring(1) + ".";
    }

    // Los títulos pertenecen a la sesión. No se crea ni se modifica una programación didáctica.
    static void save(Map<String,Object> session, Map<String,Object> input, String actor, boolean closing) {
        if (!(input.get("progress") instanceof List<?> rows) || rows.size() > 20 || (closing && rows.isEmpty()))
            throw invalid("Indica hasta 20 contenidos y marca todos antes de cerrar.");
        var progress = new ArrayList<Map<String,String>>();
        var worked = new ArrayList<String>();
        var pending = new ArrayList<String>();
        var titles = new HashSet<String>();
        for (Object value : rows) {
            if (!(value instanceof Map<?,?> row) || !row.keySet().equals(Set.of("title", "status"))
                    || !(row.get("title") instanceof String raw) || raw.isBlank() || raw.length() > 120
                    || !titles.add(raw.strip()) || !(row.get("status") instanceof String mark) || !MARKS.contains(mark))
                throw invalid("Revisa el título y el estado de cada contenido.");
            String title = raw.strip();
            progress.add(Map.of("title", title, "status", mark));
            switch (mark) {
                case "H" -> worked.add(title);
                case "M" -> pending.add(title + " (a medias)");
                case "N" -> pending.add(title + " (no dado)");
                default -> {
                    if (closing) throw invalid("Marca todos los contenidos antes de cerrar.");
                }
            }
        }
        Map<?,?> previous = session.get(STORE) instanceof Map<?,?> stored ? stored : Map.of();
        if (!previous.isEmpty() && !actor.equals(previous.get("author")))
            throw new ApiException(HttpStatus.FORBIDDEN, "No puedes modificar este parte.", "forbidden");
        if (closing && previous.get("progress") instanceof List<?> saved) {
            for (var entry : saved) {
                if (entry instanceof Map<?,?> row && !titles.contains(row.get("title")))
                    throw new ApiException(HttpStatus.CONFLICT, "Revisa los contenidos guardados antes de cerrar.", "progress_changed");
            }
        }
        String homework = optionalText(input, previous, "homework", 240);
        String note = optionalText(input, previous, "note", 300);
        String lesson = summary(worked, "Nada marcado como hecho.");
        session.put(STORE, Map.of("author", actor, "progress", progress, "note", note, "homework", homework,
                "pendingLesson", summary(pending, "Nada pendiente."), "closedAt", closing ? Instant.now().toString() : ""));
        if (closing) {
            session.put("lesson", lesson);
            session.put("homework", homework);
            session.put("closed", true);
        }
    }

    static void reopen(Map<String,Object> session, String actor) {
        if (!Boolean.TRUE.equals(session.get("closed")) || !(session.get(STORE) instanceof Map<?,?> saved)
                || !actor.equals(saved.get("author")) || !AcademicClassSession.CONFIRMED.equals(session.get(AcademicClassSession.STATE)))
            throw new ApiException(HttpStatus.CONFLICT, "La clase no se puede reabrir.", "reopen_unavailable");
        session.put("closed", false);
        session.remove("lesson");
        session.remove("homework");
    }

    // Solo para la proyección del docente asignado y con matrícula verificada.
    static void project(Map<String,Object> view, Object stored, String actor, boolean closed,
                        List<?> disruptions, List<?> incidents) {
        if (!(stored instanceof Map<?,?> saved) || !actor.equals(saved.get("author"))) return;
        for (String key : List.of("progress", "note", "pendingLesson", "homework")) view.put(key, saved.get(key));
        view.put("canReopen", closed);
        if (closed) {
            view.put("closedAt", saved.get("closedAt"));
            view.put("incidentCount", incidents.size());
            view.put("disruptionCount", disruptions.size());
        }
    }

    static void apply(Map<String,Object> session, Map<String,Object> input, boolean scoped, String actor) {
        Object phase = session.get(AcademicClassSession.STATE);
        if (AcademicClassSession.PENDING.equals(phase)
                || (scoped && !AcademicClassSession.CONFIRMED.equals(phase))) {
            throw new ApiException(HttpStatus.CONFLICT, "Completa la asistencia antes de continuar", "roll_call_pending");
        }
        if (input.containsKey("progress") || input.containsKey("note") || session.containsKey(STORE)) {
            if (!scoped || input.containsKey("covered") || input.containsKey("incident") || input.containsKey("id"))
                throw invalid("Usa los contenidos y la sesión de la lista confirmada.");
            save(session, input, actor, true);
            return;
        }
        String lesson = CommandRules.text(input.get("covered"), 240, "covered");
        String homework = CommandRules.text(input.get("homework"), 240, "homework");
        Object incident = input.getOrDefault("incident", "");
        if (!(incident instanceof String text) || text.length() > 500) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "La incidencia no puede superar 500 caracteres", "invalid_incident");
        }
        session.put("lesson", lesson);
        session.put("homework", homework);
        if (input.containsKey("incident")) session.put("incident", incident);
        session.put("closed", true);
    }
}
