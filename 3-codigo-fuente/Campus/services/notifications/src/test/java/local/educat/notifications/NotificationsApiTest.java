package local.educat.notifications;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class NotificationsApiTest {
    private static final String TOKEN = "0123456789abcdef0123456789abcdef";

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> "jdbc:h2:mem:notifications;MODE=PostgreSQL;DB_CLOSE_DELAY=-1");
        registry.add("spring.datasource.username", () -> "sa");
        registry.add("spring.datasource.password", () -> "");
        registry.add("SERVICE_TOKEN", () -> TOKEN);
    }

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;

    @BeforeEach
    void clearNotifications() { jdbc.update("DELETE FROM notification"); }

    @Test
    void requiresServiceTokenOnEveryInternalEndpoint() throws Exception {
        mvc.perform(get("/internal/notifications").param("recipientId", "u-a"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("unauthorized"));
        mvc.perform(post("/internal/events").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ok"));
    }

    @Test
    void validatesEventBoundsAndDoesNotPersistRejectedInput() throws Exception {
        String tooLong = "x".repeat(201);
        mvc.perform(post("/internal/events").header("X-Service-Token", TOKEN).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventId\":\"e-invalid\",\"recipientId\":\"u-a\",\"title\":" + quote(tooLong) + ",\"body\":\"body\"}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_request"));
        org.junit.jupiter.api.Assertions.assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM notification WHERE event_id='e-invalid'", Integer.class));
        mvc.perform(post("/internal/events").header("X-Service-Token", TOKEN).contentType(MediaType.APPLICATION_JSON).content(" ".repeat(17 * 1024)))
                .andExpect(status().isPayloadTooLarge()).andExpect(jsonPath("$.code").value("body_too_large"));
    }

    @Test
    void deduplicatesMatchingEventAndRejectsConflictingReuse() throws Exception {
        String body = event("evt-dedupe", "u-a", "Notice", "Details");
        String first = mvc.perform(post("/internal/events").header("X-Service-Token", TOKEN).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String second = mvc.perform(post("/internal/events").header("X-Service-Token", TOKEN).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        org.junit.jupiter.api.Assertions.assertEquals(first, second);
        mvc.perform(post("/internal/events").header("X-Service-Token", TOKEN).contentType(MediaType.APPLICATION_JSON)
                        .content(event("evt-dedupe", "u-b", "Notice", "Details")))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("event_conflict"));
        org.junit.jupiter.api.Assertions.assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM notification WHERE event_id='evt-dedupe'", Integer.class));
    }

    @Test
    void listsOnlyRecipientAndReadCannotCrossRecipientBoundary() throws Exception {
        String response = mvc.perform(post("/internal/events").header("X-Service-Token", TOKEN).contentType(MediaType.APPLICATION_JSON)
                        .content(event("evt-scope-a", "u-a", "A title", "A body")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String id = com.fasterxml.jackson.databind.json.JsonMapper.builder().build().readTree(response).get("id").asText();
        mvc.perform(post("/internal/events").header("X-Service-Token", TOKEN).contentType(MediaType.APPLICATION_JSON)
                        .content(event("evt-scope-b", "u-b", "B title", "B body"))).andExpect(status().isOk());
        mvc.perform(get("/internal/notifications").header("X-Service-Token", TOKEN).param("recipientId", "u-a"))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].userId").value("u-a"))
                .andExpect(jsonPath("$[0].eventId").value("evt-scope-a")).andExpect(jsonPath("$[1]").doesNotExist());
        mvc.perform(post("/internal/notifications/{id}/read", id).header("X-Service-Token", TOKEN).param("recipientId", "u-b"))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("not_found"));
        org.junit.jupiter.api.Assertions.assertFalse(jdbc.queryForObject("SELECT is_read FROM notification WHERE id=?", Boolean.class, id));
        mvc.perform(post("/internal/notifications/{id}/read", id).header("X-Service-Token", TOKEN).param("recipientId", "u-a"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.read").value(true));
    }

    private static String event(String id, String recipient, String title, String body) {
        return "{\"eventId\":" + quote(id) + ",\"recipientId\":" + quote(recipient) + ",\"title\":" + quote(title) + ",\"body\":" + quote(body) + "}";
    }
    private static String quote(String value) { return "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\""; }
}
