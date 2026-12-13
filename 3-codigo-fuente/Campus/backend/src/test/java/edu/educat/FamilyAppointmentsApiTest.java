package edu.educat;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class FamilyAppointmentsApiTest {
    private static final String REQUEST = "{\"slotId\":\"slot-1\",\"title\":\"Demo\",\"description\":\"Synthetic\"}";

    @Test void bothDemoParticipantsSeeTheReservedSlotAndOnlyTheCounterpartyConfirms() throws Exception {
        var http = application(true);
        var family = actor("u-family", true);
        var tutor = actor("u-tutor", true);
        var receipt = UUID.randomUUID();
        var requested = http.perform(post("/api/commands/family-appointment").principal(tutor)
            .header("X-Command-Id", receipt).contentType("application/json").content(REQUEST))
            .andExpect(status().isOk()).andExpect(jsonPath("$.capabilities.familyAppointments").value(true))
            .andExpect(jsonPath("$.state.family.slots.length()").value(2))
            .andReturn().getResponse().getContentAsString();
        String id = new ObjectMapper().readTree(requested).at("/state/family/appointments/0/id").asText();
        http.perform(get("/api/bootstrap").principal(family)).andExpect(status().isOk())
            .andExpect(jsonPath("$.state.family.appointments[0].id").value(id));
        http.perform(post("/api/commands/family-appointment").principal(actor("u-tutor", false))
            .header("X-Command-Id", receipt).contentType("application/json").content(REQUEST))
            .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("forbidden"));
        http.perform(post("/api/commands/family-tutor-confirm").principal(family)
            .header("X-Command-Id", UUID.randomUUID()).contentType("application/json").content("{\"id\":\"" + id + "\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.state.family.appointments[0].status").value("Confirmada"));
        http.perform(get("/api/bootstrap").principal(actor("u-teacher", true))).andExpect(status().isOk())
            .andExpect(jsonPath("$.capabilities.familyAppointments").value(false))
            .andExpect(jsonPath("$.state.family.appointments.length()").value(0));
    }

    @Test void disabledFlagAndUnmarkedSessionCannotSeeOrCreateBookings() throws Exception {
        assertBlocked(application(false), actor("u-family", true));
        assertBlocked(application(true), actor("u-family", false));
    }

    private static void assertBlocked(MockMvc http, UsernamePasswordAuthenticationToken actor) throws Exception {
        http.perform(post("/api/commands/family-appointment").principal(actor)
            .header("X-Command-Id", UUID.randomUUID()).contentType("application/json").content(REQUEST))
            .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("forbidden"));
        http.perform(get("/api/bootstrap").principal(actor)).andExpect(status().isOk())
            .andExpect(jsonPath("$.capabilities.familyAppointments").value(false))
            .andExpect(jsonPath("$.state.family.appointments.length()").value(0))
            .andExpect(jsonPath("$.state.family.slots.length()").value(0));
    }

    private static UsernamePasswordAuthenticationToken actor(String id, boolean demo) {
        var auth = new UsernamePasswordAuthenticationToken(id, "", List.of());
        if (demo) auth.setDetails(DemoAccounts.SESSION_MARKER);
        return auth;
    }

    private static MockMvc application(boolean enabled) {
        var source = new DriverManagerDataSource("jdbc:h2:mem:" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1", "sa", "");
        var jdbc = new JdbcTemplate(source);
        jdbc.execute("CREATE TABLE module_state(module VARCHAR(40) PRIMARY KEY, revision BIGINT NOT NULL, payload CLOB NOT NULL)");
        jdbc.execute("CREATE TABLE command_receipts(actor_id VARCHAR(100), action VARCHAR(100), command_id UUID, body_hash VARCHAR(64), response CLOB, PRIMARY KEY(actor_id,action,command_id))");
        jdbc.execute("CREATE TABLE outbox(id UUID PRIMARY KEY,event_id UUID UNIQUE,payload CLOB,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,delivered_at TIMESTAMP)");
        var state = new ReviewState(new ObjectMapper(), jdbc, new DataSourceTransactionManager(source));
        return MockMvcBuilders.standaloneSetup(new ApiController(null, state, false, enabled))
            .setControllerAdvice(new ApiErrorHandler()).build();
    }
}
