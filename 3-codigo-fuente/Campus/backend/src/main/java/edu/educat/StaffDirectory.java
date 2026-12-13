package edu.educat;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class StaffDirectory {
    record Entry(String id, String name, String role, String version) {}
    record Create(String name, String role, String password) {}
    record Edit(String name) {}

    private static final Map<String, String> LABELS = Map.of(
        "teacher", "Profesorado", "tutor", "Tutoría", "head", "Jefatura de estudios");
    private static final String ACTIVE = """
        SELECT a.id, a.name, a.role, a.xmin::text FROM accounts a
        WHERE a.role IN ('teacher', 'tutor', 'head')
          AND NOT EXISTS (SELECT 1 FROM staff_departures d WHERE d.account_id = a.id)
        """;
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwords;

    StaffDirectory(JdbcTemplate jdbc, PasswordEncoder passwords) {
        this.jdbc = jdbc;
        this.passwords = passwords;
    }

    List<Entry> list() {
        return jdbc.query(ACTIVE + " ORDER BY a.name, a.id",
            (rs, row) -> new Entry(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4)));
    }

    boolean departed(String id) {
        return departed(jdbc, id);
    }

    static boolean departed(JdbcTemplate jdbc, String id) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
            "SELECT EXISTS(SELECT 1 FROM staff_departures WHERE account_id = ?)", Boolean.class, id));
    }

    @Transactional
    public List<Entry> create(String actor, Create request) {
        String name = CommandRules.text(request.name(), 120, "name").strip();
        String role = request.role();
        if (role == null || !LABELS.containsKey(role))
            throw new IllegalArgumentException("Perfil de personal no válido");
        String secret = request.password();
        if (secret == null || secret.isBlank() || secret.length() < 12
                || secret.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new IllegalArgumentException("La contraseña inicial debe tener al menos 12 caracteres y hasta 72 bytes");
        String id = "staff-" + UUID.randomUUID();
        jdbc.update("INSERT INTO users(username,password,enabled) VALUES (?,?,true)", id, passwords.encode(secret));
        jdbc.update("INSERT INTO authorities(username,authority) VALUES (?,?)", id,
            "ROLE_" + role.toUpperCase(java.util.Locale.ROOT));
        jdbc.update("INSERT INTO accounts(id,name,role,label) VALUES (?,?,?,?)", id, name, role, LABELS.get(role));
        audit(actor, id, "create");
        return list();
    }

    @Transactional
    public List<Entry> update(String actor, String id, String version, Edit request) {
        String name = CommandRules.text(request.name(), 120, "name").strip();
        lock(id, version);
        jdbc.update("UPDATE accounts SET name = ? WHERE id = ?", name, id);
        audit(actor, id, "update");
        return list();
    }

    @Transactional
    public List<Entry> depart(String actor, String id, String version) {
        lock(id, version);
        jdbc.update("INSERT INTO staff_departures(account_id,departed_by) VALUES (?,?)", id, actor);
        jdbc.update("UPDATE users SET enabled = false WHERE username = ?", id);
        jdbc.update("DELETE FROM spring_session WHERE principal_name = ?", id);
        audit(actor, id, "depart");
        return list();
    }

    private void lock(String id, String version) {
        // Consult the absence of the departure after obtaining the account lock.
        var current = jdbc.queryForList("""
            SELECT a.xmin::text FROM accounts a WHERE a.id = ?
              AND a.role IN ('teacher','tutor','head') FOR UPDATE OF a
            """, String.class, id);
        if (current.isEmpty() || departed(id))
            throw new ApiException(HttpStatus.NOT_FOUND, "Personal activo no disponible.", "missing_staff");
        if (!current.getFirst().equals(version))
            throw new ApiException(HttpStatus.CONFLICT, "La ficha ha cambiado. Actualiza el listado.", "stale_staff");
    }

    private void audit(String actor, String id, String action) {
        jdbc.update("INSERT INTO staff_audit(account_id,actor_id,action) VALUES (?,?,?)", id, actor, action);
    }
}
