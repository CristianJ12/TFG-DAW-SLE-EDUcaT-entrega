package local.educat.notifications;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Validated
@RequestMapping("/internal")
public class NotificationsController {
    private final NotificationRepository repository;

    public NotificationsController(NotificationRepository repository) { this.repository = repository; }

    @PostMapping("/events")
    public Notification publish(@Valid @RequestBody EventRequest event) {
        return repository.createOrGet(event);
    }

    @GetMapping("/notifications")
    public List<Notification> list(@RequestParam @NotBlank @Size(max = 100) String recipientId) {
        return repository.findForRecipient(recipientId);
    }

    @PostMapping("/notifications/{id}/read")
    public Notification markRead(@PathVariable @Size(max = 100) String id,
                                 @RequestParam @NotBlank @Size(max = 100) String recipientId) {
        return repository.markRead(id, recipientId).orElseThrow(() -> new ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND));
    }
}
