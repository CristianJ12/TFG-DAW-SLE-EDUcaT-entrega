package edu.educat;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class OutboxDispatcher {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final NotificationClient notifications;
    private final boolean postgres;

    public OutboxDispatcher(JdbcTemplate jdbc,ObjectMapper mapper,NotificationClient notifications) {
        this.jdbc=jdbc; this.mapper=mapper; this.notifications=notifications;
        try(var connection=jdbc.getDataSource().getConnection()) {
            this.postgres=connection.getMetaData().getDatabaseProductName().toLowerCase(java.util.Locale.ROOT).contains("postgresql");
        } catch(java.sql.SQLException ex) { throw new IllegalStateException("Cannot inspect database",ex); }
    }

    @Scheduled(fixedDelayString="${outbox.dispatch-delay-ms:2000}")
    public void dispatchBatch() {
        String payloadColumn=postgres?"payload::text":"payload";
        List<Map<String,Object>> pending=jdbc.query("SELECT id,"+payloadColumn+" AS payload FROM outbox WHERE delivered_at IS NULL ORDER BY created_at LIMIT 10",(rs,row)-> {
            try { return Map.of("id",rs.getObject("id"),"payload",mapper.readValue(rs.getString("payload"),new TypeReference<Map<String,Object>>(){})); }
            catch(Exception ex){ throw new IllegalStateException("Invalid outbox payload",ex); }
        });
        for(Map<String,Object> item:pending) {
            try {
                notifications.deliver(cast(item.get("payload")));
                jdbc.update("UPDATE outbox SET delivered_at=now() WHERE id=? AND delivered_at IS NULL",item.get("id"));
            } catch(RuntimeException unavailable) {
                // Keep the durable row pending. The next bounded scheduled batch retries it.
            }
        }
    }
    @SuppressWarnings("unchecked") private static Map<String,Object> cast(Object value){return (Map<String,Object>)value;}
}
