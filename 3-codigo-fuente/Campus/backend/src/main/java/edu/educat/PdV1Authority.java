package edu.educat;

import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;

import static edu.educat.PdV1Service.*;

/** Explicit synthetic grants. Role labels, group membership and claims never grant PD access. */
final class PdV1Authority implements AuthorityPort {
    private static final String RESOURCE = """
        SELECT a.assignment_id, a.teacher_id, a.center_id, a.stage_id,
               a.academic_year, a.level_id, a.group_id, a.subject_id
        FROM pd_assignment a
        """;
    private final JdbcTemplate jdbc;

    PdV1Authority(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override public Optional<Resource> individuallyAssignedResource(Principal p, ResourceKey key) {
        return resource(RESOURCE + """
            JOIN pd_teacher_assignment t ON t.assignment_id = a.assignment_id
            WHERE a.assignment_id = ? AND a.teacher_id = ? AND t.actor_id = ?
            FOR UPDATE OF a FOR SHARE OF t
            """, key.assignmentId(), p.id(), p.id());
    }

    @Override public Optional<Resource> resourceForJefatura(Principal p, ResourceKey key) {
        return resource(RESOURCE + """
            WHERE a.assignment_id = ? AND EXISTS (
                SELECT 1 FROM pd_head_grant g WHERE g.actor_id = ?
                AND g.center_id = a.center_id AND g.stage_id = a.stage_id AND g.active)
            FOR UPDATE OF a
            """, key.assignmentId(), p.id());
    }

    @Override public boolean hasEffectiveGrant(Principal p, GrantKey key) {
        return !jdbc.queryForList("""
            SELECT actor_id FROM pd_head_grant
            WHERE actor_id = ? AND center_id = ? AND stage_id = ? AND active FOR SHARE
            """, String.class, p.id(), key.centerId(), key.stageId()).isEmpty();
    }

    private Optional<Resource> resource(String sql, Object... args) {
        return jdbc.query(sql, (rs, row) -> new Resource(rs.getString(1), rs.getString(2),
            rs.getString(3), rs.getString(4), rs.getString(5), rs.getString(6),
            rs.getString(7), rs.getString(8)), args).stream().findFirst();
    }
}
