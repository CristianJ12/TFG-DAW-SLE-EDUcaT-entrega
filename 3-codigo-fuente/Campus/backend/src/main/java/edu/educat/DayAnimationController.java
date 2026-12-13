package edu.educat;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Preferencia propia de animación, independiente del permiso de fichar. */
@RestController
@RequestMapping("/api/teacher-clock")
class DayAnimationController {
    private final JdbcTemplate db;

    DayAnimationController(JdbcTemplate db) { this.db=db; }

    private String self(Authentication auth, boolean lock) {
        boolean demo = DemoAccounts.SESSION_MARKER.equals(auth.getDetails());
        var roles = db.query("""
            SELECT a.role FROM accounts a
            WHERE a.id=? AND a.role IN ('teacher','tutor','head','director')
              AND (? OR EXISTS (
                SELECT 1 FROM users u JOIN authorities r ON r.username=u.username
                WHERE u.username=a.id AND u.enabled AND r.authority='ROLE_' || upper(a.role)))
              AND NOT EXISTS (SELECT 1 FROM staff_departures d WHERE d.account_id=a.id)
            """ + (lock ? " FOR UPDATE OF a" : ""), (rs,n) -> rs.getString(1), auth.getName(),demo);
        if (roles.size()!=1 || (lock && StaffDirectory.departed(db,auth.getName()))) throw TeacherSchedule.denied();
        String role = roles.getFirst();
        if (auth.getAuthorities().stream().noneMatch(a -> a.getAuthority()
                .equals("ROLE_" + role.toUpperCase(java.util.Locale.ROOT)))) throw TeacherSchedule.denied();
        return auth.getName();
    }

    record Preference(String actor, boolean enabled) {}

    @GetMapping("/animation")
    @Transactional(readOnly=true)
    ResponseEntity<Preference> animation(Authentication auth) {
        String id = self(auth,false);
        boolean enabled = Boolean.TRUE.equals(db.queryForObject(
            "SELECT COALESCE((SELECT enabled FROM day_animation WHERE account_id=?),true)",Boolean.class,id));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Preference(id,enabled));
    }

    @PostMapping("/animation")
    @Transactional
    ResponseEntity<Preference> animation(Authentication auth, @RequestBody JsonNode body) {
        String id = self(auth,true);
        if (!body.isObject() || body.size()!=1 || !body.path("enabled").isBoolean())
            throw new IllegalArgumentException("Preferencia no válida");
        boolean enabled = body.path("enabled").booleanValue();
        db.update("""
            INSERT INTO day_animation(account_id,enabled) VALUES (?,?)
            ON CONFLICT(account_id) DO UPDATE SET enabled=EXCLUDED.enabled
            """,id,enabled);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Preference(id,enabled));
    }
}
