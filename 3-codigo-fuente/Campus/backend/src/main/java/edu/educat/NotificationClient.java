package edu.educat;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class NotificationClient {
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();
    private final ObjectMapper mapper;
    private final String baseUrl;
    private final String serviceToken;
    private final ReviewState review;

    public NotificationClient(ObjectMapper mapper, ReviewState review) {
        this.mapper=mapper;
        this.review=review;
        this.baseUrl=requiredEnvironment("NOTIFICATIONS_URL");
        this.serviceToken=requiredEnvironment("SERVICE_TOKEN");
    }

    public void deliver(Map<String,Object> event) {
        request("POST", "/internal/events", null, event);
    }

    public List<Map<String,Object>> list(String recipientId) {
        String raw=request("GET","/internal/notifications?recipientId="+encode(recipientId),null,null);
        List<Map<String,Object>> rows;
        try { rows=mapper.readValue(raw,new TypeReference<>(){}); }
        catch(Exception ex) { throw unavailable(ex); }
        // A notification has its own read receipt. Only the scoped offer can provide its public link.
        Set<Object> offers=rows.isEmpty() || !review.canReceiveCoverage(recipientId) ? Set.of()
            : review.coverageOffers(recipientId).stream().map(row -> row.get("id")).collect(Collectors.toSet());
        for (var row : rows) {
            if (!recipientId.equals(row.get("userId"))) throw unavailable(new IllegalStateException("Destinatario incorrecto"));
            Object event=row.remove("eventId");
            row.remove("offerId");
            if (event instanceof String && offers.contains(event)) row.put("offerId",event);
        }
        return rows;
    }

    public void markRead(String notificationId,String recipientId) {
        request("POST","/internal/notifications/"+encode(notificationId)+"/read?recipientId="+encode(recipientId),null,Map.of());
    }

    private String request(String method,String path,String ignored, Object body) {
        try {
            HttpRequest.Builder builder=HttpRequest.newBuilder(URI.create(baseUrl+path)).timeout(Duration.ofSeconds(3))
                .header("X-Service-Token",serviceToken).header("Accept","application/json");
            if(body!=null) builder.header("Content-Type","application/json").method(method,HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)));
            else builder.method(method,HttpRequest.BodyPublishers.noBody());
            HttpResponse<String> response=client.send(builder.build(),HttpResponse.BodyHandlers.ofString());
            if(response.statusCode()==404) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Notificación no encontrada");
            if(response.statusCode()<200||response.statusCode()>=300) throw unavailable(null);
            return response.body();
        } catch(ResponseStatusException ex) { throw ex; }
        catch(Exception ex) { throw unavailable(ex); }
    }
    private ResponseStatusException unavailable(Throwable cause) {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"Servicio de notificaciones no disponible; inténtalo de nuevo.","notifications_unavailable");
    }
    static String requiredSetting(Map<String,String> environment,String key) {
        String value=environment.get(key);
        if(value==null||value.isBlank()) throw new IllegalStateException(key+" is required");
        return value;
    }
    private static String requiredEnvironment(String key) { return requiredSetting(System.getenv(),key); }
    private static String encode(String value) { return java.net.URLEncoder.encode(value,java.nio.charset.StandardCharsets.UTF_8); }
}
