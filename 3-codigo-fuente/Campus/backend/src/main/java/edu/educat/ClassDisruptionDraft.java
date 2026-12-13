package edu.educat;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;

/** Internal DOC-04 drafts for the synthetic demo only. */
final class ClassDisruptionDraft {
    static final String ACTION = "academic-class-disruption-draft";
    static final String STORE = "classDisruptionDrafts";
    static final String VIEW = "disruptionDrafts";
    // Example choices for the local demo, not the definitive catalogue.
    private static final Set<String> EXAMPLES = Set.of("equipment","drill","special-activity","external","other");

    private ClassDisruptionDraft() {}

    static void append(Map<String,Object> session, Map<String,Object> input, String actor) {
        if (!(input.get("category") instanceof String category) || !EXAMPLES.contains(category))
            throw new ApiException(HttpStatus.BAD_REQUEST,"Campo no válido: category","invalid_field");
        var entry = new LinkedHashMap<String,Object>();
        entry.put("author",actor);
        entry.put("category",category);
        if (input.containsKey("description")) {
            try {
                entry.put("description",CommandRules.text(input.get("description"),500,"description"));
            } catch (IllegalArgumentException ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST,ex.getMessage(),"invalid_field");
            }
        }
        var entries = new ArrayList<>();
        if (session.get(STORE) instanceof List<?> previous) entries.addAll(previous);
        entries.add(entry);
        session.put(STORE,entries);
    }

    static List<Map<String,Object>> own(Object stored, String actor) {
        if (!(stored instanceof List<?> entries)) return List.of();
        var result = new ArrayList<Map<String,Object>>();
        for (Object value : entries) {
            if (!(value instanceof Map<?,?> entry) || !actor.equals(entry.get("author"))
                    || !(entry.get("category") instanceof String category) || !EXAMPLES.contains(category)) continue;
            var view = new LinkedHashMap<String,Object>();
            view.put("category",category);
            if (entry.get("description") instanceof String description) view.put("description",description);
            result.add(view);
        }
        return result;
    }
}
