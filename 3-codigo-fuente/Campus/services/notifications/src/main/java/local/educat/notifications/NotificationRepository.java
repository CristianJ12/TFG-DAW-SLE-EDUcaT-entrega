package local.educat.notifications;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class NotificationRepository {
    private final JdbcTemplate jdbc;

    public NotificationRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional
    public Notification createOrGet(EventRequest event) {
        Optional<Notification> existing = findByEventId(event.eventId());
        if (existing.isPresent()) {
            Notification notification = existing.get();
            if (!notification.userId().equals(event.recipientId()) || !notification.title().equals(event.title()) || !notification.body().equals(event.body())) {
                throw new ConflictException();
            }
            return notification;
        }
        String id = UUID.randomUUID().toString();
        jdbc.update("INSERT INTO notification(id,event_id,recipient_id,title,body) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING",
                id, event.eventId(), event.recipientId(), event.title(), event.body());
        Notification result = findByEventId(event.eventId()).orElseThrow();
        if (!result.userId().equals(event.recipientId()) || !result.title().equals(event.title()) || !result.body().equals(event.body())) {
            throw new ConflictException();
        }
        return result;
    }

    public List<Notification> findForRecipient(String recipientId) {
        return jdbc.query("SELECT * FROM notification WHERE recipient_id=? ORDER BY created_at DESC,id DESC",
                (rs, row) -> map(rs), recipientId);
    }

    public Optional<Notification> findById(String id) {
        return jdbc.query("SELECT * FROM notification WHERE id=?", (rs, row) -> map(rs), id).stream().findFirst();
    }

    public Optional<Notification> findByEventId(String eventId) {
        return jdbc.query("SELECT * FROM notification WHERE event_id=?", (rs, row) -> map(rs), eventId).stream().findFirst();
    }

    @Transactional
    public Optional<Notification> markRead(String id, String recipientId) {
        int changed = jdbc.update("UPDATE notification SET is_read=TRUE WHERE id=? AND recipient_id=?", id, recipientId);
        if (changed == 0) return Optional.empty();
        return findById(id);
    }

    private static Notification map(ResultSet rs) throws SQLException {
        return new Notification(rs.getString("id"), rs.getString("recipient_id"), rs.getString("title"),
                rs.getString("body"), rs.getBoolean("is_read"), rs.getTimestamp("created_at").toInstant(),
                rs.getString("event_id"));
    }
}
