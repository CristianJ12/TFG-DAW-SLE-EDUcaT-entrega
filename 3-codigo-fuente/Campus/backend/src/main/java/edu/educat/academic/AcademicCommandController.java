package edu.educat.academic;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;
import java.util.Map;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/academic")
public class AcademicCommandController {
    private final AcademicCommands commands;

    AcademicCommandController(AcademicCommands commands) { this.commands = commands; }

    public record Command(JsonNode centerId, JsonNode values, JsonNode key) {}

    @GetMapping("/records/{resource}")
    ResponseEntity<Map<String, List<Object>>> read(Authentication identity, @PathVariable String resource,
                                                   @RequestParam(required = false) Long centerId,
                                                   @RequestParam String key) {
        var row = commands.read(identity, AcademicResource.resolve(resource), centerId, key);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(Map.of("values", row));
    }

    @PostMapping("/commands/{resource}")
    Map<String, Boolean> write(Authentication identity, @PathVariable String resource,
                              @RequestHeader("Idempotency-Key") String requestKey,
                              @RequestBody Command command) {
        return Map.of("replayed", commands.write(identity, AcademicResource.resolve(resource), requestKey, command));
    }
}
