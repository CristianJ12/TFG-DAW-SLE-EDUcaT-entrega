package edu.educat;

import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("demo-subject-editor")
@RequestMapping("/api/practice-users")
class PracticeUserController {
    private final PracticeUsers users;

    PracticeUserController(PracticeUsers users) {
        this.users = users;
    }

    private void requireAdmin(Authentication actor) {
        if (actor == null || !actor.isAuthenticated() || !"u-admin".equals(actor.getName())
                || !DemoAccounts.SESSION_MARKER.equals(actor.getDetails())
                || actor.getAuthorities().stream().noneMatch(role -> "ROLE_ADMIN".equals(role.getAuthority()))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Se requiere ADMIN de demostración.", "forbidden");
        }
    }

    @GetMapping
    List<PracticeUsers.Account> list(Authentication actor) {
        requireAdmin(actor);
        return users.list();
    }

    @PostMapping
    List<PracticeUsers.Account> create(Authentication actor, @RequestBody PracticeUsers.Details input) {
        requireAdmin(actor);
        return users.create(input);
    }

    @PutMapping("/{id}")
    List<PracticeUsers.Account> update(Authentication actor, @PathVariable String id,
            @RequestHeader("X-Record-Version") String version, @RequestBody PracticeUsers.Details input) {
        requireAdmin(actor);
        return users.update(id, version, input);
    }

    @DeleteMapping("/{id}")
    List<PracticeUsers.Account> delete(Authentication actor, @PathVariable String id,
            @RequestHeader("X-Record-Version") String version) {
        requireAdmin(actor);
        return users.delete(id, version);
    }
}
