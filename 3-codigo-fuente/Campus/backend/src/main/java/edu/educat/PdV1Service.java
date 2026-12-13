package edu.educat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.*;
import org.springframework.http.HttpStatus;
import java.util.function.Supplier;

/** Application contract for PD. All authority and state transitions are server-side. */
public final class PdV1Service {
    public enum State { DRAFT, CLOSED }
    public enum Action { SAVE_DRAFT, FINISH, CONFORM }
    public record Principal(String id) {}
    public record Resource(String assignmentId, String teacherId, String centerId, String stageId,
                           String year, String level, String group, String subject) {}
    public record Draft(String text) {}
    public record Revision(int number, State state, Draft draft, boolean conformed) {}
    public record Event(long sequence, int revision, Action action, String actorId, Instant at) {}
    public record View(Resource resource, List<Revision> revisions, List<Event> events, boolean conformable) {}
    public record ResourceKey(String assignmentId) {}
    public record ReceiptKey(String actorId, String assignmentId, String operationId) {}
    public record GrantKey(String centerId, String stageId) {}
    public record Receipt(String fingerprint, View result) {}

    /** Trusted server identity and effective authorization lookup. */
    public interface AuthorityPort {
        Optional<Resource> individuallyAssignedResource(Principal principal, ResourceKey key);
        Optional<Resource> resourceForJefatura(Principal principal, ResourceKey key);
        boolean hasEffectiveGrant(Principal principal, GrantKey key);
    }
    /** Must implement atomic read/append of revision, event and receipt. */
    public interface StorePort {
        <T> T withinTransaction(Supplier<T> operation);
        void lock(ResourceKey key);
        List<Revision> revisions(ResourceKey key);
        List<Event> events(ResourceKey key);
        Optional<Receipt> receipt(ReceiptKey key);
        void append(ResourceKey key, Revision revision, Event event, ReceiptKey receiptKey, Receipt receipt);
        void replaceHead(ResourceKey key, Revision revision, Event event, ReceiptKey receiptKey, Receipt receipt);
    }

    private final AuthorityPort authority;
    private final StorePort store;
    private final boolean enabled;
    public PdV1Service(AuthorityPort authority, StorePort store, boolean enabled) {
        this.authority = Objects.requireNonNull(authority);
        this.store = Objects.requireNonNull(store);
        this.enabled = enabled;
    }

    public Resource resolveAssignment(Principal principal, ResourceKey key) {
        requireEnabled(); return store.withinTransaction(() -> assigned(principal, key));
    }
    public View readHistory(Principal principal, ResourceKey key) {
        return store.withinTransaction(() -> {
        Resource resource = assigned(principal, key);
        List<Revision> history = store.revisions(key); List<Event> actions = store.events(key);
        return new View(resource, history, actions, false);
        });
    }
    public View jefatura(Principal principal, ResourceKey key, boolean conform, int expected, String operationId) {
        return store.withinTransaction(() -> {
        requireEnabled(); Resource resource = authority.resourceForJefatura(principal, key).orElseThrow(PdV1Service::forbidden);
        if (!authority.hasEffectiveGrant(principal, new GrantKey(resource.centerId(), resource.stageId()))) throw forbidden();
        List<Revision> history = store.revisions(key); Revision head = history.isEmpty() ? null : history.get(history.size() - 1);
        if (!conform) return new View(resource, history, store.events(key), head != null && head.state() == State.CLOSED && !head.conformed());
        return write(principal, resource, key, expected, operationId, Action.CONFORM, null);
        });
    }
    public View revise(Principal principal, ResourceKey key, int expected, String operationId, Action action, Draft draft) {
        return store.withinTransaction(() -> {
        Resource resource = assigned(principal, key);
        if (action == null || action == Action.CONFORM) throw invalid();
        if (action == Action.SAVE_DRAFT && (draft == null || draft.text() == null || draft.text().length() > 4000)) throw invalid();
        if (action == Action.FINISH && draft != null) throw invalid();
        return write(principal, resource, key, expected, operationId, action, draft);
        });
    }
    private View write(Principal actor, Resource resource, ResourceKey key, int expected, String operationId, Action action, Draft draft) {
        if (operationId == null || operationId.isBlank() || operationId.length() > 120 || expected < 0) throw invalid();
        if (action == null) throw invalid();
        ReceiptKey receiptKey = new ReceiptKey(actor.id(), key.assignmentId(), operationId);
        String fingerprint = fingerprint(action + "|" + expected + "|" + (draft == null ? "" : draft.text()));
        store.lock(key);
        Optional<Receipt> previous = store.receipt(receiptKey);
        if (previous.isPresent()) {
            if (!previous.get().fingerprint().equals(fingerprint)) throw conflict("idempotency_conflict");
            return previous.get().result();
        }
        List<Revision> old = store.revisions(key); Revision head = old.isEmpty() ? null : old.get(old.size() - 1);
        int current = head == null ? 0 : head.number();
        if (current != expected) throw conflict("revision_conflict");
        Revision next;
        if (action == Action.SAVE_DRAFT) next = new Revision(current + 1, State.DRAFT, draft, false);
        else if (action == Action.FINISH) {
            if (head == null || head.state() != State.DRAFT) throw conflict("revision_conflict");
            next = new Revision(head.number(), State.CLOSED, head.draft(), false);
        } else {
            if (head == null || head.state() != State.CLOSED || head.conformed()) throw conflict("review_conflict");
            next = new Revision(head.number(), State.CLOSED, head.draft(), true);
        }
        long sequence = store.events(key).size() + 1L;
        Event event = new Event(sequence, next.number(), action, actor.id(), Instant.now().truncatedTo(ChronoUnit.MICROS));
        View result = new View(resource, transitioned(old, action, next), appended(store.events(key), event), false);
        Receipt receipt = new Receipt(fingerprint, result);
        if (action == Action.SAVE_DRAFT) store.append(key, next, event, receiptKey, receipt);
        else store.replaceHead(key, next, event, receiptKey, receipt);
        return result;
    }
    private Resource assigned(Principal principal, ResourceKey key) {
        requireEnabled(); return authority.individuallyAssignedResource(principal, key).orElseThrow(PdV1Service::forbidden);
    }
    private static String fingerprint(String input) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
    private static List<Revision> transitioned(List<Revision> old, Action action, Revision value) {
        List<Revision> result = new ArrayList<>(old);
        if (action == Action.SAVE_DRAFT) result.add(value); else result.set(result.size() - 1, value);
        return List.copyOf(result);
    }
    private static List<Event> appended(List<Event> old, Event value) { List<Event> result = new ArrayList<>(old); result.add(value); return List.copyOf(result); }
    private void requireEnabled() { if (!enabled) throw new ApiException(HttpStatus.NOT_FOUND, "Unavailable", "unavailable"); }
    private static ApiException forbidden() { return new ApiException(HttpStatus.FORBIDDEN, "Forbidden", "forbidden"); }
    private static ApiException invalid() { return new ApiException(HttpStatus.BAD_REQUEST, "Invalid command", "invalid_command"); }
    private static ApiException conflict(String code) { return new ApiException(HttpStatus.CONFLICT, "Conflict", code); }
}
