package edu.educat;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpServletResponse;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/messages")
final class CampusMessageController {
    private static final Map<String,String> ROLES = Map.of(
        "u-family", "family", "u-tutor", "tutor", "u-teacher", "teacher", "u-director", "director", "u-head", "head");
    private final CampusMessages messages;
    private final DemoAccounts demos;

    CampusMessageController(CampusMessages messages, DemoAccounts demos) {
        this.messages = messages;
        this.demos = demos;
    }

    @ModelAttribute
    void noStore(HttpServletResponse response) { response.setHeader("Cache-Control", "no-store"); }

    @GetMapping
    CampusMessages.Inbox inbox(Authentication auth,
                               @RequestParam(required=false) String peer,
                               @RequestParam(required=false) Long before) {
        var actor = actor(auth);
        if (before != null && (before < 1 || peer == null)) throw invalid();
        return messages.inbox(actor, peer, before);
    }

    @PostMapping
    CampusMessages.Message send(Authentication auth, @RequestHeader("X-Campus-Account") String expected,
                                @RequestBody JsonNode body) {
        var actor = actor(auth);
        if (!actor.id().equals(expected)) throw CampusMessages.forbidden();
        boolean withSubject = body.has("subject");
        if (!body.isObject() || body.size() != (withSubject ? 4 : 3) || !body.path("recipientId").isTextual()
                || !body.path("text").isTextual() || !body.path("commandId").isTextual()) throw invalid();
        String peer = body.get("recipientId").textValue();
        if (withSubject && (!peer.startsWith("notice:") || !body.get("subject").isTextual())) throw invalid();
        String subject = withSubject ? body.get("subject").textValue() : null;
        if (subject != null && (subject.isBlank() || subject.length() > 80 || invalidCharacters(subject))) throw invalid();
        String text = body.get("text").textValue().strip();
        String command = body.get("commandId").textValue();
        UUID key;
        try { key = UUID.fromString(command); } catch (IllegalArgumentException ex) { throw invalid(); }
        if (!key.toString().equalsIgnoreCase(command) || text.isEmpty() || text.length() > 2000
                || invalidCharacters(text)) throw invalid();
        return messages.send(actor, peer, text, key, subject == null ? null : subject.strip());
    }

    private static boolean invalidCharacters(String value) {
        return value.codePoints().anyMatch(c -> c == 0 || (c >= 0xd800 && c <= 0xdfff));
    }

    @PostMapping("/read")
    Map<String,Integer> read(Authentication auth, @RequestHeader("X-Campus-Account") String expected,
                             @RequestBody JsonNode body) {
        var actor = actor(auth);
        if (!actor.id().equals(expected)) throw CampusMessages.forbidden();
        var ids = body.path("ids");
        if (!body.isObject() || body.size() != 2 || !body.path("peerId").isTextual()
                || !ids.isArray() || ids.isEmpty() || ids.size() > CampusMessages.PAGE) throw invalid();
        var visible = new ArrayList<Long>();
        for (var id : ids) {
            if (!id.isIntegralNumber() || !id.canConvertToLong() || id.longValue() < 1) throw invalid();
            visible.add(id.longValue());
        }
        return Map.of("updated", messages.markRead(actor, body.get("peerId").textValue(), visible));
    }

    private CampusMessages.Actor actor(Authentication auth) {
        if (auth == null || !auth.isAuthenticated()) throw CampusMessages.forbidden();
        String id = auth.getName();
        if (DemoAccounts.SESSION_MARKER.equals(auth.getDetails())) {
            String role = ROLES.get(id);
            if (demos.enabled() && role != null && hasRole(auth, role))
                return new CampusMessages.Actor(id, role, true);
        } else if (id.startsWith("staff-")) {
            for (String role : java.util.List.of("teacher","tutor","head","director")) {
                if (hasRole(auth, role)) return new CampusMessages.Actor(id, role, demos.enabled());
            }
        }
        throw CampusMessages.forbidden();
    }

    private static boolean hasRole(Authentication auth, String role) {
        return auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_" + role.toUpperCase(Locale.ROOT)));
    }

    private static ApiException invalid() {
        return new ApiException(HttpStatus.BAD_REQUEST, "Revisa los datos del mensaje.", "invalid_message");
    }
}
