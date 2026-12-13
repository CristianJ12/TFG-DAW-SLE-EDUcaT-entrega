package edu.educat;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class TeacherClockControllerTest {
    private static final String URI = "/api/teacher-clock/demo";
    private static final Instant NOW = Instant.parse("2026-11-09T08:00:00Z");
    private static final LocalDate DAY = LocalDate.parse("2026-11-09");
    private DemoAccounts demos;
    private TeacherClockRepository store;
    private MockMvc mvc;

    @BeforeEach void setUp() {
        demos = mock(DemoAccounts.class);
        when(demos.enabled()).thenReturn(true);
        store = mock(TeacherClockRepository.class);
        mvc = mvc(true);
    }

    private MockMvc mvc(boolean enabled) {
        return MockMvcBuilders.standaloneSetup(new TeacherClockController(store, demos, enabled, Clock.fixed(NOW, ZoneOffset.UTC)))
            .setControllerAdvice(new ApiErrorHandler()).build();
    }

    private static UsernamePasswordAuthenticationToken auth(String id, String role, boolean demo) {
        var token = UsernamePasswordAuthenticationToken.authenticated(id, null, List.of(new SimpleGrantedAuthority(role)));
        if (demo) token.setDetails(DemoAccounts.SESSION_MARKER);
        return token;
    }

    @Test void scopeAndFlagsRejectBeforeStorage() throws Exception {
        var teacher = auth("u-teacher", "ROLE_TEACHER", true);
        mvc(false).perform(get(URI).principal(teacher)).andExpect(status().isNotFound());
        mvc.perform(get(URI)).andExpect(status().isUnauthorized());
        for (var rejected : List.of(auth("u-teacher", "ROLE_TEACHER", false), auth("u-tutor", "ROLE_TEACHER", true),
            auth("u-teacher", "ROLE_ADMIN", true))) {
            mvc.perform(post(URI).principal(rejected).contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"in\"}"))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("forbidden"));
        }
        when(demos.enabled()).thenReturn(false);
        mvc.perform(get(URI).principal(teacher)).andExpect(status().isNotFound());
        verifyNoInteractions(store);
    }

    @Test void onlyTakesAnActionAndProjectsStorageTruth() throws Exception {
        var teacher = auth("u-teacher", "ROLE_TEACHER", true);
        mvc.perform(post(URI).principal(teacher).contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"in\",\"day\":\"2026-11-01\"}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid"));
        verifyNoInteractions(store);
        var marks = new TeacherClock.Marks(NOW, null);
        when(store.read(DAY)).thenReturn(marks);
        mvc.perform(get(URI).principal(teacher)).andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
            .andExpect(jsonPath("$.code").value("ok")).andExpect(jsonPath("$.day").value("2026-11-09"))
            .andExpect(jsonPath("$.entry").value("2026-11-09T08:00:00Z"));
        when(store.mark(DAY, TeacherClock.Action.IN, NOW)).thenReturn(new TeacherClock.Result("unchanged", marks));
        mvc.perform(post(URI).principal(teacher).contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"in\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.code").value("unchanged"));
        when(store.mark(DAY, TeacherClock.Action.OUT, NOW)).thenReturn(new TeacherClock.Result("entry-required", TeacherClock.Marks.EMPTY));
        mvc.perform(post(URI).principal(teacher).contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"out\"}"))
            .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("entry-required"));
    }
}
