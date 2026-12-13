package edu.educat;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Sustituciones sobre el calendario fechado del centro. No consulta los datos de demostración. */
@Service
class ScheduledCoverage {
    private final JdbcTemplate db;
    private final Clock clock;

    @Autowired
    ScheduledCoverage(JdbcTemplate db) { this(db, Clock.systemUTC()); }

    ScheduledCoverage(JdbcTemplate db, Clock clock) {
        this.db=db;
        this.clock=clock.withZone(TeacherSchedule.MADRID);
    }

    private static ApiException denied() {
        return new ApiException(HttpStatus.FORBIDDEN,"No tienes acceso a esta sustitución.","forbidden");
    }

    private static ApiException conflict() {
        return new ApiException(HttpStatus.CONFLICT,"La propuesta ya no está disponible. Actualiza el horario.","stale_proposal");
    }

    private static UUID uuid(Object value) {
        if (value instanceof String text && text.length()==36) {
            try { return UUID.fromString(text); } catch (IllegalArgumentException ignored) { }
        }
        throw new ApiException(HttpStatus.BAD_REQUEST,"Referencia no válida.","invalid_fields");
    }

    static boolean nominal(Authentication auth) {
        return auth!=null && auth.isAuthenticated() && auth.getName().startsWith("staff-")
            && !DemoAccounts.SESSION_MARKER.equals(auth.getDetails());
    }

    private static boolean role(Authentication auth,String role) {
        return nominal(auth) && auth.getAuthorities().stream()
            .anyMatch(a -> ("ROLE_" + role).equals(a.getAuthority()));
    }

    private record Head(String account, long center, LocalDate until) {}

    private Head head(String account) {
        var day=LocalDate.now(clock);
        return db.query("""
            SELECT h.center_id,h.ends_on FROM coverage_head h
            JOIN coverage_active_account a ON a.id=h.account_id AND a.role='head'
            WHERE h.account_id=? AND h.starts_on<=? AND h.ends_on>?
            """, (rs,i) -> new Head(account,rs.getLong(1),rs.getObject(2,LocalDate.class)),
            account,day,day).stream().findFirst().orElse(null);
    }

    private Head issuer(Authentication auth) {
        if (!role(auth,"HEAD")) throw denied();
        var result=head(auth.getName());
        if (result==null) throw denied();
        return result;
    }

    boolean recipient(Authentication auth) {
        if (!role(auth,"TEACHER") && !role(auth,"TUTOR")) return false;
        var day=LocalDate.now(clock);
        return Boolean.TRUE.equals(db.queryForObject("""
            SELECT EXISTS (SELECT 1 FROM academic_teacher_account t
              JOIN coverage_active_account a ON a.id=t.account_id AND a.role IN ('teacher','tutor')
              JOIN academic_educator_center e ON e.person_id=t.person_id
              JOIN coverage_primary p ON p.center_id=e.center_id
              WHERE t.account_id=? AND t.starts_on<=? AND t.ends_on>?
              AND (EXISTS (SELECT 1 FROM coverage_duty d WHERE d.person_id=t.person_id
                   AND d.center_id=p.center_id AND d.class_day>=? AND d.class_day<t.ends_on
                   AND d.kind IN ('GREEN','BLACK','PT'))
                OR EXISTS (SELECT 1 FROM coverage_offer f WHERE f.recipient=t.account_id
                   AND f.center_id=p.center_id AND f.person_id=t.person_id)))
            """, Boolean.class, auth.getName(),day,day,day));
    }

    boolean canIssue(Authentication auth) {
        return role(auth,"HEAD") && head(auth.getName())!=null;
    }

    private record Lesson(UUID id,long center,long teacher,long group,long subject,CoveragePlanner.Slot slot,
                          boolean available,boolean pending,boolean assigned,String activity) {
        Instant start() { return slot.date().atTime(slot.start()).atZone(TeacherSchedule.MADRID).toInstant(); }
    }

    private static final String LESSONS = """
        SELECT s.*, EXISTS (SELECT 1 FROM coverage_offer f WHERE f.occurrence_id=s.id AND f.status='PENDING') AS pending
        FROM coverage_slot s
        """;

    private Lesson lesson(java.sql.ResultSet rs,int index) throws java.sql.SQLException {
        var id=rs.getObject("id",UUID.class);
        var slot=new CoveragePlanner.Slot(id.toString(),rs.getObject("class_day",LocalDate.class),
            rs.getObject("starts_at",LocalTime.class),rs.getObject("ends_at",LocalTime.class),
            rs.getString("subject"),rs.getString("group_code"),rs.getString("room"),
            List.of(rs.getString("priority").split(",")),rs.getBoolean("consult"));
        return new Lesson(id,rs.getLong("center_id"),rs.getLong("teacher_id"),rs.getLong("group_id"),
            rs.getLong("subject_id"),slot,rs.getBoolean("teaching") && !rs.getBoolean("started"),
            rs.getBoolean("pending"),rs.getObject("substitute_id")!=null,rs.getString("activity"));
    }

    private List<CoveragePlanner.Duty> available(Lesson lesson) {
        if (!lesson.available() || lesson.assigned() || !clock.instant().isBefore(lesson.start())) return List.of();
        var today=LocalDate.now(clock);
        return db.query("""
            SELECT c.* FROM coverage_candidate c JOIN academic_teacher_account a ON c.account_id=a.account_id
            WHERE occurrence_id=? AND a.starts_on<=? AND a.ends_on>?
            """, (rs,i) -> new CoveragePlanner.Duty(rs.getString("account_id"),rs.getLong("person_id"),
                rs.getString("name"),rs.getString("kind"),rs.getInt("day_minutes"),rs.getInt("week_minutes"),
                rs.getObject("last_turn",LocalDateTime.class)), lesson.id(),today,today);
    }

    private Map<Long,CoveragePlanning.Rule> rules(Lesson lesson) {
        var rules=new LinkedHashMap<Long,CoveragePlanning.Rule>();
        db.query("SELECT * FROM coverage_condition WHERE occurrence_id=? ORDER BY person_id",
            (org.springframework.jdbc.core.RowCallbackHandler) rs -> {
                long person=rs.getLong("person_id");
                rules.put(person,CoveragePlanning.Rule.of(lesson.slot(),person,rs.getInt("step"),
                    rs.getBoolean("consult_tie"),rs.getString("requirement"),rs.getObject("answer",Boolean.class),
                    rs.getString("answer_key")));
            },lesson.id());
        return rules;
    }

    private boolean overlap(Lesson l) {
        return Boolean.TRUE.equals(db.queryForObject("""
            SELECT EXISTS (SELECT 1 FROM coverage_duty d
             JOIN academic_occurrence o ON o.effective_id=d.person_id AND o.class_day=d.class_day
             WHERE d.center_id=? AND d.class_day=? AND d.person_id<>? AND d.kind IN ('GREEN','BLACK','PT')
               AND d.starts_at<=? AND d.ends_at>=? AND o.starts_at<? AND o.ends_at>?)
            """,Boolean.class,l.center(),l.slot().date(),l.teacher(),l.slot().start(),l.slot().end(),
            l.slot().end(),l.slot().start()));
    }

    private CoveragePlanning.Result decision(String actor, Lesson l, CoveragePlanning batch, boolean responding) {
        String scope=actor+"/"+l.center()+"/"+l.teacher()+"/"+l.group()+"/"+l.subject();
        boolean pending=l.pending() && !responding;
        return batch.select(scope,l.slot(),l.activity(),pending ? List.of():available(l),rules(l),
            pending,l.assigned(),overlap(l));
    }

    private List<Lesson> lessons(Head h, LocalDate from, LocalDate until) {
        return db.query(LESSONS + """
            WHERE s.center_id=? AND s.class_day>=? AND s.class_day<?
            ORDER BY s.class_day,s.starts_at,s.id
            """, this::lesson,h.center(),from,until);
    }

    private CoveragePlanner.Plan plan(Head head,Lesson lesson) {
        var batch=new CoveragePlanning(Map.of());
        for (Lesson l:lessons(head,lesson.slot().date(),lesson.slot().date().plusDays(1))) {
            var result=decision(head.account(),l,batch,false);
            if (l.id().equals(lesson.id())) return result.plan();
        }
        throw conflict();
    }

    @Transactional(readOnly=true)
    public Map<String,Object> issued(Authentication auth) {
        Head h=issuer(auth);
        var rows=lessons(h,LocalDate.now(clock),h.until());
        var batch=new CoveragePlanning(Map.of());
        return Map.of("offers",history(h.account(),true),"sessions",rows.stream()
            .map(l -> decision(h.account(),l,batch,false).session()).toList(),"planning",calendar(h));
    }

    private record Person(LocalDate day,String account,long person,String name) {}

    private List<Person> people(Head h, LocalDate from, LocalDate until) {
        return db.query("""
            SELECT DISTINCT d.class_day,a.id,t.person_id,a.name
            FROM coverage_day d JOIN academic_educator_center e ON e.center_id=d.center_id
            JOIN academic_teacher_account t ON t.person_id=e.person_id
                AND t.starts_on<=d.class_day AND t.ends_on>d.class_day
            JOIN coverage_active_account a ON a.id=t.account_id AND a.role IN ('teacher','tutor')
            WHERE d.center_id=? AND d.teaching AND d.class_day>=? AND d.class_day<?
              AND (EXISTS (SELECT 1 FROM academic_scheduled_lesson o JOIN academic_group g ON g.id=o.group_id
                   JOIN coverage_primary p ON p.center_id=o.center_id AND p.stage_code=g.stage_code
                   WHERE o.center_id=d.center_id AND o.class_day=d.class_day
                     AND (o.teacher_id=t.person_id OR o.substitute_id=t.person_id))
                OR EXISTS (SELECT 1 FROM coverage_duty b WHERE b.person_id=t.person_id AND b.center_id=d.center_id
                  AND b.class_day=d.class_day AND b.kind IN ('GREEN','BLACK','PT')))
            ORDER BY d.class_day,a.name,a.id
            """,(rs,i)->new Person(rs.getObject(1,LocalDate.class),rs.getString(2),rs.getLong(3),rs.getString(4)),
            h.center(),from,until);
    }

    private Map<String,Object> calendar(Head head) {
        var days=new LinkedHashMap<LocalDate,List<Map<String,String>>>();
        for (Person p:people(head,LocalDate.now(clock),head.until()))
            days.computeIfAbsent(p.day(),day->new java.util.ArrayList<>()).add(Map.of("id",p.account(),"name",p.name()));
        return Map.of("demo",false,"days",days.entrySet().stream()
            .map(entry->Map.of("date",entry.getKey().toString(),"teachers",entry.getValue())).toList());
    }

    private void recordAbsences(Head head,CoveragePlanning.Input input) {
        var people=people(head,input.date(),input.date().plusDays(1));
        for (var absence:input.absences()) {
            var person=people.stream().filter(p->p.account().equals(absence.teacher())).findFirst()
                .orElseThrow(ScheduledCoverage::denied);
            db.update("""
                INSERT INTO coverage_duty(center_id,class_day,person_id,starts_at,ends_at,kind)
                VALUES (?,?,?,?,?,'ABSENT')
                ON CONFLICT (center_id,class_day,person_id,starts_at,kind)
                DO UPDATE SET ends_at=greatest(coverage_duty.ends_at,EXCLUDED.ends_at)
                """,head.center(),input.date(),person.person(),absence.from(),absence.to());
        }
    }

    // Conservar lo vigente. Solo una ausencia comunicada para el propio sustituto
    // permite volver a ofrecer una clase futura sin parte. No se toca el horario original.
    private void conflicts(Head head,CoveragePlanning.Input input,CoveragePlanning batch,boolean apply) {
        var ids=db.queryForList("""
            SELECT id FROM coverage_offer WHERE center_id=? AND class_day=?
                AND status IN ('PENDING','ACCEPTED') ORDER BY id FOR UPDATE
            """,UUID.class,head.center(),input.date());
        for (UUID id:ids) {
            Offer f=offer(id);
            if (input.absences().stream().noneMatch(a->a.teacher().equals(f.recipient())
                && a.from().isBefore(f.end()) && f.start().isBefore(a.to()))) continue;
            var l=lockedLesson(f.occurrence(),head.center());
            if (l==null || !l.available() || !clock.instant().isBefore(l.start()) || !f.matches(l)) continue;
            if ("ACCEPTED".equals(f.status()) && db.update("""
                UPDATE academic_occurrence SET substitute_id=NULL WHERE id=? AND substitute_id=?
                  AND NOT EXISTS (SELECT 1 FROM academic_class_record WHERE occurrence_id=?)
                """,l.id(),f.person(),l.id())!=1) throw conflict();
            if (db.update("UPDATE coverage_offer SET status='EXPIRED',responded_at=? WHERE id=? AND status=?",
                java.sql.Timestamp.from(clock.instant()),id,f.status())!=1) throw conflict();
            batch.replacement(l.slot(),id.toString(),"ACCEPTED".equals(f.status()));
            if (apply) notify(UUID.randomUUID(),f.recipient(),"Cobertura retirada por ausencia",description(l));
        }
    }

    /** Ambas rutas calculan la misma proyección dentro de una transacción.
     * En vista previa se deshacen todas las operaciones antes de devolver el resultado. */
    @Transactional
    public Map<String,Object> planning(Authentication auth, Map<String,Object> body, boolean apply) {
        Head h=issuer(auth);
        var input=CoveragePlanning.parse(body,apply);
        if (input.date().isBefore(LocalDate.now(clock)) || !input.date().isBefore(h.until())) throw denied();
        lock(h.center());
        if (!issuer(auth).equals(h)) throw denied();
        return db.execute((org.springframework.jdbc.core.ConnectionCallback<Map<String,Object>>) connection -> {
            if (connection.getAutoCommit()) throw new IllegalStateException("Planificación sin transacción");
            var point=connection.setSavepoint();
            try {
                recordAbsences(h,input);
                var batch=new CoveragePlanning(input.answers());
                conflicts(h,input,batch,apply);
                for (var l:lessons(h,input.date(),input.date().plusDays(1))) {
                    if (!clock.instant().isBefore(l.start())) continue;
                    batch.include(decision(h.account(),l,batch,false));
                }
                var summary=batch.summary(h.account()+"/"+h.center(),input,false);
                if (apply) {
                    if (!Boolean.TRUE.equals(summary.get("canApply")) || !input.version().equals(summary.get("version")))
                        throw conflict();
                    for (var reply:batch.replies()) {
                        if (db.update("""
                            UPDATE coverage_condition SET answer=?,answered_by=?,answer_key=?
                            WHERE occurrence_id=? AND person_id=?
                            """,reply.value(),h.account(),reply.rule().key(),uuid(reply.slot()),reply.rule().person())!=1)
                            throw conflict();
                    }
                }
                return summary;
            } finally {
                if (!apply) connection.rollback(point);
                connection.releaseSavepoint(point);
            }
        });
    }

    @Transactional(readOnly=true)
    public Map<String,Object> received(Authentication auth) {
        if (!recipient(auth)) throw denied();
        return Map.of("offers",history(auth.getName(),false));
    }

    private List<Map<String,Object>> history(String actor,boolean byHead) {
        String scope=byHead ? """
            JOIN coverage_head h ON h.center_id=f.center_id AND h.account_id=f.issuer
            WHERE f.issuer=? AND f.class_day>=h.starts_on AND f.class_day<h.ends_on
            """ : """
            JOIN academic_teacher_account t ON t.account_id=f.recipient AND t.person_id=f.person_id
            WHERE f.recipient=? AND f.class_day>=t.starts_on AND f.class_day<t.ends_on
            """;
        return db.query("""
            SELECT f.*,s.subject,s.room,s.group_code,s.effective_id,a.name,
                   EXISTS (SELECT 1 FROM academic_class_record r WHERE r.occurrence_id=s.id
                     AND r.payload->>'closed'='true') AS closed
            FROM coverage_offer f JOIN coverage_slot s ON s.id=f.occurrence_id
              AND s.center_id=f.center_id AND s.group_id=f.group_id AND s.subject_id=f.subject_id
              AND s.class_day=f.class_day AND s.starts_at=f.starts_at AND s.ends_at=f.ends_at
            JOIN accounts a ON a.id=f.recipient
            """+scope+" ORDER BY f.offered_at,f.id", (rs,i) -> {
                Map<String,Object> row=new LinkedHashMap<>();
                row.put("id",rs.getString("id"));
                row.put("sessionId",rs.getString("occurrence_id"));
                row.put("subject",rs.getString("subject"));
                row.put("group",rs.getString("group_code"));
                row.put("room",rs.getString("room"));
                row.put("status",rs.getString("status"));
                row.put("date",rs.getString("class_day"));
                row.put("time",rs.getObject("starts_at",LocalTime.class)+"–"+rs.getObject("ends_at",LocalTime.class));
                if (byHead) {
                    boolean assigned=rs.getLong("effective_id")==rs.getLong("person_id");
                    row.put("schedule",Map.of("assignedToRecipient",assigned,"date",row.get("date"),
                        "time",row.get("time"),"status",rs.getBoolean("closed")?"CLOSED":"OPEN"));
                    if (assigned && "ACCEPTED".equals(row.get("status")))
                        row.put("acceptance",Map.of("teacherName",rs.getString("name"),"subject",row.get("subject")));
                }
                return row;
            },actor);
    }

    private record Offer(UUID id,UUID occurrence, long center,String issuer,String recipient,long person,
                         String status,Instant expires,boolean advanced,LocalDate day,LocalTime start,
                         LocalTime end,long original,long group,long subject) {
        boolean matches(Lesson l) {
            return center==l.center() && day.equals(l.slot().date()) && start.equals(l.slot().start())
                && end.equals(l.slot().end()) && original==l.teacher() && group==l.group() && subject==l.subject();
        }
    }

    private Offer offer(UUID id) {
        return db.query("SELECT * FROM coverage_offer WHERE id=? FOR UPDATE",(rs,i) ->
            new Offer(id,rs.getObject("occurrence_id",UUID.class),rs.getLong("center_id"),rs.getString("issuer"),
                rs.getString("recipient"),rs.getLong("person_id"),rs.getString("status"),
                rs.getTimestamp("expires_at").toInstant(),rs.getBoolean("advanced"),
                rs.getObject("class_day",LocalDate.class),rs.getObject("starts_at",LocalTime.class),
                rs.getObject("ends_at",LocalTime.class),rs.getLong("original_id"),rs.getLong("group_id"),
                rs.getLong("subject_id")),id).stream().findFirst().orElseThrow(ScheduledCoverage::denied);
    }

    // Serializar las decisiones de Primaria antes de volver a calcular la carga y los cruces.
    private void lock(long center) {
        db.queryForObject("SELECT center_id FROM coverage_primary WHERE center_id=? FOR UPDATE",Long.class,center);
    }

    private Lesson lockedLesson(UUID id,long center) {
        db.queryForList("SELECT id FROM academic_occurrence WHERE center_id=? AND id=? FOR UPDATE",UUID.class,center,id);
        return db.query(LESSONS+" WHERE s.center_id=? AND s.id=?",this::lesson,center,id).stream().findFirst().orElse(null);
    }

    @Transactional
    public void command(Authentication auth,String action,Map<String,Object> input,UUID key) {
        boolean send=CoverageOffer.ACTION.equals(action);
        if (!send && !CoverageOffer.RESPOND.equals(action)) throw denied();
        if (send) issuer(auth);
        else if (!recipient(auth)) throw denied();
        if (!input.keySet().equals(send ? Set.of("sessionId","proposalId") : Set.of("offerId","decision")))
            throw new ApiException(HttpStatus.BAD_REQUEST,"Faltan campos o hay datos inesperados.","invalid_fields");
        UUID id=uuid(input.get(send?"sessionId":"offerId"));
        String value=CommandRules.text(input.get(send?"proposalId":"decision"),100,"selección");
        if (!send && !CoverageOffer.DECISIONS.contains(value))
            throw new ApiException(HttpStatus.BAD_REQUEST,"Decisión inválida.","invalid_coverage_decision");
        String actor=auth.getName();
        String hash=CoveragePlanner.digest(id + "/" + value);
        int inserted=db.update("""
            INSERT INTO command_receipts(actor_id,action,command_id,body_hash,response)
            VALUES(?,?,?,?,'{}') ON CONFLICT DO NOTHING
            """,actor,action,key,hash);
        if (inserted==0) {
            if (!hash.equals(db.queryForObject("""
                SELECT body_hash FROM command_receipts WHERE actor_id=? AND action=? AND command_id=?
                """,String.class,actor,action,key))) throw conflict();
            return;
        }
        if (send) {
            Head h=issuer(auth);
            lock(h.center());
            Lesson l=lockedLesson(id,h.center());
            if (l==null || !l.slot().date().isBefore(h.until()) || !h.equals(issuer(auth))) throw denied();
            var proposal=plan(h,l);
            create(h,l,proposal.selected(value),false);
        } else {
            var centers=db.queryForList("SELECT center_id FROM coverage_offer WHERE id=? AND recipient=?",
                Long.class,id,actor);
            if (centers.isEmpty()) throw denied();
            lock(centers.getFirst());
            Offer f=offer(id);
            if (!actor.equals(f.recipient()) || !recipient(auth)) throw denied();
            if (!"PENDING".equals(f.status()) || !clock.instant().isBefore(f.expires())) throw conflict();
            Lesson l=lockedLesson(f.occurrence(),f.center());
            if (l==null || !f.matches(l)) throw conflict();
            boolean accept="ACCEPTED".equals(value);
            if (accept) {
                lockAccount(actor);
                if (decision(f.issuer(),l,new CoveragePlanning(Map.of()),true).plan().candidates().stream()
                        .noneMatch(d -> d.person()==f.person() && d.account().equals(actor)))
                    throw conflict();
                if (db.update("""
                    UPDATE academic_occurrence SET substitute_id=? WHERE id=? AND substitute_id IS NULL
                    AND NOT EXISTS (SELECT 1 FROM academic_class_record WHERE occurrence_id=?)
                    """,f.person(),f.occurrence(),f.occurrence())!=1) throw conflict();
            }
            finish(f,value);
            String label=accept ? "Cobertura aceptada" : "Cobertura rechazada";
            if (!accept && available(l).isEmpty()) label+=" · Sin cubrir";
            notify(UUID.randomUUID(),f.issuer(),label,description(l));
        }
    }

    private void lockAccount(String account) {
        db.queryForList("SELECT id FROM accounts WHERE id=? FOR SHARE",String.class,account);
        if (StaffDirectory.departed(db,account)) throw conflict();
    }

    private void finish(Offer f,String status) {
        if (db.update("UPDATE coverage_offer SET status=?,responded_at=? WHERE id=? AND status='PENDING'",
            status,java.sql.Timestamp.from(clock.instant()),f.id())!=1) throw conflict();
    }

    private static String description(Lesson l) {
        return l.slot().subject()+" · "+l.slot().group()+" · "+l.slot().date()+" · "+l.slot().time()+" · "+l.slot().room();
    }

    private void create(Head head,Lesson l,CoveragePlanner.Duty d,boolean automatic) {
        lockAccount(head.account());
        lockAccount(d.account());
        Instant now=clock.instant();
        boolean finalMinute=automatic || !now.isBefore(l.start().minusSeconds(60));
        Instant deadline=finalMinute ? l.start() : l.start().minusSeconds(60);
        if (!now.isBefore(deadline)) throw conflict();
        UUID key=UUID.randomUUID();
        db.update("""
            INSERT INTO coverage_offer(id,occurrence_id,center_id,issuer,recipient,person_id,
                original_id,group_id,subject_id,class_day,starts_at,ends_at,offered_at,expires_at,advanced,status)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'PENDING')
            """,key,l.id(),l.center(),head.account(),d.account(),d.person(),l.teacher(),l.group(),l.subject(),
            l.slot().date(),l.slot().start(),l.slot().end(),java.sql.Timestamp.from(now),
            java.sql.Timestamp.from(deadline),finalMinute);
        notify(key,d.account(),"Solicitud de cobertura docente",description(l));
    }

    private void notify(UUID event,String recipient,String title,String body) {
        db.update("""
            INSERT INTO outbox(id,event_id,payload)
            VALUES(?,?,jsonb_build_object('eventId',?::text,'recipientId',?::text,'title',?::text,'body',?::text))
            """,event,event,event.toString(),recipient,title,body);
    }

    // El sistema solo continúa una propuesta iniciada por una Jefatura aún vigente.
    @Transactional
    public void advanceDue() {
        var due=db.query("""
            SELECT id,center_id FROM coverage_offer WHERE status='PENDING' AND expires_at<=?
            ORDER BY center_id,expires_at,id LIMIT 32
            """, (rs,i) -> Map.entry(rs.getObject(1,UUID.class),rs.getLong(2)),
            java.sql.Timestamp.from(clock.instant()));
        for (var entry:due) {
            lock(entry.getValue());
            Offer f=offer(entry.getKey());
            if (!"PENDING".equals(f.status())) continue;
            finish(f,"EXPIRED");
            Head h=head(f.issuer());
            Lesson l=lockedLesson(f.occurrence(),f.center());
            if (h==null || h.center()!=f.center() || !f.day().isBefore(h.until())) continue;
            String message="Sin cubrir";
            if (!f.advanced() && l!=null && f.matches(l)) {
                var next=plan(h,l);
                if ("AVAILABLE".equals(next.status())) {
                    create(h,l,next.candidates().getFirst(),true);
                    message="Propuesta enviada al siguiente docente";
                } else if ("CONSULT".equals(next.status())) {
                    message="Consulta a Jefatura";
                }
            }
            notify(UUID.randomUUID(),h.account(),"Oferta caducada",message+" · "+f.day()+" · "+f.start());
        }
    }
}
