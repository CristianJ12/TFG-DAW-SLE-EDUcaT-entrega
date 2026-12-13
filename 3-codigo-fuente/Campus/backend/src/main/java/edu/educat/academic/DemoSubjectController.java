package edu.educat.academic;

import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/academic/demo-subjects")
@ConditionalOnProperty(name = "educat.academic.demo-subject-editor", havingValue = "true")
class DemoSubjectController {
    private final AcademicCommands commands;

    DemoSubjectController(AcademicCommands commands) {
        this.commands = commands;
    }

    @DeleteMapping("/{id}")
    Map<String, Boolean> delete(Authentication identity, @PathVariable long id,
                                @RequestHeader("Idempotency-Key") String key) {
        return Map.of("replayed", commands.deleteDemoSubject(identity, id, key));
    }
}
