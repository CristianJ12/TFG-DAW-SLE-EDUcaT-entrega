package edu.educat;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.Filter;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Bean;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockServletContext;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SecurityErrorEncodingTest {
    private static final ObjectMapper JSON = new ObjectMapper();
    private AnnotationConfigWebApplicationContext context;
    private MockMvc http;

    @TestConfiguration(proxyBeanMethods = false)
    @EnableWebMvc
    @EnableWebSecurity
    static class FilterConfig {
        @Bean SecurityFilterChain security(HttpSecurity security) throws Exception {
            return new SecurityConfiguration().security(security, JSON,
                new DemoAccounts(false, new BCryptPasswordEncoder()));
        }
    }

    @BeforeEach void setUp() {
        context = new AnnotationConfigWebApplicationContext();
        context.setServletContext(new MockServletContext());
        context.register(FilterConfig.class);
        context.refresh();
        // Install the real security chain without an encoding filter that could mask the bug.
        http = MockMvcBuilders.webAppContextSetup(context)
            .addFilters(context.getBean("springSecurityFilterChain", Filter.class)).build();
    }

    @AfterEach void closeContext() { context.close(); }

    @Test void unauthenticatedResponseIsUtf8() throws Exception {
        var response = http.perform(get("/api/bootstrap")).andExpect(status().isUnauthorized())
            .andReturn().getResponse();
        assertUtf8Json(response, "Autenticación requerida.", "unauthorized");
    }

    @Test void csrfDenialResponseIsUtf8() throws Exception {
        var response = http.perform(post("/api/auth/login")).andExpect(status().isForbidden())
            .andReturn().getResponse();
        assertUtf8Json(response, "No tienes permiso para esta acción.", "forbidden");
    }

    private void assertUtf8Json(MockHttpServletResponse response, String message, String code) throws Exception {
        var decoded = StandardCharsets.UTF_8.newDecoder()
            .decode(ByteBuffer.wrap(response.getContentAsByteArray())).toString();
        assertEquals(JSON.valueToTree(Map.of("message", message, "code", code)), JSON.readTree(decoded));
    }
}
