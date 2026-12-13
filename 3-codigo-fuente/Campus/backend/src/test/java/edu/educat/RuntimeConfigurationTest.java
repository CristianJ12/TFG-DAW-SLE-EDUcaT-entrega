package edu.educat;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import static org.junit.jupiter.api.Assertions.*;

class RuntimeConfigurationTest {
    private String resource(String name) throws IOException {
        try(var input=new ClassPathResource(name).getInputStream()) {
            return new String(input.readAllBytes(),StandardCharsets.UTF_8);
        }
    }

    @Test void datasourceUsesComposeNamesAndSessionDdlIsRestartSafe() throws IOException {
        String application=resource("application.yml");
        assertTrue(application.contains("url: ${DB_URL}"));
        assertTrue(application.contains("username: ${DB_USERNAME}"));
        assertTrue(application.contains("password: ${DB_PASSWORD}"));
        assertFalse(application.contains("DATABASE_URL"));
        assertFalse(application.contains("localhost:5432"));
        assertTrue(application.contains("initialize-schema: never"));
        String schema=resource("schema.sql");
        assertTrue(schema.contains("CREATE TABLE IF NOT EXISTS spring_session ("));
        assertTrue(schema.contains("CREATE TABLE IF NOT EXISTS spring_session_attributes ("));
        assertTrue(schema.contains("CREATE UNIQUE INDEX IF NOT EXISTS spring_session_ix1"));
    }

    @Test void notificationConfigurationRequiresComposeServiceUrlAndToken() {
        Map<String,String> environment=Map.of("NOTIFICATIONS_URL","http://notifications:8081","SERVICE_TOKEN","test-token");
        assertEquals("http://notifications:8081",NotificationClient.requiredSetting(environment,"NOTIFICATIONS_URL"));
        assertEquals("test-token",NotificationClient.requiredSetting(environment,"SERVICE_TOKEN"));
        assertThrows(IllegalStateException.class,()->NotificationClient.requiredSetting(Map.of(),"NOTIFICATIONS_URL"));
        assertThrows(IllegalStateException.class,()->NotificationClient.requiredSetting(Map.of("NOTIFICATIONS_URL","http://notifications:8081"),"SERVICE_TOKEN"));
    }
}
