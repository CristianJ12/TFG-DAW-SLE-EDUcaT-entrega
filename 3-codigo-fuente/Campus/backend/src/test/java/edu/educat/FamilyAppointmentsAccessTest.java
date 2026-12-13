package edu.educat;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.MapPropertySource;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.mock.web.MockServletContext;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.JdbcUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;

class FamilyAppointmentsAccessTest {
    private static final String SECOND = "u-family-appointments-2";
    private static final String ALIAS = "fam_tutorias_2";
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final String BOOTSTRAP = "/api/bootstrap";
    private static final String REQUEST = "{\"slotId\":\"slot-1\",\"title\":\"Demo only\",\"description\":\"Synthetic\"}";
    private static final String DENIED = "{\"message\":\"No tienes permiso para esta acción.\",\"code\":\"forbidden\"}";

    @Test void newAliasRequiresBothFlagsAndNeverUsesPersistentCredentials() throws Exception {
        for (boolean development : List.of(false, true)) {
            for (boolean appointments : List.of(false, true)) {
                try (var app = new App(development, appointments)) {
                    var config = body(app.http.perform(get("/api/auth/demo")).andExpect(status().isOk()).andReturn());
                    boolean offered = config.path("users").valueStream().anyMatch(row -> ALIAS.equals(row.path("username").asText()));
                    assertEquals(development && appointments, offered);
                    if (development && appointments) assertEquals(SECOND, app.login(ALIAS).id());
                    else app.loginAttempt(ALIAS).andExpect(status().isUnauthorized());
                    app.loginAttempt(SECOND).andExpect(status().isUnauthorized());
                    verify(app.context.getBean(JdbcUserDetailsManager.class), never()).loadUserByUsername(anyString());
                }
            }
        }
    }

    @Test void twoRealDemoSessionsRaceAndLoserGetsPrivate409WithoutWritingReceipt() throws Exception {
        try (var app = new App(true, true)) {
            var first = app.login("fam_normal");
            var second = app.login(ALIAS);
            var ready = new CountDownLatch(2);
            var start = new CountDownLatch(1);
            try (var threads = Executors.newFixedThreadPool(2)) {
                var requests = List.of(first, second).stream().map(party -> threads.submit(() -> {
                    ready.countDown();
                    assertTrue(start.await(5, TimeUnit.SECONDS));
                    return app.http.perform(command(party, "family-appointment", REQUEST)).andReturn();
                })).toList();
                boolean bothReady = ready.await(5, TimeUnit.SECONDS);
                start.countDown();
                assertTrue(bothReady);
                var a = requests.get(0).get(10, TimeUnit.SECONDS);
                var b = requests.get(1).get(10, TimeUnit.SECONDS);
                assertEquals(List.of(200, 409), java.util.stream.Stream.of(a, b).map(r -> r.getResponse().getStatus()).sorted().toList());
                boolean firstWon = a.getResponse().getStatus() == 200;
                var winner = firstWon ? first : second;
                var loser = firstWon ? second : first;
                var conflict = firstWon ? b : a;
                assertEquals(JSON.readTree("{\"code\":\"slot_taken\",\"message\":\"Hueco no disponible\"}"), body(conflict));
                var row = app.bootstrap(winner).at("/state/family/appointments/0");
                assertEquals(winner.id(), row.path("familyId").asText());
                assertEquals(0, app.bootstrap(loser).at("/state/family/appointments").size());
                assertEquals(2, app.bootstrap(loser).at("/state/family/slots").size());
                assertEquals(1, app.bootstrap(app.login("prof_tutor")).at("/state/family/appointments").size());
                assertEquals(1, app.jdbc.queryForObject("SELECT COUNT(*) FROM command_receipts", Integer.class));
                assertEquals(0, app.jdbc.queryForObject("SELECT COUNT(*) FROM command_receipts WHERE actor_id=?", Integer.class, loser.id()));
                assertEquals(1L, app.jdbc.queryForObject("SELECT revision FROM module_state WHERE module='family'", Long.class));
            }
        }
    }

    @Test void secondFamilyReceivesOnlyAppointmentsAndCannotReachOtherApiRoutes() throws Exception {
        try (var app = new App(true, true)) {
            var second = app.login(ALIAS);
            var first = app.login("fam_normal");
            var tutor = app.login("prof_tutor");
            var initial = app.bootstrap(second);
            assertEquals(JSON.readTree("{\"familyAppointments\":true,\"appointmentsOnly\":true}"), initial.path("capabilities"));
            assertEquals(List.of("family"), initial.path("state").propertyStream().map(Map.Entry::getKey).toList());
            assertEquals(3, initial.at("/state/family").size());
            for (String route : List.of("/api/family/attendance", "/api/notifications", "/api/notifications/stream",
                    "/api/academic/coverage-offers", "/api/pd/v1/assignments/demo", "/api/auth/demo", "/actuator/health")) {
                app.http.perform(get(route).session(second.session())).andExpect(status().isForbidden()).andExpect(content().json(DENIED, true));
            }
            for (String action : List.of("profile-update", "family-message", "family-contact", "family-attendance-grant", "academic-attendance")) {
                app.http.perform(command(second, action, "{}")).andExpect(status().isForbidden()).andExpect(content().json(DENIED, true));
            }
            assertEquals(0, app.jdbc.queryForObject("SELECT COUNT(*) FROM command_receipts", Integer.class));
            assertEquals(0L, app.jdbc.queryForObject("SELECT revision FROM module_state WHERE module='family'", Long.class));
            assertEquals(initial, app.bootstrap(second));
            var forged = REQUEST.replace("}", ",\"familyId\":\"u-family\"}");
            app.http.perform(command(second, "family-appointment", forged)).andExpect(status().isForbidden());
            var targeted = REQUEST.replace("}", ",\"familyId\":\"" + SECOND + "\"}");
            assertTrue(app.bootstrap(tutor).at("/capabilities/appointmentFamilyTargets").isArray());
            var result = body(app.http.perform(command(tutor, "family-appointment", targeted)).andExpect(status().isOk()).andReturn());
            var id = result.at("/state/family/appointments/0/id").asText();
            assertEquals(id, app.bootstrap(second).at("/state/family/appointments/0/id").asText());
            assertEquals(0, app.bootstrap(first).at("/state/family/appointments").size());
            String confirm = "{\"id\":\"" + id + "\"}";
            app.http.perform(command(first, "family-tutor-confirm", confirm)).andExpect(status().isNotFound());
            app.http.perform(command(second, "family-tutor-confirm", confirm)).andExpect(status().isOk())
                .andExpect(jsonPath("$.state.family.appointments[0].status").value("Confirmada"));
            app.http.perform(post("/api/auth/logout").session(second.session()).header(second.header(), second.csrf()))
                .andExpect(status().isNoContent());
            app.http.perform(get(BOOTSTRAP)).andExpect(status().isUnauthorized());
        }
    }

    @Test void disablingOnlyAppointmentsLeavesExistingMarkedSessionAbleToLogOutWithCsrf() throws Exception {
        try (var enabled = new App(true, true); var disabled = new App(true, false)) {
            var second = enabled.login(ALIAS);
            var first = disabled.login("fam_normal");
            var tutor = disabled.login("prof_tutor");
            var before = disabled.bootstrap(first);
            assertFalse(before.at("/capabilities/familyAppointments").asBoolean());
            assertFalse(disabled.bootstrap(tutor).at("/capabilities/familyAppointments").asBoolean());

            for (String route : List.of(BOOTSTRAP, "/api/auth/csrf", "/api/auth/demo", "/api/auth/logout")) {
                disabled.http.perform(get(route).session(second.session()))
                    .andExpect(status().isForbidden()).andExpect(content().json(DENIED, true));
            }
            disabled.http.perform(command(second, "family-appointment", REQUEST))
                .andExpect(status().isForbidden()).andExpect(content().json(DENIED, true));
            disabled.http.perform(post("/api/auth/logout").session(second.session()))
                .andExpect(status().isForbidden()).andExpect(content().json(DENIED, true));
            assertFalse(second.session().isInvalid());
            disabled.loginAttempt(ALIAS).andExpect(status().isUnauthorized());

            disabled.http.perform(post("/api/auth/logout").session(second.session()).header(second.header(), second.csrf()))
                .andExpect(status().isNoContent()).andExpect(content().string(""));
            assertTrue(second.session().isInvalid());
            assertEquals(before, disabled.bootstrap(first));
            assertEquals(0, disabled.jdbc.queryForObject("SELECT COUNT(*) FROM command_receipts", Integer.class));
            assertEquals(0L, disabled.jdbc.queryForObject("SELECT revision FROM module_state WHERE module='family'", Long.class));
            disabled.http.perform(post("/api/auth/logout").session(first.session()).header(first.header(), first.csrf()))
                .andExpect(status().isNoContent()).andExpect(content().string(""));
            assertTrue(first.session().isInvalid());
        }
    }

    private static MockHttpServletRequestBuilder command(Session session, String action, String payload) {
        return post("/api/commands/" + action).session(session.session()).header(session.header(), session.csrf())
            .header("X-Command-Id", UUID.randomUUID()).contentType(MediaType.APPLICATION_JSON).content(payload);
    }

    private static JsonNode body(MvcResult result) throws Exception { return JSON.readTree(result.getResponse().getContentAsByteArray()); }
    private record Session(String id, MockHttpSession session, String header, String csrf) {}

    private static final class App implements AutoCloseable {
        final AnnotationConfigWebApplicationContext context = new AnnotationConfigWebApplicationContext();
        final MockMvc http;
        final JdbcTemplate jdbc;

        App(boolean development, boolean appointments) {
            context.setServletContext(new MockServletContext());
            context.getEnvironment().getPropertySources().addFirst(new MapPropertySource("flags", Map.of(
                "educat.development-login", development, "educat.synthetic-appointments", appointments)));
            context.register(Config.class);
            context.refresh();
            jdbc = context.getBean(JdbcTemplate.class);
            http = MockMvcBuilders.webAppContextSetup(context).addFilters(context.getBean(FilterChainProxy.class)).build();
        }

        org.springframework.test.web.servlet.ResultActions loginAttempt(String name) throws Exception {
            var session = new MockHttpSession(context.getServletContext());
            var token = body(http.perform(get("/api/auth/csrf").session(session)).andExpect(status().isOk()).andReturn());
            return http.perform(post("/api/auth/login").session(session).header(token.path("headerName").asText(), token.path("token").asText())
                .param("username", name).param("password", "admin"));
        }

        Session login(String name) throws Exception {
            var result = loginAttempt(name).andExpect(status().isOk()).andReturn();
            var session = (MockHttpSession) result.getRequest().getSession(false);
            var token = body(http.perform(get("/api/auth/csrf").session(session)).andExpect(status().isOk()).andReturn());
            return new Session(body(result).path("id").asText(), session, token.path("headerName").asText(), token.path("token").asText());
        }

        JsonNode bootstrap(Session party) throws Exception {
            return body(http.perform(get(BOOTSTRAP).session(party.session())).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store")).andReturn());
        }

        @Override public void close() { context.close(); }
    }

    @Configuration(proxyBeanMethods = false)
    @EnableWebMvc
    @EnableWebSecurity
    @Import({ApiController.class, ApiErrorHandler.class, DemoAccounts.class, DemoLoginController.class})
    static class Config {
        @Bean ObjectMapper mapper() { return JSON; }
        @Bean PasswordEncoder encoder() { return new BCryptPasswordEncoder(4); }
        @Bean JdbcTemplate jdbc() {
            var source = new DriverManagerDataSource("jdbc:h2:mem:" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1", "sa", "");
            var jdbc = new JdbcTemplate(source);
            jdbc.execute("CREATE TABLE module_state(module VARCHAR(40) PRIMARY KEY, revision BIGINT NOT NULL, payload CLOB NOT NULL)");
            jdbc.execute("CREATE TABLE command_receipts(actor_id VARCHAR(100), action VARCHAR(100), command_id UUID, body_hash VARCHAR(64), response CLOB, PRIMARY KEY(actor_id,action,command_id))");
            return jdbc;
        }
        @Bean JdbcUserDetailsManager users() {
            var users = mock(JdbcUserDetailsManager.class);
            when(users.loadUserByUsername(anyString())).thenThrow(new UsernameNotFoundException("Not a persistent login"));
            return users;
        }
        @Bean ReviewState state(ObjectMapper mapper, JdbcTemplate jdbc) {
            return new ReviewState(mapper, jdbc, new DataSourceTransactionManager(jdbc.getDataSource()));
        }
        @Bean AuthenticationManager authentication(JdbcUserDetailsManager users, PasswordEncoder encoder, DemoAccounts demos) {
            return new SecurityConfiguration().authenticationManager(users, encoder, demos);
        }
        @Bean SecurityFilterChain filter(HttpSecurity http, ObjectMapper mapper, DemoAccounts demos) throws Exception {
            return new SecurityConfiguration().security(http, mapper, demos);
        }
    }
}
