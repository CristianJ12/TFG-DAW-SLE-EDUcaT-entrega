package edu.educat;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.BooleanSupplier;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.session.SessionRepository;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private static final int MAX_STREAMS=64;
    private final Semaphore slots=new Semaphore(MAX_STREAMS);
    private final ScheduledExecutorService polls;
    private final NotificationClient client;
    private final ObjectMapper mapper;

    private final SessionRepository<?> sessions;
    @Autowired(required=false) private DemoPolicy demoPolicy;

    @Autowired
    public NotificationController(NotificationClient client,ObjectMapper mapper,SessionRepository<?> sessions){
        this(client,mapper,sessions,newPollExecutor());
    }

    NotificationController(NotificationClient client,ObjectMapper mapper,SessionRepository<?> sessions,ScheduledExecutorService polls){
        this.client=client;this.mapper=mapper;this.sessions=sessions;this.polls=polls;
    }

    @GetMapping
    public List<Map<String,Object>> own(Authentication authentication){return client.list(authentication.getName());}

    @PostMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void read(@PathVariable String id,Authentication authentication){client.markRead(id,authentication.getName());}

    @GetMapping(value="/stream",produces="text/event-stream")
    public SseEmitter stream(Authentication authentication, HttpServletRequest request){
        var session = request.getSession(false);
        if (session == null || !signedIn(authentication)) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        String sessionId = session.getId();
        String actor = authentication.getName();
        boolean demo = DemoAccounts.SESSION_MARKER.equals(authentication.getDetails());
        if (!slots.tryAcquire()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Límite de conexiones de notificación alcanzado");
        SseEmitter emitter = new SseEmitter(0L);
        StreamLifetime lifetime = new StreamLifetime(slots);
        emitter.onCompletion(lifetime::close);
        emitter.onTimeout(lifetime::close);
        emitter.onError(ex -> lifetime.close());
        BooleanSupplier active = () -> {
            if (lifetime.closed.get()) return false;
            if (ownsSession(sessionId, actor, demo)) return !lifetime.closed.get();
            if (lifetime.close()) emitter.complete();
            return false;
        };
        final String[] last = {""};
        try {
            lifetime.attach(polls.scheduleWithFixedDelay(() -> {
                try {
                    if (!active.getAsBoolean()) return;
                    var notifications = client.list(actor);
                    String fingerprint = mapper.writeValueAsString(notifications);
                    // A logout can complete while the notifications service is responding.
                    if (!active.getAsBoolean()) return;
                    if (!fingerprint.equals(last[0])) {
                        emitter.send(SseEmitter.event().name("notification").data(Map.of("version",fingerprint.hashCode(),"notifications",notifications)));
                        last[0] = fingerprint;
                    } else emitter.send(SseEmitter.event().comment("heartbeat"));
                } catch (Exception ex) {
                    if (lifetime.close()) emitter.completeWithError(ex);
                }
            }, 0, 10, TimeUnit.SECONDS));
        } catch (RejectedExecutionException ex) {
            lifetime.close();
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Avisos temporalmente no disponibles", ex);
        }
        return emitter;
    }

    private boolean ownsSession(String sessionId, String actor, boolean demo) {
        // Repository reads do not extend the servlet session or save a new last-access time.
        var session = sessions.findById(sessionId);
        if (session == null || session.isExpired()) return false;
        if (demo && demoPolicy!=null && !demoPolicy.read().accepts(session.getAttribute(DemoPolicy.SESSION))) return false;
        Object stored = session.getAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY);
        if (!(stored instanceof SecurityContext context)) return false;
        var authentication = context.getAuthentication();
        return signedIn(authentication) && actor.equals(authentication.getName())
            && demo == DemoAccounts.SESSION_MARKER.equals(authentication.getDetails());
    }

    private static boolean signedIn(Authentication authentication) {
        return authentication != null && authentication.isAuthenticated() && !(authentication instanceof AnonymousAuthenticationToken);
    }

    private static ScheduledThreadPoolExecutor newPollExecutor() {
        var executor = new ScheduledThreadPoolExecutor(2, r -> {
            Thread thread = new Thread(r, "notification-poll");
            thread.setDaemon(true);
            return thread;
        });
        executor.setRemoveOnCancelPolicy(true);
        return executor;
    }

    private static final class StreamLifetime {
        final AtomicBoolean closed = new AtomicBoolean();
        private final AtomicReference<ScheduledFuture<?>> future = new AtomicReference<>();
        private final Semaphore slots;

        StreamLifetime(Semaphore slots) { this.slots = slots; }

        void attach(ScheduledFuture<?> task) {
            future.set(task);
            // A zero-delay poll can end the stream before the scheduler returns its handle.
            if (closed.get()) cancel();
        }

        boolean close() {
            if (!closed.compareAndSet(false, true)) return false;
            cancel();
            slots.release();
            return true;
        }

        private void cancel() {
            var task = future.getAndSet(null);
            if (task != null) task.cancel(false);
        }
    }
}
