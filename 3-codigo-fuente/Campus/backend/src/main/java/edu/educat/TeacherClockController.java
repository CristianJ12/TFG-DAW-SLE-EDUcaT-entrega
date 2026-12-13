package edu.educat;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.TransactionException;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/teacher-clock/demo")
final class TeacherClockController {
    private final TeacherClockRepository store;
    private final DemoAccounts demos;
    private final boolean enabled;
    private final Clock clock;

    @Autowired
    TeacherClockController(TeacherClockRepository store, DemoAccounts demos,
                           @Value("${educat.teacher-clock-demo:false}") boolean enabled) {
        this(store, demos, enabled, Clock.systemUTC());
    }

    TeacherClockController(TeacherClockRepository store, DemoAccounts demos, boolean enabled, Clock clock) {
        this.store = store;
        this.demos = demos;
        this.enabled = enabled;
        this.clock = clock;
    }

    @ModelAttribute
    void noStore(HttpServletResponse response) { response.setHeader("Cache-Control", "no-store"); }

    @GetMapping(params = "!calendar")
    View read(Authentication auth) {
        requireDemoTeacher(auth);
        LocalDate day = TeacherClock.dayOf(clock.instant());
        return view("ok", day, store.read(day));
    }

    @GetMapping(params = "calendar=month")
    TeacherClockMonth month(Authentication auth) {
        requireDemoTeacher(auth);
        return store.month(TeacherClock.dayOf(clock.instant()));
    }

    @PostMapping
    ResponseEntity<View> mark(Authentication auth, @RequestBody JsonNode body) {
        requireDemoTeacher(auth);
        if (!body.isObject() || body.size() != 1 || !body.path("action").isTextual()) throw invalid();
        var action = switch (body.path("action").textValue()) {
            case "in" -> TeacherClock.Action.IN;
            case "out" -> TeacherClock.Action.OUT;
            default -> throw invalid();
        };
        Instant now = clock.instant();
        LocalDate day = TeacherClock.dayOf(now);
        var result = store.mark(day, action, now);
        var status = switch (result.code()) {
            case "entry-required", "clock-regressed" -> HttpStatus.CONFLICT;
            default -> HttpStatus.OK;
        };
        return ResponseEntity.status(status).body(view(result.code(), day, result.marks()));
    }

    @ExceptionHandler({DataAccessException.class, TransactionException.class})
    ResponseEntity<Map<String, String>> unavailable() {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
            .body(Map.of("code", "unavailable", "message", "No se pudo consultar o guardar el fichaje de demostración."));
    }

    private void requireDemoTeacher(Authentication auth) {
        if (!enabled || !demos.enabled()) throw new ApiException(HttpStatus.NOT_FOUND, "Fichaje de demostración no disponible.", "unavailable");
        if (auth == null || !auth.isAuthenticated()) throw new ApiException(HttpStatus.UNAUTHORIZED, "Autenticación requerida.", "unauthorized");
        // This marker comes from server-authenticated Spring Security session details, never from a client header or body.
        if (!"u-teacher".equals(auth.getName()) || !DemoAccounts.SESSION_MARKER.equals(auth.getDetails()) ||
            auth.getAuthorities().stream().noneMatch(role -> "ROLE_TEACHER".equals(role.getAuthority()))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Fichaje limitado a la cuenta docente de demostración.", "forbidden");
        }
    }

    private static ApiException invalid() {
        return new ApiException(HttpStatus.BAD_REQUEST, "Usa una acción de fichaje válida: in u out.", "invalid");
    }

    private static View view(String code, LocalDate day, TeacherClock.Marks marks) {
        return new View(code, day.toString(), marks.entry() == null ? null : marks.entry().toString(),
            marks.exit() == null ? null : marks.exit().toString());
    }

    record View(String code, String day, String entry, String exit) { }
}
