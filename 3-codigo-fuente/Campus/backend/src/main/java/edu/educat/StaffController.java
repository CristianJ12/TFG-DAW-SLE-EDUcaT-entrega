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
@RequestMapping("/api/direccion/personal")
class StaffController {
    private final StaffDirectory directory;

    StaffController(StaffDirectory directory) {
        this.directory = directory;
    }

    private String requireDirector(Authentication actor) {
        if (actor == null || !actor.isAuthenticated() || !"u-director".equals(actor.getName())
                || !DemoAccounts.SESSION_MARKER.equals(actor.getDetails())
                || actor.getAuthorities().stream().noneMatch(r -> "ROLE_DIRECTOR".equals(r.getAuthority())))
            throw new ApiException(HttpStatus.FORBIDDEN, "Se requiere Dirección.", "forbidden");
        return actor.getName();
    }

    @GetMapping
    List<StaffDirectory.Entry> list(Authentication actor) {
        requireDirector(actor);
        return directory.list();
    }

    @PostMapping
    List<StaffDirectory.Entry> create(Authentication actor, @RequestBody StaffDirectory.Create input) {
        return directory.create(requireDirector(actor), input);
    }

    @PutMapping("/{id}")
    List<StaffDirectory.Entry> update(Authentication actor, @PathVariable String id,
            @RequestHeader("X-Record-Version") String version, @RequestBody StaffDirectory.Edit input) {
        return directory.update(requireDirector(actor), id, version, input);
    }

    @DeleteMapping("/{id}")
    List<StaffDirectory.Entry> depart(Authentication actor, @PathVariable String id,
            @RequestHeader("X-Record-Version") String version) {
        return directory.depart(requireDirector(actor), id, version);
    }
}
