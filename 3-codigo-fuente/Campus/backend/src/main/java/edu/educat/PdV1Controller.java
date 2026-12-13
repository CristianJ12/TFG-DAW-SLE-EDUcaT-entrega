package edu.educat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionException;
import org.springframework.web.bind.annotation.*;
import jakarta.servlet.http.HttpServletResponse;

import static edu.educat.PdV1Service.*;

@RestController
@RequestMapping("/api/pd/v1/assignments/{assignmentId}")
final class PdV1Controller {
    private final PdV1Service service;
    private final boolean enabled;

    PdV1Controller(JdbcTemplate jdbc, PlatformTransactionManager transactions, ObjectMapper json,
                   DemoAccounts demos, @Value("${educat.pd-v1-demo:false}") boolean optedIn) {
        enabled = optedIn && demos.enabled();
        service = new PdV1Service(new PdV1Authority(jdbc), new PdV1JdbcStore(jdbc, transactions, json), enabled);
    }

    @ModelAttribute
    void noStore(HttpServletResponse response) { response.setHeader("Cache-Control", "no-store"); }

    @GetMapping
    Resource resolve(Authentication auth, @PathVariable String assignmentId) {
        return service.resolveAssignment(principal(auth), key(assignmentId));
    }

    @GetMapping("/history")
    View history(Authentication auth, @PathVariable String assignmentId) {
        return service.readHistory(principal(auth), key(assignmentId));
    }

    @PostMapping("/revisions")
    View revise(Authentication auth, @PathVariable String assignmentId, @RequestBody JsonNode body) {
        Principal principal = principal(auth);
        String action = text(body, "action");
        if ("saveDraft".equals(action)) {
            shape(body, 4);
            String draft = text(body, "text");
            if (draft.indexOf(0) >= 0 || !StandardCharsets.UTF_8.newEncoder().canEncode(draft)) throw invalid();
            return service.revise(principal, key(assignmentId), expected(body), operation(body),
                Action.SAVE_DRAFT, new Draft(draft));
        }
        shape(body, 3);
        if (!"finish".equals(action)) throw invalid();
        return service.revise(principal, key(assignmentId), expected(body), operation(body), Action.FINISH, null);
    }

    @GetMapping("/jefatura")
    View review(Authentication auth, @PathVariable String assignmentId) {
        return service.jefatura(principal(auth), key(assignmentId), false, 0, null);
    }

    @PostMapping("/jefatura")
    View conform(Authentication auth, @PathVariable String assignmentId, @RequestBody JsonNode body) {
        Principal principal = principal(auth);
        shape(body, 2);
        return service.jefatura(principal, key(assignmentId), true, expected(body), operation(body));
    }

    private Principal principal(Authentication auth) {
        if (!enabled) throw new ApiException(HttpStatus.NOT_FOUND, "PD V1 unavailable", "unavailable");
        if (auth == null || !auth.isAuthenticated())
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication required", "unauthorized");
        if (!DemoAccounts.SESSION_MARKER.equals(auth.getDetails()))
            throw forbidden();
        return new Principal(auth.getName());
    }

    private static ResourceKey key(String id) {
        if (!id.matches("[A-Za-z0-9_-]{1,120}")) throw forbidden();
        return new ResourceKey(id);
    }

    private static String operation(JsonNode body) {
        String id = text(body, "operationId");
        if (!id.matches("[A-Za-z0-9_-]{1,120}")) throw invalid();
        return id;
    }

    private static int expected(JsonNode body) {
        JsonNode number = body.path("expectedRevision");
        if (!number.isIntegralNumber() || !number.canConvertToInt() || number.intValue() < 0) throw invalid();
        return number.intValue();
    }

    private static String text(JsonNode body, String key) {
        JsonNode value = body.path(key);
        if (!value.isTextual()) throw invalid();
        return value.textValue();
    }

    private static void shape(JsonNode body, int size) {
        if (!body.isObject() || body.size() != size) throw invalid();
    }

    private static ApiException invalid() {
        return new ApiException(HttpStatus.BAD_REQUEST, "Invalid command", "invalid_command");
    }

    private static ApiException forbidden() {
        return new ApiException(HttpStatus.FORBIDDEN, "Forbidden", "forbidden");
    }

    @ExceptionHandler(org.springframework.http.converter.HttpMessageNotReadableException.class)
    org.springframework.http.ResponseEntity<java.util.Map<String,String>> unreadable() {
        return org.springframework.http.ResponseEntity.badRequest().body(java.util.Map.of(
            "message", "Invalid command", "code", "invalid_command"));
    }

    @ExceptionHandler({DataAccessException.class, TransactionException.class})
    org.springframework.http.ResponseEntity<java.util.Map<String,String>> unavailable() {
        return org.springframework.http.ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
            .body(java.util.Map.of("message", "PD storage unavailable", "code", "storage_unavailable"));
    }
}
