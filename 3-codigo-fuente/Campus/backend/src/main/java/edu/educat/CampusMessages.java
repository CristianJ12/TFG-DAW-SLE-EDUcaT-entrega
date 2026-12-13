package edu.educat;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CampusMessages {
    static final int PAGE = 40;
    private static final String PAIR = "((sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?))";
    // Únicamente el emisor puede consultar el total y los acuses de sus entregas originales.
    private static final String COUNTS = """
            LEFT JOIN LATERAL (
                SELECT count(*)::integer AS recipient_count, count(read_at)::integer AS read_count
                FROM campus_message_delivery WHERE message_id=m.id
            ) totals ON m.announcement IS NOT NULL AND m.sender_id=?
            """;
    private final JdbcTemplate db;

    CampusMessages(JdbcTemplate db) { this.db = db; }

    record Actor(String id, String role, boolean demoEnabled) {}
    record Contact(String id, String name, String role, int unread, Instant lastAt, boolean canReply) {}
    record Message(long id, String senderId, String recipientId, String text, Instant sentAt, Instant readAt,
                   @JsonInclude(JsonInclude.Include.NON_NULL) String subject,
                   @JsonInclude(JsonInclude.Include.NON_NULL) Integer readCount,
                   @JsonInclude(JsonInclude.Include.NON_NULL) Integer recipientCount) {}
    record Inbox(String actorId, List<Contact> contacts, String peerId, List<Message> messages, boolean hasOlder) {}

    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Inbox inbox(Actor user, String peer, Long before) {
        String actor = user.id();
        var access = MessageDirectory.resolve(db, user);
        var summary = new ArrayList<Contact>();
        var query = new NamedParameterJdbcTemplate(db);
        if (!access.peers().isEmpty()) summary.addAll(query.query("""
            SELECT a.id, a.name, a.role,
                   count(m.id) FILTER (WHERE m.recipient_id=:me AND m.read_at IS NULL) AS unread,
                   max(m.sent_at) AS last_at
            FROM accounts a LEFT JOIN campus_message m
              ON (m.recipient_id=:me AND m.sender_id=a.id) OR (m.sender_id=:me AND m.recipient_id=a.id)
            WHERE a.id IN (:allowed)
            GROUP BY a.id
            """, Map.of("me", actor, "allowed", access.peers()), (rs,i) ->
            new Contact(rs.getString("id"),rs.getString("name"),rs.getString("role"),
                        rs.getInt("unread"),instant(rs,"last_at"),true)));
        if (!access.channels().isEmpty()) {
            var remaining = new HashSet<>(access.channels().keySet());
            summary.addAll(query.query("""
                SELECT m.announcement, max(m.sent_at) AS last_at,
                       count(d.message_id) FILTER (WHERE d.read_at IS NULL) AS unread
                FROM campus_message m LEFT JOIN campus_message_delivery d
                    ON d.message_id=m.id AND d.recipient_id=:me
                WHERE m.announcement IN (:channels) AND (m.sender_id=:me OR d.message_id IS NOT NULL)
                GROUP BY m.announcement
                """, Map.of("me", actor, "channels", access.channels().keySet()), (rs, i) -> {
                    var c = access.channels().get(rs.getString("announcement"));
                    remaining.remove(c.id());
                    return new Contact(c.id(), c.name(), "announcement", rs.getInt("unread"),
                                       instant(rs,"last_at"), c.publisher());
                }));
            for (String id : remaining) {
                var c = access.channels().get(id);
                if (c.publisher()) summary.add(new Contact(id, c.name(), "announcement", 0, null, true));
            }
        }
        summary.sort(Comparator.comparing(Contact::lastAt, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(Contact::name).thenComparing(Contact::id));
        if (peer == null) return new Inbox(actor, summary, null, List.of(), false);
        if (summary.stream().noneMatch(c -> c.id().equals(peer))) throw forbidden();
        long limit = before == null ? Long.MAX_VALUE : before;
        var page = access.peers().contains(peer)
                ? db.query("SELECT *, NULL::integer AS read_count, NULL::integer AS recipient_count FROM campus_message WHERE " + PAIR +
                        " AND id < ? ORDER BY id DESC LIMIT ?", CampusMessages::row,
                        actor, peer, peer, actor, limit, PAGE + 1)
                : db.query("""
                    SELECT m.id, m.sender_id, coalesce(d.recipient_id,m.announcement) AS recipient_id,
                           m.body, m.sent_at, d.read_at, m.subject, totals.read_count, totals.recipient_count
                    FROM campus_message m LEFT JOIN campus_message_delivery d
                        ON d.message_id=m.id AND d.recipient_id=?
                    """ + COUNTS + """
                    WHERE m.announcement=? AND (m.sender_id=? OR d.message_id IS NOT NULL)
                      AND m.id < ? ORDER BY m.id DESC LIMIT ?
                    """, CampusMessages::row, actor, actor, peer, actor, limit, PAGE + 1);
        boolean older = page.size() > PAGE;
        if (older) page.remove(PAGE);
        Collections.reverse(page);
        return new Inbox(actor, summary, peer, page, older);
    }

    @Transactional
    public Message send(Actor user, String peer, String text, UUID command) {
        return send(user, peer, text, command, null);
    }

    @Transactional
    public Message send(Actor user, String peer, String text, UUID command, String subject) {
        String actor = user.id();
        var channel = lockAndCheck(user, peer, true);
        if (channel == null && subject != null) throw forbidden();
        var inserted = db.query("""
            INSERT INTO campus_message(sender_id,recipient_id,announcement,body,command_id,subject)
            VALUES (?,?,?,?,?,?) ON CONFLICT (sender_id,command_id) DO NOTHING RETURNING id
            """, (rs, i) -> rs.getLong(1), actor, channel == null ? peer : null,
                channel == null ? null : peer, text, command, subject);
        if (!inserted.isEmpty()) {
            Set<String> recipients = channel == null ? Set.of(peer) : channel.audience();
            if (channel != null) {
                db.batchUpdate("INSERT INTO campus_message_delivery(message_id,recipient_id) VALUES(?,?)",
                        recipients, 100, (ps, id) -> {
                            ps.setLong(1, inserted.getFirst());
                            ps.setString(2, id);
                        });
            }
            db.batchUpdate("""
                INSERT INTO outbox(id,event_id,payload) VALUES(?,?,jsonb_build_object(
                    'eventId',?::text,'recipientId',?::text,'title','Nuevo mensaje',
                    'body','Abre Mensajes para consultarlo.'))
                """, recipients, 100, (ps, id) -> {
                    UUID event = UUID.randomUUID();
                    ps.setObject(1, event);
                    ps.setObject(2, event);
                    ps.setObject(3, event);
                    ps.setString(4, id);
                });
        }
        var result = db.queryForObject("""
            SELECT m.id, m.sender_id, coalesce(m.recipient_id, m.announcement) AS recipient_id,
                   m.body, m.sent_at, m.read_at, m.subject, totals.read_count, totals.recipient_count
            FROM campus_message m
            """ + COUNTS + """
            WHERE m.sender_id=? AND m.command_id=?
            """, CampusMessages::row, actor, actor, command);
        if (!peer.equals(result.recipientId()) || !text.equals(result.text()) || !Objects.equals(subject, result.subject()))
            throw new ApiException(HttpStatus.CONFLICT, "Este envío ya se usó para otro mensaje.", "message_conflict");
        return result;
    }

    @Transactional
    public int markRead(Actor user, String peer, List<Long> visible) {
        var channel = lockAndCheck(user, peer, false);
        var params = Map.of("actor", user.id(), "peer", peer, "ids", visible);
        var query = new NamedParameterJdbcTemplate(db);
        if (channel != null) return query.update("""
            UPDATE campus_message_delivery d SET read_at=clock_timestamp()
            FROM campus_message m WHERE d.message_id=m.id AND m.announcement=:peer
              AND d.recipient_id=:actor AND d.read_at IS NULL AND d.message_id IN (:ids)
            """, params);
        return query.update("""
            UPDATE campus_message SET read_at=clock_timestamp()
            WHERE recipient_id=:actor AND sender_id=:peer AND read_at IS NULL AND id IN (:ids)
            """, params);
    }

    // Mismo orden de bloqueo en ambas direcciones. Una baja nunca se resuelve con el listado del cliente.
    private MessageDirectory.Channel lockAndCheck(Actor actor, String peer, boolean sending) {
        var locks = new HashSet<String>();
        locks.add(actor.id());
        if (peer.startsWith("notice:")) {
            var channel = MessageDirectory.resolve(db, actor).channels().get(peer);
            if (channel == null || channel.publisher() != sending) throw forbidden();
            locks.addAll(channel.audience());
        } else {
            locks.add(peer);
        }
        new NamedParameterJdbcTemplate(db).queryForList(
                "SELECT id FROM accounts WHERE id IN (:ids) ORDER BY id FOR UPDATE",
                Map.of("ids", locks), String.class);
        var current = MessageDirectory.resolve(db, actor);
        if (current.peers().contains(peer)) return null;
        var channel = current.channels().get(peer);
        if (channel == null || channel.publisher() != sending || !locks.containsAll(channel.audience()))
            throw forbidden();
        return channel;
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        var value = rs.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }

    private static Message row(ResultSet rs, int index) throws SQLException {
        return new Message(rs.getLong("id"), rs.getString("sender_id"), rs.getString("recipient_id"),
                rs.getString("body"), instant(rs,"sent_at"), instant(rs,"read_at"),
                rs.getString("subject"), rs.getObject("read_count", Integer.class),
                rs.getObject("recipient_count", Integer.class));
    }

    static ApiException forbidden() {
        return new ApiException(HttpStatus.FORBIDDEN, "Conversación no disponible.", "message_forbidden");
    }
}
