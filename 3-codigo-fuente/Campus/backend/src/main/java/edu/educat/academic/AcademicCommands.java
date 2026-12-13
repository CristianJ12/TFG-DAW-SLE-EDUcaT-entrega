package edu.educat.academic;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.educat.ApiException;
import edu.educat.DemoAccounts;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HexFormat;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import static edu.educat.academic.NominalAcademicGrants.Scope;

@Service
public class AcademicCommands {
    private final JdbcTemplate jdbc;
    private final DemoAccounts demos;
    private final boolean academicDemo;
    private final ObjectProvider<NominalAcademicGrants> nominal;
    private final ObjectMapper json;

    AcademicCommands(JdbcTemplate jdbc, DemoAccounts demos,
                     @Value("${educat.academic.demo-enabled:false}") boolean academicDemo,
                     ObjectProvider<NominalAcademicGrants> nominal, ObjectMapper json) {
        this.jdbc = jdbc;
        this.demos = demos;
        this.academicDemo = academicDemo;
        this.nominal = nominal;
        this.json = json;
    }

    @Transactional
    public boolean write(Authentication identity, AcademicResource resource, String requestKey,
                         AcademicCommandController.Command command) {
        if (identity == null || !identity.isAuthenticated() || identity instanceof AnonymousAuthenticationToken)
            throw forbidden();
        if (!requestKey.matches("[A-Za-z0-9._:-]{1,100}")) throw new IllegalArgumentException("Invalid request key");
        var centerNode = command.centerId();
        Long center = null;
        if (centerNode != null && !centerNode.isNull()) {
            if (!centerNode.isIntegralNumber() || !centerNode.canConvertToLong() || centerNode.longValue() <= 0)
                throw new IllegalArgumentException("Invalid center ID");
            center = centerNode.longValue();
        }
        if ((center == null) != resource.curriculum()) throw forbidden();
        boolean update = command.key() != null && !command.key().isNull();
        Scope scope = resource.curriculum() ? Scope.CURRICULUM :
                      resource == AcademicResource.CENTER && !update ? Scope.REGISTRY : Scope.CENTER;
        Actor authorized = authorize(identity, scope, center);
        String actor = authorized.name();
        boolean demo = authorized.demo();

        List<Object> row = resource.parse(command.values(), resource.columns);
        List<Object> target = resource.keys.stream().map(field -> row.get(resource.columns.indexOf(field))).toList();
        List<Object> key = update ? resource.parse(command.key(), resource.keys) : List.of();
        if (resource == AcademicResource.CENTER &&
            (!target.equals(List.of(center)) || (update && !key.equals(target)))) throw forbidden();
        int centerColumn = resource.columns.indexOf("center_id");
        if (centerColumn >= 0 && !Objects.equals(row.get(centerColumn), center)) throw forbidden();

        String source = demo ? "DEMO" : "NOMINAL";
        String operation = update ? "UPDATE" : "CREATE";
        String fingerprint = fingerprint(Arrays.asList(resource.name(), operation, center, key, row));
        try {
            if (alreadyRecorded(actor, source, requestKey, fingerprint, resource, operation, center, List.of(key, target)))
                return true;
            store(resource, center, centerColumn, row, key, update);
            return false;
        } catch (DataIntegrityViolationException error) {
            throw invalidLink();
        }
    }

    @Transactional
    public boolean deleteDemoSubject(Authentication identity, long subjectId, String requestKey) {
        final long center = 101L;
        String admin = requireDemoAdmin(identity, center, subjectId, requestKey);
        var fingerprint = fingerprint(List.of(AcademicResource.SUBJECT.name(), "DELETE", center, subjectId));
        try {
            if (alreadyRecorded(admin, "DEMO", requestKey, fingerprint, AcademicResource.SUBJECT,
                    "DELETE", center, List.of(subjectId))) return true;
            if (jdbc.update("""
                DELETE FROM academic_subject
                WHERE center_id=? AND id=? AND code ~ '^DEMO-[A-Z0-9-]+$'
                """, center, subjectId) != 1) throw new ApiException(HttpStatus.NOT_FOUND,
                    "No se encontró la asignatura de práctica.", "not_found");
            return false;
        } catch (DataIntegrityViolationException error) {
            throw new ApiException(HttpStatus.CONFLICT, "La asignatura tiene vínculos académicos.", "subject_linked");
        }
    }

    private String requireDemoAdmin(Authentication identity, long center, long subjectId, String requestKey) {
        var actor = authorize(identity, Scope.CENTER, center);
        if (!actor.demo() || !"u-admin".equals(actor.name()) || identity.getAuthorities().stream()
                .noneMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()))) throw forbidden();
        if (subjectId < 970001 || subjectId > 979999 || !requestKey.matches("[A-Za-z0-9._:-]{1,100}"))
            throw new IllegalArgumentException("Invalid demonstration subject or request key");
        return actor.name();
    }

    private boolean alreadyRecorded(String actor, String source, String requestKey, String fingerprint,
                                    AcademicResource resource, String operation, Long center, List<?> target) {
        int reserved = jdbc.update("""
            INSERT INTO academic_command_receipt
                (actor, identity_source, request_key, fingerprint, resource, operation, center_id, target_key)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (actor, identity_source, request_key) DO NOTHING
            """, actor, source, requestKey, fingerprint, resource.name(), operation, center, encode(target));
        if (reserved != 0) return false;
        String previous = jdbc.queryForObject("""
            SELECT fingerprint FROM academic_command_receipt
            WHERE actor=? AND identity_source=? AND request_key=?
            """, String.class, actor, source, requestKey);
        if (!fingerprint.equals(previous)) throw new ApiException(HttpStatus.CONFLICT,
            "La clave de idempotencia ya se usó para otro comando.", "idempotency_conflict");
        return true;
    }

    @Transactional
    public List<Object> read(Authentication identity, AcademicResource resource, Long center, String key) {
        if (center != null && center <= 0) throw new IllegalArgumentException("Invalid center ID");
        if ((center == null) != resource.curriculum()) throw forbidden();
        authorize(identity, resource.curriculum() ? Scope.CURRICULUM : Scope.CENTER, center);

        if (key.length() > 512) throw new IllegalArgumentException("Invalid key");
        var bindings = new ArrayList<>(parseKey(resource, key));
        String where = resource.keys.stream().map(field -> field + "=?").collect(Collectors.joining(" AND "));
        if (!resource.curriculum()) {
            where += resource == AcademicResource.CENTER ? " AND id=?" : " AND center_id=?";
            bindings.add(center);
        }
        // Single resource and exact key; filter the row itself, never a joined relation.
        List<List<Object>> rows = jdbc.query("SELECT " + String.join(", ", resource.columns) +
            " FROM " + resource.table + " WHERE " + where, (rs, rowNum) -> {
                var values = new ArrayList<Object>(resource.columns.size());
                for (String column : resource.columns) {
                    values.add(column.endsWith("_on") ? rs.getObject(column, LocalDate.class).toString()
                                                       : rs.getObject(column));
                }
                return values;
            }, bindings.toArray());
        if (rows.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,
            "No se encontró el registro académico.", "not_found");
        return rows.getFirst();
    }

    private List<Object> parseKey(AcademicResource resource, String key) {
        try {
            JsonNode parsed = json.readerFor(JsonNode.class).with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
                .readValue(key);
            return resource.parse(parsed, resource.keys);
        } catch (JsonProcessingException error) {
            throw new IllegalArgumentException("Invalid key", error);
        }
    }

    private record Actor(String name, boolean demo) {}

    private Actor authorize(Authentication identity, Scope scope, Long center) {
        if (identity == null || !identity.isAuthenticated() || identity instanceof AnonymousAuthenticationToken)
            throw forbidden();
        String actor = identity.getName();
        if (actor == null || actor.isBlank() || actor.length() > 100) throw forbidden();
        boolean demo = DemoAccounts.SESSION_MARKER.equals(identity.getDetails());
        if (!permits(actor, demo, scope, center)) throw forbidden();
        return new Actor(actor, demo);
    }

    private boolean permits(String actor, boolean demo, Scope scope, Long center) {
        if (!demo) {
            var directory = nominal.getIfUnique();
            return directory != null && directory.permits(actor, scope, center);
        }
        if (!demos.enabled() || !academicDemo) return false;
        // UTC is the civil clock of the disposable synthetic fixture only.
        return !jdbc.queryForList("""
            SELECT 1 FROM academic_demo_grant
            WHERE current_database() ~ '^educat_demo_[a-z0-9_]+$'
              AND actor=? AND kind=? AND scope_id=?
              AND starts_on <= (statement_timestamp() AT TIME ZONE 'UTC')::date
              AND ends_on > (statement_timestamp() AT TIME ZONE 'UTC')::date
            FOR SHARE
            """, Integer.class, actor, scope.name(), center == null ? 0L : center).isEmpty();
    }

    private void store(AcademicResource resource, Long center, int centerColumn,
                       List<Object> row, List<Object> key, boolean update) {
        // SQL identifiers come exclusively from the closed resource vocabulary; values are bound.
        if (!update) {
            jdbc.update("INSERT INTO " + resource.table + " (" + String.join(", ", resource.columns) +
                ") VALUES (" + String.join(", ", Collections.nCopies(row.size(), "?")) + ")", row.toArray());
            return;
        }
        var bindings = new ArrayList<>(row);
        bindings.addAll(key);
        String where = resource.keys.stream().map(field -> field + "=?").collect(Collectors.joining(" AND "));
        if (centerColumn >= 0) {
            where += " AND center_id=?";
            bindings.add(center);
        }
        String setters = resource.columns.stream().map(field -> field + "=?").collect(Collectors.joining(", "));
        if (jdbc.update("UPDATE " + resource.table + " SET " + setters + " WHERE " + where, bindings.toArray()) != 1)
            throw forbidden();
    }

    private String encode(Object value) {
        try {
            return json.writeValueAsString(value);
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("Cannot encode academic command", error);
        }
    }

    private String fingerprint(Object value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(encode(value).getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }

    private static ApiException forbidden() {
        return new ApiException(HttpStatus.FORBIDDEN, "No tienes permiso para esta acción.", "forbidden");
    }

    static ApiException invalidLink() {
        return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "El vínculo académico no es válido.", "invalid_link");
    }
}
