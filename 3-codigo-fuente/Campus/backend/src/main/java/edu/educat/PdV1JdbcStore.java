package edu.educat;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import java.util.function.Supplier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** PostgreSQL store for the PD V1 aggregate and immutable command receipts. */
final class PdV1JdbcStore implements PdV1Service.StorePort {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final ObjectMapper json;
    PdV1JdbcStore(JdbcTemplate jdbc, PlatformTransactionManager manager, ObjectMapper json) {
        this.jdbc=jdbc; this.tx=new TransactionTemplate(manager); this.json=json;
    }
    public <T> T withinTransaction(Supplier<T> operation) { return tx.execute(status -> operation.get()); }
    @Override public void lock(PdV1Service.ResourceKey key) {
        jdbc.query("SELECT assignment_id FROM pd_assignment WHERE assignment_id=? FOR UPDATE", rs -> {}, key.assignmentId());
    }
    public List<PdV1Service.Revision> revisions(PdV1Service.ResourceKey key) {
        return jdbc.query("SELECT revision,state,draft_text,conformed FROM pd_snapshot WHERE assignment_id=? ORDER BY revision", (rs,n) -> new PdV1Service.Revision(rs.getInt(1), PdV1Service.State.valueOf(rs.getString(2)), new PdV1Service.Draft(rs.getString(3)), rs.getBoolean(4)), key.assignmentId());
    }
    public List<PdV1Service.Event> events(PdV1Service.ResourceKey key) {
        return jdbc.query("SELECT sequence,revision,action,actor_id,occurred_at FROM pd_event WHERE assignment_id=? ORDER BY sequence", (rs,n) -> new PdV1Service.Event(rs.getLong(1),rs.getInt(2),PdV1Service.Action.valueOf(rs.getString(3)),rs.getString(4),rs.getTimestamp(5).toInstant()), key.assignmentId());
    }
    public Optional<PdV1Service.Receipt> receipt(PdV1Service.ReceiptKey key) {
        var rows=jdbc.query("SELECT fingerprint,response_json FROM pd_receipt WHERE actor_id=? AND assignment_id=? AND operation_id=?",(rs,n)->{ try { return new PdV1Service.Receipt(rs.getString(1),json.readValue(rs.getString(2),PdV1Service.View.class)); } catch(com.fasterxml.jackson.core.JsonProcessingException e) { throw new IllegalStateException("Invalid PD receipt",e); } },key.actorId(),key.assignmentId(),key.operationId());
        return rows.stream().findFirst();
    }
    public void append(PdV1Service.ResourceKey key,PdV1Service.Revision revision,PdV1Service.Event event,PdV1Service.ReceiptKey rk,PdV1Service.Receipt receipt) {
        jdbc.update("INSERT INTO pd_snapshot VALUES(?,?,?,?,?)",key.assignmentId(),revision.number(),revision.state().name(),revision.draft().text(),revision.conformed()); persistEvent(key,event); persistReceipt(rk,receipt);
        jdbc.update("UPDATE pd_assignment SET head_revision=? WHERE assignment_id=?",revision.number(),key.assignmentId());
    }
    public void replaceHead(PdV1Service.ResourceKey key,PdV1Service.Revision revision,PdV1Service.Event event,PdV1Service.ReceiptKey rk,PdV1Service.Receipt receipt) {
        jdbc.update("UPDATE pd_snapshot SET state=?,draft_text=?,conformed=? WHERE assignment_id=? AND revision=?",revision.state().name(),revision.draft().text(),revision.conformed(),key.assignmentId(),revision.number()); persistEvent(key,event); persistReceipt(rk,receipt);
    }
    private void persistEvent(PdV1Service.ResourceKey key,PdV1Service.Event event) { jdbc.update("INSERT INTO pd_event VALUES(?,?,?,?,?,?)",key.assignmentId(),event.sequence(),event.revision(),event.action().name(),event.actorId(),java.sql.Timestamp.from(event.at())); }
    private void persistReceipt(PdV1Service.ReceiptKey key,PdV1Service.Receipt receipt) { try { jdbc.update("INSERT INTO pd_receipt VALUES(?,?,?,?,?)",key.actorId(),key.assignmentId(),key.operationId(),receipt.fingerprint(),json.writeValueAsString(receipt.result())); } catch(com.fasterxml.jackson.core.JsonProcessingException e) { throw new IllegalStateException("Cannot persist PD receipt",e); } }
}
