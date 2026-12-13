package edu.educat;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextImpl;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.session.MapSession;
import org.springframework.session.SessionRepository;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class NotificationStreamSessionTest {
    private static final String ACTOR = "u-synthetic";
    private static final String SESSION = "synthetic-session";
    private final NotificationClient client = mock(NotificationClient.class);
    @SuppressWarnings("unchecked")
    private final SessionRepository<MapSession> sessions = mock(SessionRepository.class);
    private final ScheduledExecutorService scheduler = mock(ScheduledExecutorService.class);
    private final List<Runnable> ticks = new ArrayList<>();
    private final List<ScheduledFuture<?>> futures = new ArrayList<>();
    private final MockMvc http = MockMvcBuilders.standaloneSetup(
        new NotificationController(client, new ObjectMapper(), sessions, scheduler)).build();

    NotificationStreamSessionTest() {
        doAnswer(call -> {
            ticks.add(call.getArgument(0));
            ScheduledFuture<?> future = mock(ScheduledFuture.class);
            futures.add(future);
            return future;
        }).when(scheduler).scheduleWithFixedDelay(any(Runnable.class), eq(0L), eq(10L), eq(TimeUnit.SECONDS));
    }

    private static UsernamePasswordAuthenticationToken auth(String name) {
        return UsernamePasswordAuthenticationToken.authenticated(name, null, List.of());
    }

    private static MapSession stored(String name) {
        var session = new MapSession(SESSION);
        session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY,
            new SecurityContextImpl(auth(name)));
        return session;
    }

    private MvcResult open() throws Exception {
        return http.perform(get("/api/notifications/stream").principal(auth(ACTOR)).session(new MockHttpSession(null, SESSION)))
            .andExpect(request().asyncStarted()).andReturn();
    }

    @Test void activeSessionReceivesOwnNotificationsAndHeartbeatWithoutRenewingTtl() throws Exception {
        var persisted = stored(ACTOR);
        Instant accessed = persisted.getLastAccessedTime();
        when(sessions.findById(SESSION)).thenReturn(persisted);
        when(client.list(ACTOR)).thenReturn(List.of(Map.of("id", "synthetic-notice")));
        var result = open();
        ticks.getFirst().run();
        ticks.getFirst().run();
        assertTrue(result.getResponse().getContentAsString().contains("event:notification"));
        assertTrue(result.getResponse().getContentAsString().contains("synthetic-notice"));
        assertTrue(result.getResponse().getContentAsString().contains(":heartbeat"));
        verify(client, times(2)).list(ACTOR);
        verify(sessions, atLeastOnce()).findById(SESSION);
        verify(sessions, never()).save(any());
        assertEquals(accessed, persisted.getLastAccessedTime());
    }

    @Test void missingExpiredOrChangedSessionClosesWithoutQueryAndReleasesCapacity() throws Exception {
        var expired = stored(ACTOR);
        expired.setLastAccessedTime(Instant.EPOCH);
        var rejected = java.util.Arrays.asList(null, expired, stored("u-other"), new MapSession(SESSION));
        for (int i = 0; i < 65; i++) {
            when(sessions.findById(SESSION)).thenReturn(rejected.get(i % rejected.size()));
            var result = open();
            ticks.get(i).run();
            verify(futures.get(i)).cancel(false);
            http.perform(asyncDispatch(result)).andExpect(status().isOk()).andExpect(content().string(""));
            ticks.get(i).run();
            verify(futures.get(i)).cancel(false);
        }
        verifyNoInteractions(client);
        verify(sessions, never()).save(any());
    }

    @Test void sessionLostDuringLookupDoesNotSendTheResult() throws Exception {
        when(sessions.findById(SESSION)).thenReturn(stored(ACTOR));
        when(client.list(ACTOR)).thenAnswer(call -> {
            when(sessions.findById(SESSION)).thenReturn(null);
            return List.of(Map.of("id", "no-longer-authorized"));
        });
        var result = open();
        ticks.getFirst().run();
        verify(futures.getFirst()).cancel(false);
        http.perform(asyncDispatch(result)).andExpect(status().isOk()).andExpect(content().string(""));
        verify(client).list(ACTOR);
    }

    @Test void requestWithoutHttpSessionIsRejectedBeforeScheduling() throws Exception {
        http.perform(get("/api/notifications/stream").principal(auth(ACTOR)))
            .andExpect(status().isUnauthorized());
        verifyNoInteractions(client, sessions, scheduler);
    }
}
