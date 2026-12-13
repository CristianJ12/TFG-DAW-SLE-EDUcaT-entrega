package edu.educat;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/** Read-only teaching projection, with fictional original books and no confidential support data. */
final class WorkspaceData {
    private WorkspaceData() {}

    static Map<String,Object> fixtures() {
        return Map.of("academicYear", "2026/2027", "students", List.of(
            student("s1", "Lucía Vega"), student("s2", "Daniel Ríos"), student("s3", "Nora Vidal")),
            "books", List.of(
                book("book-demo-math", "course-1", "Números en el barrio", "Matemáticas para explorar · edición ficticia 2026", List.of(
                    chapter("math-1", "Agrupar para multiplicar", "En el mercado de nuestro barrio hay cuatro cajas con seis manzanas cada una. Podemos contar de seis en seis: 6, 12, 18, 24. La multiplicación 4 × 6 expresa esos cuatro grupos iguales. Dibuja tres estantes con cinco libros cada uno y explica cómo has contado el total."),
                    chapter("math-2", "Repartos y comprobaciones", "Una clase prepara 24 tarjetas y las reparte entre cuatro mesas. Cada mesa recibe seis. Comprobamos el reparto con 4 × 6 = 24. Inventa otro reparto exacto con 30 piezas, dibuja los grupos y escribe la división. Describe qué significa cada número."),
                    chapter("math-3", "Elegir una estrategia", "Para calcular 23 × 4 podemos separar 20 × 4 y 3 × 4. Después sumamos 80 y 12. Compara esta estrategia con sumar 23 cuatro veces. Ambas representan la misma cantidad. Elige un cálculo, resuélvelo de dos maneras y cuenta cuál te ayuda más."))),
                book("book-demo-science", "course-2", "El patio es un ecosistema", "Cuaderno de ciencias · edición ficticia 2026", List.of(
                    chapter("science-1", "Observar sin alterar", "Observa una zona del patio desde una distancia tranquila. Anota luz, suelo, plantas y animales que puedas ver sin tocarlos. Una observación cuenta lo que vemos; una explicación propone por qué ocurre. Separa ambas en dos columnas y comparte una pregunta que te gustaría investigar."),
                    chapter("science-2", "Relaciones entre seres vivos", "Una planta aprovecha la luz para crecer. Un pequeño insecto puede alimentarse de sus hojas, y un ave del insecto. Estas relaciones forman parte de una red. Dibuja una red imaginaria con tres seres vivos y flechas que expliquen cómo se relacionan. No todos necesitan estar conectados directamente."),
                    chapter("science-3", "Cuidar un espacio común", "Imagina que una zona del patio se queda sin sombra. Compara cómo podría cambiar el suelo y dónde buscarían refugio algunos animales. Propón una mejora pequeña, describe qué observarías antes y después y explica cómo evitar molestar a los seres vivos.")))),
            "breaks", List.of(Map.of("id", "break-demo-3a", "day", 1, "time", "10:50–11:20", "subject", "Recreo · horario ficticio", "room", "Patio", "group", "3A", "kind", "break", "demo", true)),
            "limitations", List.of("Datos ficticios para revisión local. Los libros contienen texto original, no ediciones comerciales.", "El recreo ilustra el horario; no asigna guardias ni establece una política del centro.", "Los permisos y campos de apoyo educativo/ACNEAE siguen pendientes; no se muestran diagnósticos ni marcadores."));
    }

    private static Map<String,Object> student(String id, String name) { return Map.of("id", id, "name", name, "group", "3A", "stage", "Primaria", "level", 3, "academicYear", "2026/2027", "tutorName", "Clara Romero"); }
    private static Map<String,Object> chapter(String id, String title, String body) { return Map.of("id", id, "title", title, "body", body); }
    private static Map<String,Object> book(String id, String courseId, String title, String edition, List<Map<String,Object>> chapters) {
        return Map.of("id", id, "courseId", courseId, "title", title, "author", "Equipo de demostración EDUcaT", "edition", edition,
            "description", "Libro ficticio con capítulos originales para probar la consulta docente.", "chapters", chapters);
    }

    // Existing fixtures lack a center marker. Reject explicit foreign markers without activating another center.
    static boolean inDemoGroup(Map<String,Object> row, Object group) {
        return "3A".equals(group) && group.equals(row.get("group")) && inDemoCenter(row);
    }

    static boolean inDemoCenter(Map<String,Object> row) {
        return !row.containsKey("centerId") || "demo-campus".equals(row.get("centerId"));
    }

    static boolean visiblePersonalRow(Map<String,Object> row, Object group) {
        return "3A".equals(group) && inDemoCenter(row) && (!row.containsKey("group") || group.equals(row.get("group")));
    }

    static Map<String,Object> project(Map<String,Object> stored, Map<String,Object> academic, Map<String,Object> lms, String actor) {
        return project(stored, academic, lms, actor, ApiController.actor(actor));
    }

    static Map<String,Object> project(Map<String,Object> stored, Map<String,Object> academic,
                                      Map<String,Object> lms, String actor, Map<String,Object> person) {
        String role = (String) person.get("role");
        Map<String,Object> result = new LinkedHashMap<>();
        result.put("teacherId", actor); result.put("academicYear", stored.getOrDefault("academicYear", "2026/2027"));
        result.put("limitations", stored.getOrDefault("limitations", List.of()));
        for (String key : List.of("students", "teachers", "timetable", "books", "courses", "materials")) result.put(key, List.of());
        // Workspace means own teaching, even for a head/director; no implicit school-wide access.
        if (!Set.of("teacher", "tutor", "head", "director").contains(role)) return result;
        Object group = person.get("group");
        boolean classroomRole = Set.of("teacher", "tutor").contains(role);
        List<Map<String,Object>> courses = rows(lms.get("courses")).stream()
            .filter(c -> (!classroomRole || inDemoGroup(c, group)) && Objects.equals(c.get("teacherId"), actor)).toList();
        Set<Object> courseIds = new LinkedHashSet<>(), studentIds = new LinkedHashSet<>(), groups = new LinkedHashSet<>();
        for (Map<String,Object> c : courses) { courseIds.add(c.get("id")); groups.add(c.get("group")); if (c.get("students") instanceof List<?> ids) studentIds.addAll(ids); }
        List<Map<String,Object>> scopedSessions = rows(academic.get("sessions")).stream()
            .filter(s -> !classroomRole || inDemoGroup(s, group)).toList();
        List<Map<String,Object>> sessions = scopedSessions.stream().filter(s -> Objects.equals(s.get("teacherId"), actor)).toList();
        Map<Object,Set<Object>> sessionSubjects = new LinkedHashMap<>();
        for (Map<String,Object> session : sessions) {
            groups.add(session.get("group"));
            for (Map<String,Object> attendance : rows(session.get("attendance"))) {
                if (classroomRole && !visiblePersonalRow(attendance, group)) continue;
                Object studentId = attendance.get("studentId");
                studentIds.add(studentId);
                sessionSubjects.computeIfAbsent(studentId, key -> new LinkedHashSet<>()).add(session.get("subject"));
            }
        }
        List<Map<String,Object>> timetable = new ArrayList<>();
        for (Map<String,Object> row : rows(academic.get("timetable"))) {
            if (classroomRole && !inDemoGroup(row, group)) continue;
            List<Object> effectiveTeachers = scopedSessions.stream()
                .filter(s -> Objects.equals(s.get("time"), row.get("time")) && Objects.equals(s.get("subject"), row.get("subject")) && Objects.equals(s.get("group"), row.get("group")))
                .map(s -> s.get("teacherId")).distinct().toList();
            Object effectiveTeacher = effectiveTeachers.size() == 1 ? effectiveTeachers.get(0)
                : (!classroomRole && effectiveTeachers.isEmpty() ? row.get("teacherId") : null);
            if (!Objects.equals(effectiveTeacher, actor)) continue;
            Map<String,Object> slot = new LinkedHashMap<>(row); slot.put("teacherId", effectiveTeacher); slot.putIfAbsent("day", 1); slot.put("kind", "class"); timetable.add(slot);
        }
        for (Map<String,Object> row : rows(stored.get("breaks"))) if (groups.contains(row.get("group")) && inDemoCenter(row)) timetable.add(row);
        List<Map<String,Object>> students = new ArrayList<>();
        for (Map<String,Object> row : rows(stored.get("students"))) if (studentIds.contains(row.get("id")) && (!classroomRole || inDemoGroup(row, group)) && row.get("name") instanceof String) {
            Map<String,Object> pupil = new LinkedHashMap<>();
            for (String key : List.of("id", "name", "group", "stage", "level", "academicYear", "tutorName")) if (row.containsKey(key)) pupil.put(key, row.get(key));
            pupil.put("subjects", courses.stream().filter(c -> c.get("students") instanceof List<?> ids && ids.contains(row.get("id"))).map(c -> c.get("title")).toList());
            Set<Object> ownSubjects = new LinkedHashSet<>((List<?>)pupil.get("subjects"));
            ownSubjects.addAll(sessionSubjects.getOrDefault(row.get("id"), Set.of()));
            pupil.put("grades", rows(academic.get("grades")).stream().filter(g -> inDemoCenter(g)
                && (!g.containsKey("group") || Objects.equals(row.get("group"),g.get("group")))
                && Objects.equals(g.get("studentId"), row.get("id")) && ownSubjects.contains(g.get("subject"))).toList());
            students.add(pupil);
        }
        Set<String> colleagueIds = new LinkedHashSet<>();
        for (Map<String,Object> row : rows(academic.get("timetable"))) if (inDemoCenter(row) && groups.contains(row.get("group")) && row.get("teacherId") instanceof String id) colleagueIds.add(id);
        List<Map<String,Object>> teachers = new ArrayList<>();
        for (String id : colleagueIds) {
            Map<String,Object> known;
            try { known = ApiController.actor(id); } catch (RuntimeException ex) { continue; }
            if (!Set.of("teacher", "tutor").contains(known.get("role"))) continue;
            Map<String,Object> teacher = new LinkedHashMap<>();
            for (String key : List.of("id", "name", "role", "label", "group")) if (known.get(key) != null) teacher.put(key, known.get(key));
            teacher.put("subjects", rows(academic.get("timetable")).stream().filter(t -> inDemoCenter(t) && Objects.equals(t.get("teacherId"), id) && groups.contains(t.get("group"))).map(t -> t.get("subject")).distinct().toList()); teachers.add(teacher);
        }
        result.put("students", students); result.put("teachers", teachers); result.put("timetable", timetable);
        Set<Object> visiblePupils = new LinkedHashSet<>();
        for (var pupil : students) visiblePupils.add(pupil.get("id"));
        result.put("courses", courses.stream().map(course -> {
            Map<String,Object> own = new LinkedHashMap<>(course);
            List<?> enrolled = course.get("students") instanceof List<?> ids ? ids : List.of();
            own.put("students", enrolled.stream().filter(visiblePupils::contains).toList());
            return own;
        }).toList());
        result.put("materials", rows(lms.get("materials")).stream().filter(m -> inDemoCenter(m) && courseIds.contains(m.get("courseId"))).toList());
        result.put("books", rows(stored.get("books")).stream().filter(b -> inDemoCenter(b) && courseIds.contains(b.get("courseId"))).toList());
        return result;
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String,Object>> rows(Object value) { return value instanceof List<?> list ? list.stream().filter(Map.class::isInstance).map(v -> (Map<String,Object>)v).toList() : List.of(); }
}
