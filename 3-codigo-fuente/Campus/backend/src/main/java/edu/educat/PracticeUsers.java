package edu.educat;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("demo-subject-editor")
class PracticeUsers {
    record Details(String name, String role) {}
    record Account(String id, String name, String role, String version) {}

    private static final Map<String, String> ROLES = Map.of(
        "student", "Alumno", "teacher", "Profesor", "family", "Familia", "tutor", "Tutor");
    // Only disabled records created by the exercise are eligible. No login or group is assigned.
    private static final String PRACTICE = """
        FROM accounts a JOIN users u ON u.username = a.id
        WHERE a.id LIKE 'practica-%' AND u.enabled = false AND u.password = '!'
          AND a.student_id IS NULL AND a.group_id IS NULL
          AND NOT EXISTS (SELECT 1 FROM authorities WHERE username = a.id)
        """;
    private final JdbcTemplate jdbc;

    PracticeUsers(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    List<Account> list() {
        return jdbc.query("SELECT a.id, a.name, a.role, a.xmin::text " + PRACTICE + " ORDER BY a.name, a.id",
            (rs, row) -> new Account(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4)));
    }

    private Details validate(Details input) {
        if (input.role() == null || !ROLES.containsKey(input.role())) {
            throw new IllegalArgumentException("Perfil de práctica no válido");
        }
        return new Details(CommandRules.text(input.name(), 120, "name"), input.role());
    }

    @Transactional
    public List<Account> create(Details input) {
        Details account = validate(input);
        String id = "practica-" + UUID.randomUUID();
        jdbc.update("INSERT INTO users(username, password, enabled) VALUES (?, '!', false)", id);
        jdbc.update("INSERT INTO accounts(id, name, role, label) VALUES (?, ?, ?, ?)",
            id, account.name(), account.role(), ROLES.get(account.role()));
        return list();
    }

    private void lock(String id, String version) {
        List<String> current = jdbc.queryForList("SELECT a.xmin::text " + PRACTICE
            + " AND a.id = ? FOR UPDATE OF a, u", String.class, id);
        if (current.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Usuario de práctica no disponible.", "missing_user");
        }
        if (!current.getFirst().equals(version)) {
            throw new ApiException(HttpStatus.CONFLICT, "La ficha ha cambiado. Actualiza el listado.", "stale_user");
        }
    }

    @Transactional
    public List<Account> update(String id, String version, Details input) {
        Details account = validate(input);
        lock(id, version);
        jdbc.update("UPDATE accounts SET name = ?, role = ?, label = ? WHERE id = ?",
            account.name(), account.role(), ROLES.get(account.role()), id);
        return list();
    }

    @Transactional
    public List<Account> delete(String id, String version) {
        lock(id, version);
        jdbc.update("DELETE FROM accounts WHERE id = ?", id);
        jdbc.update("DELETE FROM users WHERE username = ?", id);
        return list();
    }
}
