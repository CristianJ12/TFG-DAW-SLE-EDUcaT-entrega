package local.educat.notifications;

import java.time.Instant;

public record Notification(String id, String userId, String title, String body, boolean read, Instant createdAt,
                           String eventId) {}
