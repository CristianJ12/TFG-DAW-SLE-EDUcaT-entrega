package edu.educat;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;

/** Un único cálculo de permisos para listar, abrir, enviar y confirmar lecturas. */
final class MessageDirectory {
    record Channel(String id, String name, boolean publisher, Set<String> audience) {}
    record Access(Set<String> peers, Map<String,Channel> channels) {}
    private record Scope(String center, String stage, String group) {}
    private record Member(String id, String name, String role, Scope scope) {
        boolean sameStage(Member other) {
            return scope.stage != null && scope.center.equals(other.scope.center)
                    && scope.stage.equals(other.scope.stage);
        }

        boolean linked(Member other) {
            if (scope == null || other.scope == null || !scope.center.equals(other.scope.center)) return false;
            return switch (role) {
                case "family", "teacher" -> other.role.equals("tutor") && sameStage(other)
                        && scope.group != null && scope.group.equals(other.scope.group);
                case "tutor" -> other.role.equals("head") && sameStage(other);
                case "director" -> Set.of("teacher","tutor","head").contains(other.role);
                default -> false;
            };
        }
    }

    private MessageDirectory() {}

    static Access resolve(JdbcTemplate db, CampusMessages.Actor actor) {
        List<Member> people = db.query("""
            SELECT a.id, a.name, a.role, a.group_id, a.student_id,
                   s.center_id, s.stage_code, s.group_id AS assigned_group,
                   ? AND NOT EXISTS (SELECT 1 FROM academic_teacher_account t WHERE t.account_id=a.id)
                   AND EXISTS (SELECT 1 FROM staff_audit change
                           WHERE change.account_id=a.id AND change.action='create'
                             AND change.actor_id='u-director') AS local_hire
            FROM accounts a
            JOIN users u ON u.username=a.id
            LEFT JOIN campus_message_scope s ON s.account_id=a.id AND s.role=a.role
                  AND (a.id LIKE 'staff-%' OR a.id='u-director')
            WHERE (? AND (a.id,a.role) IN (('u-family','family'),('u-tutor','tutor'),('u-head','head'),
                                    ('u-teacher','teacher'),('u-director','director'))
              OR (a.id LIKE 'staff-%' AND (a.role IN ('teacher','tutor','head')
                    OR (a.role='director' AND s.center_id IS NOT NULL)) AND u.enabled AND EXISTS
                  (SELECT 1 FROM authorities au WHERE au.username=a.id AND au.authority='ROLE_' || upper(a.role))))
              AND NOT EXISTS (SELECT 1 FROM staff_departures d WHERE d.account_id=a.id)
            """, (rs, i) -> {
                String id = rs.getString("id");
                String center = rs.getString("center_id");
                Scope scope = center == null
                        ? demoScope(id, rs.getString("role"), rs.getString("group_id"),
                                rs.getString("student_id"), rs.getBoolean("local_hire"))
                        : new Scope(center, rs.getString("stage_code"), rs.getString("assigned_group"));
                return new Member(id, rs.getString("name"), rs.getString("role"), scope);
            }, actor.demoEnabled(), actor.demoEnabled());
        // Un vínculo nominal de Dirección no sustituye al centro de la demostración.
        var local = people.stream().filter(p -> p.id.equals("u-director")).findFirst().orElse(null);
        if (local != null && !local.scope.equals(localCenter()))
            people.add(new Member(local.id, local.name, local.role, localCenter()));
        var mine = people.stream().filter(p -> p.id.equals(actor.id()) && p.role.equals(actor.role())).toList();
        if (mine.isEmpty()) throw CampusMessages.forbidden();
        // PI-B5-24 y 26. Solo una conversación privada iniciada por Jefatura
        // habilita la respuesta. Los comunicados nunca tienen recipient_id.
        Set<String> openedBy = actor.role().equals("teacher")
                ? new HashSet<>(db.queryForList(
                        "SELECT DISTINCT sender_id FROM campus_message WHERE recipient_id=?",
                        String.class, actor.id())) : Set.of();
        var peers = new HashSet<String>();
        var channels = new HashMap<String,Channel>();
        for (Member me : mine) {
            if (me.scope == null) continue;
            for (Member other : people) {
                if (other.id.equals(me.id) || other.scope == null) continue;
                if (!me.scope.center.equals(other.scope.center)) continue;
                if (me.linked(other) || other.linked(me)) peers.add(other.id);
                if (me.sameStage(other)) {
                    if (me.role.equals("head") && other.role.equals("teacher")
                            || me.role.equals("teacher") && other.role.equals("head") && openedBy.contains(other.id)) {
                        peers.add(other.id);
                    }
                }
                broadcasts(channels, me, other, true);
                broadcasts(channels, other, me, false);
            }
        }
        return new Access(peers, channels);
    }

    private static void broadcasts(Map<String,Channel> channels, Member from, Member to, boolean publishing) {
        // El alta de personal sin adscripción solo conserva el hilo con Dirección.
        if (to.scope.stage == null) return;
        String center = from.scope.center;
        String stage = from.scope.stage;
        String base = from.id + ":" + center;
        if (from.role.equals("director")) {
            String label = center.equals(localCenter().center) ? "Centro de demostración" : "Centro " + center;
            add(channels, "notice:center:" + base, publishing, to.id,
                    "Comunidad del centro · " + label, "Dirección · " + from.name + " · " + label);
        } else if (from.role.equals("head") && from.sameStage(to)
                && (educator(to) || to.role.equals("family"))) {
            String source = "Jefatura de estudios · " + from.name;
            add(channels, "notice:stage:" + base + ":" + stage, publishing, to.id,
                    "Comunidad de etapa · " + stage, source + " · " + stage);
            // Conservar el alcance del canal del equipo. No difundir sus mensajes a familias.
            if (educator(to)) {
                add(channels, "notice:" + base + ":" + stage, publishing, to.id,
                        "Profesorado y tutorías · " + stage, source + " · Equipo docente · " + stage);
            }
        }
    }

    private static void add(Map<String,Channel> channels, String key, boolean publishing,
                            String recipient, String destination, String source) {
        if (publishing) {
            channels.computeIfAbsent(key, id -> new Channel(id, destination, true, new HashSet<>()))
                    .audience.add(recipient);
        } else {
            channels.putIfAbsent(key, new Channel(key, source, false, Set.of()));
        }
    }

    private static boolean educator(Member person) {
        return person.role.equals("teacher") || person.role.equals("tutor");
    }

    private static Scope localCenter() {
        return new Scope(Fixtures.COVERAGE_GRANT.center(), null, null);
    }

    private static Scope demoScope(String id, String role, String group, String student, boolean localHire) {
        var grant = Fixtures.COVERAGE_GRANT;
        if ("u-director".equals(id)) return localCenter();
        if (grant.head().equals(id)) return new Scope(grant.center(), "Primaria", null);
        if (grant.group().equals(group) && ("u-teacher".equals(id) || grant.recipient().equals(id)
                || ("u-family".equals(id) && "s1".equals(student))))
            return new Scope(grant.center(), "Primaria", group);
        // Las altas locales conservan Dirección, sin obtener acceso a tutores o grupos.
        if (localHire && ("teacher".equals(role) || "tutor".equals(role))) return localCenter();
        return null;
    }
}
