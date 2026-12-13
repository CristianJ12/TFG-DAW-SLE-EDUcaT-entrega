package edu.educat;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;

/** Private INC-01 records, separate from general disruptions and class summaries. */
final class StudentIncidentDraft {
    static final String ACTION = "academic-student-incident-draft";
    static final String STORE = "studentIncidentDrafts";
    static final String VIEW = "incidentDrafts";
    private static final Map<String,Set<String>> TYPES = Map.of(
        "behavior", Set.of("ignores-instructions","interrupts","disrespect","threats"),
        "relationships", Set.of("argument","insults","exclusion","fight","bullying"),
        "health", Set.of("unwell","minor-injury","injury","emergency"),
        "material", Set.of("missing-material","loses-material","damage"),
        "work", Set.of("missed-work","missed-homework","refuses-work"),
        "other", Set.of());

    private StudentIncidentDraft() {}

    private static ApiException invalid(String field) {
        return new ApiException(HttpStatus.BAD_REQUEST,"Campo no válido: " + field,"invalid_field");
    }

    private static Map<String,Object> fields(Map<?,?> input, Set<String> roster) {
        if (!(input.get("category") instanceof String category) || !TYPES.containsKey(category))
            throw invalid("category");
        if (!(input.get("type") instanceof String type) || !("other".equals(type) || TYPES.get(category).contains(type)))
            throw invalid("type");
        if (!(input.get("severity") instanceof String severity) || !Set.of("1","2","3").contains(severity))
            throw invalid("severity");
        if (!(input.get("studentIds") instanceof List<?> ids) || ids.isEmpty() || ids.size() > roster.size()
                || ids.stream().anyMatch(id -> !(id instanceof String) || !roster.contains(id))
                || new HashSet<>(ids).size() != ids.size()) throw invalid("studentIds");
        var entry = new LinkedHashMap<String,Object>();
        entry.put("category",category);
        entry.put("type",type);
        entry.put("severity",severity);
        entry.put("studentIds",List.copyOf(ids));
        if ("other".equals(type) || input.containsKey("description"))
            entry.put("description", privateText(input, "description"));
        if (input.containsKey("measures"))
            entry.put("measures", privateText(input, "measures"));
        return entry;
    }

    private static String privateText(Map<?,?> input, String field) {
        try {
            return CommandRules.text(input.get(field), 500, field);
        } catch (IllegalArgumentException ex) {
            throw invalid(field);
        }
    }

    static void append(Map<String,Object> session, Map<String,Object> input, String actor, UUID key, Set<String> roster) {
        var entry = fields(input,roster);
        entry.put("author",actor);
        entry.put("id",key.toString());
        var entries = new ArrayList<>();
        if (session.get(STORE) instanceof List<?> previous) entries.addAll(previous);
        entries.add(entry);
        session.put(STORE,entries);
    }

    static List<Map<String,Object>> own(Object stored, String actor, Set<String> roster) {
        if (!(stored instanceof List<?> entries)) return List.of();
        var result = new ArrayList<Map<String,Object>>();
        for (Object value : entries) {
            if (!(value instanceof Map<?,?> entry) || !actor.equals(entry.get("author"))
                    || !(entry.get("id") instanceof String id)) continue;
            try {
                var view = fields(entry,roster);
                view.put("id",id);
                result.add(view);
            } catch (ApiException invalidRecord) {
                // A stale or malformed record must never widen the current roster.
            }
        }
        return result;
    }
}
