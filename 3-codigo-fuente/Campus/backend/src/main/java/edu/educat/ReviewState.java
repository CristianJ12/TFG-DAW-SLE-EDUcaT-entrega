package edu.educat;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

/** Domain commands operate on PostgreSQL aggregates inside a locked transaction. */
@Service
public class ReviewState {
    private final ObjectMapper mapper;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transactions;
    private final boolean postgres;
    private Map<String,Object> state;

    @Autowired
    public ReviewState(ObjectMapper mapper, JdbcTemplate jdbc, PlatformTransactionManager transactionManager) {
        this.mapper = mapper;
        this.jdbc = jdbc;
        this.transactions = new TransactionTemplate(transactionManager);
        try (var connection = jdbc.getDataSource().getConnection()) {
            this.postgres = connection.getMetaData().getDatabaseProductName().toLowerCase(Locale.ROOT).contains("postgresql");
        } catch (SQLException ex) { throw new IllegalStateException("Cannot inspect database", ex); }
        this.state = mapper.convertValue(Fixtures.state(), new TypeReference<>() {});
        seedAggregates();
    }

    Map<String,Object> account(String id) {
        if (postgres && !DemoAccounts.APPOINTMENT_FAMILY_ID.equals(id)) {
            var people = jdbc.query("SELECT id,name,role,label,student_id,group_id FROM accounts WHERE id=?",
                (rs,row) -> {
                    Map<String,Object> person = new LinkedHashMap<>();
                    person.put("id", rs.getString("id"));
                    person.put("name", rs.getString("name"));
                    person.put("role", rs.getString("role"));
                    person.put("label", rs.getString("label"));
                    person.put("studentId", rs.getString("student_id"));
                    person.put("group", rs.getString("group_id"));
                    return person;
                }, id);
            if (!people.isEmpty()) return people.getFirst();
        }
        return ApiController.actor(id);
    }

    private void seedAggregates() {
        Map<String,Object> fixture = Fixtures.state();
        for (String module : List.of("academic","lms","family","erp","workspace","profile")) {
            String payload = writeJson(fixture.get(module));
            if (postgres) jdbc.update("INSERT INTO module_state(module,revision,payload) VALUES(?,0,?::jsonb) ON CONFLICT(module) DO NOTHING", module, payload);
            else if (jdbc.queryForObject("SELECT COUNT(*) FROM module_state WHERE module=?", Integer.class, module) == 0)
                jdbc.update("INSERT INTO module_state(module,revision,payload) VALUES(?,0,?)", module, payload);
        }
    }

    private void refreshState(boolean lock) {
        if (lock) jdbc.query("SELECT module FROM module_state ORDER BY module FOR UPDATE", rs -> {});
        Map<String,Object> fresh = new LinkedHashMap<>();
        fresh.put("version",1); fresh.put("currentUserId",null); fresh.put("alerts",new ArrayList<>()); fresh.put("counters",new LinkedHashMap<>());
        String payloadColumn = postgres ? "payload::text" : "payload";
        jdbc.query("SELECT module,"+payloadColumn+" AS payload FROM module_state", rs -> {
            String module=rs.getString("module");
            if ("demo_policy".equals(module)) return;
            try { fresh.put(module, mapper.readValue(rs.getString("payload"), new TypeReference<Map<String,Object>>() {})); }
            catch (Exception ex) { throw new IllegalStateException("Stored module state is invalid: "+module,ex); }
        });
        state=fresh;
    }

    static void validateFields(String action,Map<String,Object> input) {
        Map<String,Set<String>> fields=Map.ofEntries(
            Map.entry("academic-attendance",Set.of("centerId","group","sessionId","studentId","status","date")),
            Map.entry("academic-close",Set.of("sessionId","id","covered","homework","incident","group","centerId","date","progress","note")),
            Map.entry(ClassClosure.PROGRESS,Set.of("centerId","group","sessionId","date","progress","note","homework")),
            Map.entry(ClassClosure.REOPEN,Set.of("centerId","group","sessionId","date")),
            Map.entry(AcademicClassSession.START,Set.of("centerId","group","sessionId","date")),
            Map.entry(AcademicClassSession.CONFIRM,Set.of("centerId","group","sessionId","date","marks")),
            Map.entry(StudentIncidentDraft.ACTION,Set.of("centerId","group","sessionId","date","category","type","severity","studentIds","description","measures")),
            Map.entry(ClassDisruptionDraft.ACTION,Set.of("centerId","group","sessionId","date","category","description")),
            Map.entry("family-attendance-grant", GRANT_FIELDS),Map.entry("family-attendance-revoke", GRANT_FIELDS),
            Map.entry("family-homework-grant", GRANT_FIELDS),Map.entry("family-homework-revoke", GRANT_FIELDS),
            Map.entry("academic-assign",Set.of("sessionId","teacherId")),Map.entry("academic-day-close",Set.of("group")),
            Map.entry(CoverageOffer.ACTION, Set.of("sessionId","proposalId","teacherId")),
            Map.entry(CoverageOffer.RESPOND, Set.of("offerId","decision")),
            Map.entry("lms-submit",Set.of("activityId","text")),Map.entry("lms-create-activity",Set.of("courseId","title","instructions","due")),
            Map.entry("lms-feedback",Set.of("id","submissionId","feedback","mark")),Map.entry("lms-plan-submit",Set.of("id","planId")),
            Map.entry("family-appointment",Set.of("slotId","title","description","familyId")),Map.entry("family-message",Set.of("message","threadId","studentId")),
            Map.entry("family-contact",Set.of("email","phone")),Map.entry("family-accept-time",Set.of("id")),
            Map.entry("family-response-period",Set.of("hours")),Map.entry("family-tutor-confirm",Set.of("id")),
            Map.entry("family-tutor-propose",Set.of("id","slotId")),Map.entry("erp-supplier",Set.of("name","email")),
            Map.entry("erp-order",Set.of("supplierId","itemId","quantity")),Map.entry("erp-receive",Set.of("id")),
            Map.entry("profile-update",ProfileData.EDITABLE));
        Set<String> allowed=fields.get(action);
        if(allowed==null) throw error(HttpStatus.NOT_FOUND,"Acción desconocida","unknown_action");
        if(input.size()>32||!allowed.containsAll(input.keySet())) throw error(HttpStatus.BAD_REQUEST,"Campos no permitidos en el comando","invalid_fields");
    }

    private String hash(String value) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
        catch (Exception ex) { throw new IllegalStateException("SHA-256 unavailable",ex); }
    }

    private String writeJson(Object value) {
        try { return mapper.writeValueAsString(value); }
        catch (Exception ex) { throw new IllegalStateException("Cannot serialize module state",ex); }
    }

    private void persistState(String action) {
        // A profile edit must not rewrite unrelated domain data or increment its revisions.
        List<String> modules = switch (action) {
            case "profile-update" -> List.of("profile");
            case "academic-attendance", AcademicClassSession.CONFIRM -> List.of("academic", "family");
            case "academic-close", ClassClosure.PROGRESS, ClassClosure.REOPEN, CoverageOffer.ACTION, CoverageOffer.RESPOND,
                 AcademicClassSession.START, ClassDisruptionDraft.ACTION, StudentIncidentDraft.ACTION -> List.of("academic");
            case "family-attendance-grant", "family-attendance-revoke", "family-homework-grant",
                 "family-homework-revoke", "family-appointment",
                 "family-tutor-confirm", "family-tutor-propose", "family-accept-time" -> List.of("family");
            default -> List.of("academic","lms","family","erp");
        };
        for (String module : modules) {
            String cast = postgres ? "?::jsonb" : "?";
            jdbc.update("UPDATE module_state SET payload="+cast+", revision=revision+1 WHERE module=?", writeJson(state.get(module)), module);
        }
    }

    public synchronized Map<String,Object> snapshot(String actor) {
        return snapshot(actor, false);
    }

    synchronized Map<String,Object> snapshot(String actor, boolean demoAppointments) {
        return snapshot(actor, demoAppointments, false);
    }

    @SuppressWarnings("unchecked")
    synchronized Map<String,Object> snapshot(String actor, boolean demoAppointments, boolean signedDemo) {
        if (DemoAccounts.APPOINTMENT_FAMILY_ID.equals(actor)) {
            if (!demoAppointments) throw denied(actor, "appointments_bootstrap");
            refreshState(false);
            return Map.of("family", FamilyAppointments.view(map(state.get("family")), actor, true, Clock.systemUTC()));
        }
        refreshState(false);
        Map<String,Object> copy = mapper.convertValue(state, new TypeReference<>() {});
        Map<String,Object> person = account(actor);
        copy.put("currentUserId", actor);
        String role = (String) person.get("role");
        Map<String,Object> academic = map(copy.get("academic"));
        academic.remove(CoverageOffer.STORE); // An authorized offer projection is a separate increment.
        var ownDrafts = new IdentityHashMap<Map<String,Object>,Map<String,Object>>();
        boolean demoAssignee = classActor(actor,role,signedDemo);
        var sessionRows = list(academic.get("sessions")).stream().map(ReviewState::map).toList();
        for (var session : sessionRows) {
            session.remove("startClassAvailable");
            session.remove(ClassDisruptionDraft.VIEW);
            Object stored = session.remove(ClassDisruptionDraft.STORE);
            session.remove(StudentIncidentDraft.VIEW);
            Object incidents = session.remove(StudentIncidentDraft.STORE);
            Object progress = session.remove(ClassClosure.STORE);
            if ((stored != null || incidents != null || progress != null) && demoAssignee
                    && session.get("id") instanceof String id
                    && AttendanceSessionDate.parse(session.get("date")).filter(date ->
                        classOccurrence(sessionRows,actor,id,date) == session).isPresent()
                    && AcademicClassSession.confirmedRoster(session,map(copy.get("workspace")),GROUP)) {
                var drafts = ClassDisruptionDraft.own(stored,actor);
                var roster = AcademicClassSession.roster(session,map(copy.get("workspace")),GROUP);
                var individual = StudentIncidentDraft.own(incidents,actor,roster.keySet());
                var views = new LinkedHashMap<String,Object>();
                ClassClosure.project(views, progress, actor, Boolean.TRUE.equals(session.get("closed")), drafts, individual);
                if (Boolean.FALSE.equals(session.get("closed"))) {
                    if (!drafts.isEmpty()) views.put(ClassDisruptionDraft.VIEW,drafts);
                    if (!individual.isEmpty()) views.put(StudentIncidentDraft.VIEW,individual);
                }
                ownDrafts.put(session,views);
            }
        }
        Map<String,Object> lms = map(copy.get("lms"));
        Map<String,Object> storedFamily = map(copy.get("family"));
        Map<String,Object> storedWorkspace = map(copy.get("workspace"));
        Map<String,Object> workspace = WorkspaceData.project(storedWorkspace, academic, lms, actor, person);
        copy.put("workspace", workspace);
        copy.put("profile", ProfileData.own(map(copy.get("profile")), actor, person.get("name")));
        boolean read = allowed(Grant.ATTENDANCE, actor, CENTER, GROUP, "s1");
        boolean manage = actor.equals("u-director");
        boolean homeworkManage = signedDemo && manage && role.equals("director");
        boolean homeworkRead = signedDemo && role.equals("family") && actor.equals("u-family")
                && currentFamilyLink() && allowed(Grant.HOMEWORK, actor, CENTER, GROUP, "s1");
        Map<String,Object> family = new LinkedHashMap<>();
        for (String key : List.of("grades","timetable","daySummary","threads","messages","appointments","slots"))
            family.put(key, List.of());
        family.put("contacts", Map.of());
        family.put("responseHours", storedFamily.get("responseHours"));
        copy.put("family", family);
        if (role.equals("family")) {
            Map<String,Object> contacts = map(storedFamily.get("contacts"));
            if (contacts.containsKey(actor)) family.put("contacts", Map.of(actor, contacts.get(actor)));
            family.put("attendance", read ? attendanceRows("s1") : List.of());
            if (homeworkRead) family.put("daySummary",
                    FamilyClassSummary.published(sessionRows, storedWorkspace, GROUP, "s1"));
            copy.put("academic", personalAcademic(List.of()));
            copy.put("lms",emptyLms());
        } else if (role.equals("student")) {
            Object studentId = person.get("studentId");
            copy.put("academic", personalAcademic(list(academic.get("grades")).stream().map(ReviewState::map)
                .filter(row -> visiblePersonalRow(row, person.get("group")) && Objects.equals(studentId,row.get("studentId"))).toList()));
            projectStudentLms(lms, studentId, person.get("group"));
        } else if (Set.of("teacher","tutor").contains(role)) {
            Object group = person.get("group");
            copy.put("academic", teachingAcademic(academic, workspace, actor, group, role.equals("tutor"),
                signedDemo ? storedWorkspace : null, demoAssignee, ownDrafts));
            lms.put("courses", new ArrayList<>(list(workspace.get("courses"))));
            if (role.equals("tutor") && GROUP.equals(group)) {
                family.put("appointments",list(storedFamily.get("appointments")).stream().map(ReviewState::map)
                    .filter(row -> WorkspaceData.inDemoGroup(row,group)).toList());
                family.put("slots",list(storedFamily.get("slots")).stream().map(ReviewState::map)
                    .filter(row -> visiblePersonalRow(row,group)).toList());
            }
        }
        if (actor.startsWith("staff-")) {
            copy.put("academic", personalAcademic(List.of()));
            copy.put("lms", emptyLms());
            copy.put("erp", emptyErp());
            return copy;
        }
        boolean appointments = FamilyAppointments.allowed(actor, demoAppointments);
        if (appointments) family.putAll(FamilyAppointments.view(storedFamily, actor, demoAppointments, Clock.systemUTC()));
        if (manage) family.put("attendanceGrants", List.of(grantView(Grant.ATTENDANCE)));
        if (homeworkManage) family.put("homeworkGrants",
                currentFamilyLink() ? List.of(homeworkGrantView(storedWorkspace)) : List.of());
        copy.put("capabilities", Map.of("attendanceGrants",manage,"familyAttendanceManage",manage,"familyAttendanceRead",read,
            "familyHomeworkManage",homeworkManage,"familyHomeworkRead",homeworkRead,
            "directMinorChat",false,"exceptionalConversationAccess",false,"aiP2",false,"familyAppointments",appointments));
        if (!Set.of("admin","director","head").contains(role)) copy.put("erp", emptyErp());
        if (Set.of("teacher","tutor","head","director").contains(role)) {
            if (Set.of("teacher","tutor").contains(role)) for (String key : List.of("materials","activities","submissions","plans"))
                list(lms.get(key)).removeIf(row -> !visiblePersonalRow(map(row),person.get("group")));
            filterTeachingLms(lms, actor, role);
            if (Set.of("teacher","tutor").contains(role)) {
                Set<Object> pupils = new HashSet<>();
                for (Object pupil : list(workspace.get("students"))) pupils.add(map(pupil).get("id"));
                list(lms.get("submissions")).removeIf(row -> !pupils.contains(map(row).get("studentId")));
            }
        }
        if (!Set.of("teacher","tutor","head","director","student","family").contains(role)) copy.put("lms", emptyLms());
        for (Object session : list(academic.get("sessions"))) map(session).remove(AcademicClassSession.STATE);
        return copy;
    }

    public synchronized Map<String,Object> execute(String action, Map<String,Object> input, String actor, UUID commandId) {
        return execute(action, input, actor, commandId, false);
    }

    synchronized Map<String,Object> execute(String action, Map<String,Object> input, String actor, UUID commandId,
                                           boolean demoAppointments) {
        return execute(action, input, actor, commandId, demoAppointments, false);
    }

    synchronized Map<String,Object> execute(String action, Map<String,Object> input, String actor, UUID commandId,
                                           boolean demoAppointments, boolean signedDemo) {
        boolean appointment = FamilyAppointments.handles(action);
        if (DemoAccounts.APPOINTMENT_FAMILY_ID.equals(actor) && (!demoAppointments || !appointment)) throw denied(actor, action);
        return transactions.execute(status -> {
            validateFields(action,input);
            refreshState(true);
            String role = (String) ApiController.actor(actor).get("role");
            boolean grant = GRANT_ACTIONS.contains(action);
            if (appointment && !FamilyAppointments.allowed(actor, demoAppointments)) throw denied(actor, action);
            if (action.equals("family-message") || (role.equals("family") && action.startsWith("family-")
                    && !action.equals("family-contact") && !appointment)) throw denied(actor, action);
            Map<String,Object> owned = action.equals("academic-attendance") ? attendanceScope(input, actor, role) : null;
            boolean scopedClose = action.equals("academic-close") && (input.containsKey("centerId")
                || input.containsKey("date") || input.containsKey("group"));
            Map<String,Object> classSession = AcademicClassSession.handles(action) || scopedClose
                ? classScope(action,input,actor,role,signedDemo) : null;
            Map<String,Object> coverage = CoverageOffer.ACTION.equals(action) ? coverageScope(input, actor, role) : null;
            CoverageResponse answer = CoverageOffer.RESPOND.equals(action) ? coverageResponseScope(input, actor) : null;
            if (grant) {
                grantScope(input, actor, action);
                if (action.startsWith("family-homework-") && (!signedDemo || !currentFamilyLink()))
                    throw denied(actor, action);
            }
            String bodyHash = hash(writeJson(new TreeMap<>(input)));
            List<String> receipts = jdbc.query("SELECT body_hash FROM command_receipts WHERE actor_id=? AND action=? AND command_id=?",
                (rs,row) -> rs.getString(1), actor, action, commandId);
            if (!receipts.isEmpty()) {
                // Accept the prior insertion-ordered digest too; never deserialize an old response.
                if (!receipts.get(0).equals(bodyHash) && !receipts.get(0).equals(hash(writeJson(input))))
                    throw error(HttpStatus.CONFLICT,"Clave de comando reutilizada con otro contenido","idempotency_conflict");
                return snapshot(actor, demoAppointments, signedDemo);
            }
            switch (action) {
                case "academic-attendance" -> {
                    checkAttendanceDay(owned, input);
                    attendance(input, actor, commandId, owned);
                }
                case AcademicClassSession.START, AcademicClassSession.CONFIRM ->
                    classAttendance(action,input,actor,commandId,classSession);
                case ClassDisruptionDraft.ACTION, StudentIncidentDraft.ACTION -> {
                    requireOpenClass(classSession);
                    if (!AcademicClassSession.confirmedRoster(classSession,map(state.get("workspace")),GROUP))
                        throw error(HttpStatus.CONFLICT,"Completa la asistencia antes de continuar","roll_call_pending");
                    if (StudentIncidentDraft.ACTION.equals(action)) {
                        var roster = AcademicClassSession.roster(classSession,map(state.get("workspace")),GROUP);
                        StudentIncidentDraft.append(classSession,input,actor,commandId,roster.keySet());
                    } else ClassDisruptionDraft.append(classSession,input,actor);
                }
                case "family-attendance-grant", "family-attendance-revoke" ->
                    changeGrant(Grant.ATTENDANCE, input, actor, commandId, action.equals("family-attendance-grant"));
                case "family-homework-grant", "family-homework-revoke" ->
                    changeGrant(Grant.HOMEWORK, input, actor, commandId, action.equals("family-homework-grant"));
                case ClassClosure.PROGRESS, ClassClosure.REOPEN -> {
                    requireConfirmedRoster(classSession);
                    if (ClassClosure.REOPEN.equals(action)) ClassClosure.reopen(classSession, actor);
                    else {
                        requireOpenClass(classSession);
                        ClassClosure.save(classSession, input, actor, false);
                    }
                }
                case "academic-close" -> close(input, actor, role, classSession, signedDemo);
                case "academic-assign" -> assign(input, actor, role);
                case CoverageOffer.ACTION -> offerCoverage(coverage,input);
                case CoverageOffer.RESPOND -> respondToCoverage(answer, str(input,"decision"));
                case "academic-day-close" -> dayClose(input, actor, role);
                case "lms-submit" -> submit(input, actor, role);
                case "lms-create-activity" -> createActivity(input, actor, role);
                case "lms-feedback" -> feedback(input, actor, role);
                case "lms-plan-submit" -> planSubmit(input, actor, role);
                case "family-appointment", "family-tutor-confirm", "family-tutor-propose", "family-accept-time" ->
                    FamilyAppointments.execute(map(state.get("family")), action, input, actor, demoAppointments, Clock.systemUTC());
                case "family-message" -> message(input, actor, role);
                case "family-contact" -> contact(input, actor, role);
                case "family-response-period" -> responsePeriod(input, actor, role);
                case "erp-supplier" -> supplier(input, role);
                case "erp-order" -> order(input, role);
                case "erp-receive" -> receive(input, role);
                case "profile-update" -> ProfileData.update(map(state.get("profile")), input, actor);
                default -> throw error(HttpStatus.NOT_FOUND, "Acción desconocida", "unknown_action");
            }
            persistState(action);
            Map<String,Object> response=snapshot(actor, demoAppointments, signedDemo);
            String receiptCast=postgres?"?::jsonb":"?";
            jdbc.update("INSERT INTO command_receipts(actor_id,action,command_id,body_hash,response) VALUES(?,?,?,?,"+receiptCast+")",actor,action,commandId,bodyHash,"{}");
            return response;
        });
    }

    // P0 requires an isolated, single-center fixture. Do not mix sessions from other centers.
    private static final String CENTER = "demo-campus", GROUP = "3A";
    private enum Grant {
        ATTENDANCE("C04", "family-attendance-grant"), HOMEWORK("C06", "family-homework-grant");
        final String category;
        final String resource;
        Grant(String category, String resource) { this.category = category; this.resource = resource; }
        String key(String suffix) { return category.toLowerCase(Locale.ROOT) + suffix; }
    }

    private static final Set<String> GRANT_ACTIONS = Set.of("family-attendance-grant", "family-attendance-revoke",
            "family-homework-grant", "family-homework-revoke");
    private static final Set<String> GRANT_FIELDS = Set.of("centerId", "group", "familyId", "studentId", "version");
    private static final org.slf4j.Logger AUDIT = org.slf4j.LoggerFactory.getLogger(ReviewState.class);

    // Only the existing synthetic pair is eligible, never a client claim or a real legal verification.
    private static boolean verified(String family,String student,String center,String group) {
        return "u-family".equals(family) && "s1".equals(student) && CENTER.equals(center) && GROUP.equals(group);
    }

    private static ApiException denied(String actor,String action) {
        AUDIT.warn("demo_authorization_denied actor={} action={}", actor, action);
        return new ApiException(HttpStatus.FORBIDDEN,"Acceso no autorizado","forbidden");
    }

    private List<Object> ledger(String key,boolean create) {
        Map<String,Object> family = map(state.get("family"));
        return create ? list(family.computeIfAbsent(key, k -> new ArrayList<>())) : list(family.getOrDefault(key,List.of()));
    }

    private boolean currentFamilyLink() {
        if (!postgres) {
            var linked = account("u-family");
            return "family".equals(linked.get("role")) && "s1".equals(linked.get("studentId"))
                    && GROUP.equals(linked.get("group"));
        }
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM accounts WHERE id='u-family' AND role='family'
                    AND student_id='s1' AND group_id=?)
                """, Boolean.class, GROUP));
    }

    private Map<String,Object> grant(Grant kind,String family,String student,String center,String group) {
        return ledger(kind.key("Grants"),false).stream().map(ReviewState::map).filter(g -> family.equals(g.get("familyId"))
            && student.equals(g.get("studentId")) && center.equals(g.get("centerId")) && group.equals(g.get("group"))
            && kind.category.equals(g.get("category"))).findFirst().orElse(Map.of());
    }

    private boolean allowed(Grant kind,String family,String center,String group,String student) {
        if (!verified(family,student,center,group)) return false;
        Map<String,Object> row = grant(kind,family,student,center,group);
        if (!Boolean.TRUE.equals(row.get("active"))) return false;
        Instant now = Instant.now();
        return !now.isBefore(Instant.parse((String)row.get("from"))) && now.isBefore(Instant.parse((String)row.get("until")));
    }

    private Map<String,Object> grantView(Grant kind) {
        var row = grant(kind,"u-family","s1",CENTER,GROUP);
        boolean active = allowed(kind,"u-family",CENTER,GROUP,"s1");
        return Map.of("familyId","u-family","studentId","s1","centerId",CENTER,"groupId",GROUP,"group",GROUP,
            "category",kind.category,"version",row.getOrDefault("version",0),"active",active,"granted",active);
    }

    private Map<String,Object> homeworkGrantView(Map<String,Object> workspace) {
        var view = new LinkedHashMap<>(grantView(Grant.HOMEWORK));
        if (account("u-family").get("name") instanceof String name) view.put("familyLabel", name);
        list(workspace.get("students")).stream().map(ReviewState::map)
                .filter(row -> "s1".equals(row.get("id")) && WorkspaceData.inDemoGroup(row,GROUP))
                .map(row -> row.get("name")).filter(String.class::isInstance)
                .findFirst().ifPresent(name -> view.put("studentLabel", name));
        return view;
    }

    private void grantScope(Map<String,Object> in,String actor,String action) {
        String center=str(in,"centerId"), group=str(in,"group"), family=str(in,"familyId"), student=str(in,"studentId");
        if (!(in.get("version") instanceof Integer v) || v < 0)
            throw error(HttpStatus.BAD_REQUEST,"Versión no válida","invalid_version");
        if (!actor.equals("u-director") || !verified(family,student,center,group)) throw denied(actor,action);
    }

    private void changeGrant(Grant kind,Map<String,Object> in,String actor,UUID commandId,boolean enable) {
        var old = grant(kind,str(in,"familyId"),str(in,"studentId"),str(in,"centerId"),str(in,"group"));
        int version = ((Number)old.getOrDefault("version",0)).intValue();
        if (!Objects.equals(in.get("version"),version) || (!enable && !Boolean.TRUE.equals(old.get("active"))))
            throw error(HttpStatus.CONFLICT,"La autorización ha cambiado o no está activa","grant_conflict");
        Instant now = Instant.now();
        var row = new LinkedHashMap<>(in);
        row.put("category",kind.category); row.put("version",version+1); row.put("active",enable);
        row.put("from",enable ? now.toString() : old.get("from"));
        row.put("until",enable ? now.plus(java.time.Duration.ofDays(30)).toString() : old.get("until"));
        var grants=ledger(kind.key("Grants"),true);
        if (!old.isEmpty()) grants.remove(old);
        grants.add(row);
        ledger(kind.key("Audit"),true).add(Map.of("commandId",commandId.toString(),"actor",actor,"at",now.toString(),
            "action",enable ? "grant" : "revoke","before",old,"after",row,"result","SUCCESS",
            "resource",Map.of("type",kind.resource,"centerId",row.get("centerId"),"group",row.get("group"),
                "familyId",row.get("familyId"),"studentId",row.get("studentId"),"category",row.get("category"))));
    }

    public synchronized List<Map<String,Object>> familyAttendance(String actor,String center,String group,String student) {
        for (String value : List.of(center,group,student)) if (value.isBlank() || value.length()>200)
            throw error(HttpStatus.BAD_REQUEST,"Ámbito no válido","invalid_field");
        refreshState(false);
        if (!allowed(Grant.ATTENDANCE,actor,center,group,student)) throw denied(actor,"family_attendance_read");
        return attendanceRows(student);
    }

    private List<Map<String,Object>> sessions() {
        return list(map(state.get("academic")).get("sessions")).stream().map(ReviewState::map).toList();
    }

    private List<Map<String,Object>> attendanceRows(String student) {
        return sessions().stream().flatMap(s -> AttendanceSessionDate.from(s).stream().flatMap(date -> list(s.get("attendance"))
            .stream().map(ReviewState::map).filter(a -> student.equals(a.get("studentId")))
            .filter(a -> Boolean.TRUE.equals(a.get("recorded")) || bool(s,"closed"))
            .map(a -> Map.of("sessionId",s.get("id"),"date",date.toString(),"subject",s.get("subject"),"status",a.get("status"))))).toList();
    }

    private Map<String,Object> attendanceScope(Map<String,Object> in,String actor,String role) {
        String center=str(in,"centerId"), group=str(in,"group"), sessionId=str(in,"sessionId");
        String studentId = str(in,"studentId");
        if (!CommandRules.validAttendance(str(in,"status")))
            throw error(HttpStatus.BAD_REQUEST,"Estado de asistencia no válido","invalid_status");
        if (!Set.of("teacher","tutor").contains(role) || !CENTER.equals(center) || !GROUP.equals(group)
                || !group.equals(ApiController.actor(actor).get("group"))) throw denied(actor,"academic_attendance_write");
        return sessions().stream().filter(s -> group.equals(s.get("group")) && actor.equals(s.get("teacherId")))
            .filter(s -> sessionId.equals(s.get("id")) && center.equals(s.getOrDefault("centerId", CENTER)))
            .filter(s -> list(s.get("attendance")).stream().map(ReviewState::map)
                .anyMatch(row -> studentId.equals(row.get("studentId"))))
            .findFirst().orElseThrow(() -> denied(actor,"academic_attendance_write"));
    }

    private static void checkAttendanceDay(Map<String,Object> session, Map<String,Object> input) {
        // Preserve the established closed-session error and the earlier idempotent replay path.
        if (bool(session,"closed")) return;
        boolean explicitDate=input.containsKey("date");
        LocalDate expected=explicitDate ? AttendanceSessionDate.parse(input.get("date")).orElseThrow(() ->
            error(HttpStatus.BAD_REQUEST,"Fecha de asistencia no válida","invalid_attendance_date"))
            : AttendanceSessionDate.operatingDay();
        LocalDate day=AttendanceSessionDate.from(session).orElseThrow(() ->
            error(HttpStatus.CONFLICT,"Fecha de sesión no disponible","session_date_unavailable"));
        if (!expected.equals(day))
            throw error(HttpStatus.CONFLICT,explicitDate ? "La fecha de asistencia no coincide con la sesión"
                : "La sesión no pertenece a la fecha operativa","session_date_mismatch");
    }

    private static boolean classActor(String actor, String role, boolean signedDemo) {
        return signedDemo && Set.of("teacher","tutor").contains(role) && GROUP.equals(ApiController.actor(actor).get("group"));
    }

    private Map<String,Object> classScope(String action, Map<String,Object> input, String actor, String role, boolean signedDemo) {
        if (!classActor(actor,role,signedDemo) || !CENTER.equals(input.get("centerId"))
                || !GROUP.equals(input.get("group"))) throw denied(actor,action);
        String id = str(input,"sessionId");
        var date = AttendanceSessionDate.parse(input.get("date")).orElseThrow(() ->
            error(HttpStatus.BAD_REQUEST,"Fecha de sesión no válida","invalid_session_date"));
        var session = classOccurrence(sessions(),actor,id,date);
        if (session == null) throw denied(actor,action);
        return session;
    }

    private static Map<String,Object> classOccurrence(List<Map<String,Object>> sessions, String actor, String id, LocalDate date) {
        var matching = sessions.stream().filter(row -> id.equals(row.get("id")) && WorkspaceData.inDemoGroup(row,GROUP)).toList();
        if (matching.size()!=1) return null;
        var session = matching.getFirst();
        return actor.equals(session.get("teacherId")) && AcademicClassSession.fixtureDate(session)
            && date.toString().equals(session.get("date")) ? session : null;
    }

    private static void requireOpenClass(Map<String,Object> session) {
        if (!Boolean.FALSE.equals(session.get("closed"))) throw error(HttpStatus.CONFLICT,"La sesión está cerrada","session_closed");
    }

    static void checkClassPhase(Map<String,Object> session, boolean start) {
        requireOpenClass(session);
        Object phase = session.get(AcademicClassSession.STATE);
        if (start && phase!=null) throw error(HttpStatus.CONFLICT,"La clase ya ha empezado","class_already_started");
        if (!start && AcademicClassSession.CONFIRMED.equals(phase))
            throw error(HttpStatus.CONFLICT,"La asistencia ya está confirmada","roll_call_confirmed");
        if (!start && !AcademicClassSession.PENDING.equals(phase))
            throw error(HttpStatus.CONFLICT,"La clase no ha empezado","roll_call_not_started");
    }

    private static Map<String,Map<String,Object>> classRoster(Map<String,Object> session, Map<String,Object> workspace) {
        var roster = AcademicClassSession.roster(session,workspace,GROUP);
        if (roster.isEmpty()) throw error(HttpStatus.CONFLICT,"La lista completa no está disponible","roster_unavailable");
        if (roster.values().stream().anyMatch(row -> Boolean.TRUE.equals(row.get("recorded"))))
            throw error(HttpStatus.CONFLICT,"La sesión ya tiene asistencia registrada","attendance_already_recorded");
        return roster;
    }

    private static boolean startClassAvailable(List<Map<String,Object>> sessions, Map<String,Object> row,
                                               Map<String,Object> workspace, String actor) {
        // Use the stored explicit date, not the legacy date fallback used for display.
        var date = AttendanceSessionDate.parse(row.get("date"));
        if (!(row.get("id") instanceof String id) || date.isEmpty()
                || classOccurrence(sessions,actor,id,date.get()) != row) return false;
        try {
            checkClassPhase(row,true);
            classRoster(row,workspace);
            return true;
        } catch (ApiException unavailable) {
            return false;
        }
    }

    private void classAttendance(String action, Map<String,Object> input, String actor, UUID commandId, Map<String,Object> session) {
        boolean start = AcademicClassSession.START.equals(action);
        checkClassPhase(session,start);
        var roster = classRoster(session,map(state.get("workspace")));
        if (start) {
            session.put(AcademicClassSession.STATE,AcademicClassSession.PENDING);
            return;
        }
        var marks = AcademicClassSession.marks(input.get("marks"),roster.keySet());
        if (marks.isEmpty()) throw error(HttpStatus.BAD_REQUEST,"Marca la lista completa con P, F, R o S","invalid_roll_call");
        marks.forEach((id,status) -> recordAttendance(roster.get(id),status,actor,commandId,session));
        session.put(AcademicClassSession.STATE,AcademicClassSession.CONFIRMED);
    }

    private void attendance(Map<String,Object> in,String actor,UUID commandId,Map<String,Object> s) {
        var row = list(s.get("attendance")).stream().map(ReviewState::map)
            .filter(a -> Objects.equals(a.get("studentId"),in.get("studentId"))).findFirst()
            .orElseThrow(() -> denied(actor,"academic_attendance_write"));
        if (bool(s,"closed")) throw error(HttpStatus.CONFLICT,"La sesión está cerrada","session_closed");
        if (s.containsKey(AcademicClassSession.STATE))
            throw error(HttpStatus.CONFLICT,"La sesión usa la lista completa de asistencia","roll_call_managed");
        recordAttendance(row,str(in,"status"),actor,commandId,s);
    }

    private void recordAttendance(Map<String,Object> row,String status,String actor,UUID commandId,Map<String,Object> s) {
        Object before=row.get("status");
        row.put("status",status); row.put("recorded",true);
        ledger("c04Audit",true).add(Map.of("commandId",commandId.toString(),"actor",actor,"at",Instant.now().toString(),
            "action","attendance","sessionId",s.get("id"),"studentId",row.get("studentId"),"before",before,"after",status,
            "result","SUCCESS","resource",Map.of("type","session-attendance","sessionId",s.get("id"),"studentId",row.get("studentId"))));
    }
    private void close(Map<String,Object> input, String actor, String role, Map<String,Object> scoped, boolean signedDemo) {
        var row = scoped != null ? scoped : session(str(input, input.containsKey("sessionId") ? "sessionId" : "id"));
        require(Set.of("teacher","tutor").contains(role) && actor.equals(row.get("teacherId"))
            && !bool(row,"closed"), "forbidden");
        if (input.containsKey("progress") || input.containsKey("note") || row.containsKey(ClassClosure.STORE)) {
            if (scoped == null) throw denied(actor, "academic-close");
            requireConfirmedRoster(row);
        }
        ClassClosure.apply(row, input, signedDemo, actor);
    }

    private void requireConfirmedRoster(Map<String,Object> row) {
        if (!AcademicClassSession.confirmedRoster(row, map(state.get("workspace")), GROUP))
            throw error(HttpStatus.CONFLICT, "Completa la asistencia antes de continuar", "roll_call_pending");
    }

    boolean canIssueCoverage(String actor) {
        return Fixtures.COVERAGE_GRANT.head().equals(actor) && (!postgres || !StaffDirectory.departed(jdbc,actor))
            && "head".equals(account(actor).get("role"));
    }

    synchronized Map<String,Object> coverageBoard(String actor) {
        if (!canIssueCoverage(actor)) throw denied(actor,CoverageOffer.ACTION);
        var offers=issuedCoverageOffers(actor);
        var options=sessions().stream().filter(Fixtures.COVERAGE_GRANT::includes)
            .filter(s -> Boolean.FALSE.equals(s.get("closed")))
            .flatMap(session -> {
                try { return java.util.stream.Stream.of(demoPlan(session).view()); }
                catch (ApiException ex) {
                    if (!"coverage_slot_unavailable".equals(ex.code())) throw ex;
                    // El horario mal formado no debe ocultar el historial ni generar candidatos.
                    return java.util.stream.Stream.<Map<String,Object>>empty();
                }
            }).toList();
        return Map.of("offers",offers,"sessions",options);
    }

    private CoveragePlanner.Plan demoPlan(Map<String,Object> session) {
        var grant=Fixtures.COVERAGE_GRANT;
        var window=CoverageOffer.window(session);
        var slot=new CoveragePlanner.Slot(str(session,"id"),window.date(),window.start(),window.end(),
            str(session,"subject"),str(session,"group"),str(session,"room"),CoveragePlanner.DEFAULT,false);
        String person=grant.recipient();
        String preference=Fixtures.COVERAGE_DUTIES.get(slot.id());
        boolean assigned=person.equals(session.get("teacherId"));
        boolean pending=false;
        boolean eligible=preference!=null && canReceiveCoverage(person) && session.get("rollCall")==null
            && sessions().stream().filter(s -> person.equals(s.get("teacherId")))
                .noneMatch(s -> window.overlaps(CoverageOffer.window(s)));
        int day=0,week=0;
        var monday=slot.date().minusDays(slot.date().getDayOfWeek().getValue()-1L);
        java.time.LocalDateTime last=null;
        var accounted=new HashSet<String>();
        for (var offer:storedCoverageOffers().reversed()) {
            var actual=coverageSessionFor(offer,person);
            if (actual.isEmpty()) continue;
            boolean open="PENDING".equals(offer.get("status"));
            if ("ACCEPTED".equals(offer.get("status")) && (!person.equals(actual.get().get("teacherId"))
                    || !accounted.add(str(offer,"sessionId")))) continue;
            if (slot.id().equals(offer.get("sessionId"))) {
                if (open) pending=true;
                eligible=false;
            }
            if (!open && !"ACCEPTED".equals(offer.get("status"))) continue;
            var other=CoverageOffer.window(offer);
            if (window.overlaps(other)) eligible=false;
            int minutes=(int)java.time.Duration.between(other.start(),other.end()).toMinutes();
            if (other.date().equals(slot.date())) day+=minutes;
            if (!other.date().isBefore(monday) && other.date().isBefore(monday.plusDays(7))) week+=minutes;
            var time=other.date().atTime(other.start());
            if (!open && time.isBefore(slot.date().atTime(slot.start())) && (last==null || time.isAfter(last))) last=time;
        }
        var available=eligible ? List.of(new CoveragePlanner.Duty(person,1L,str(account(person),"name"),
            preference,day,week,last)) : List.<CoveragePlanner.Duty>of();
        return CoveragePlanner.rank(grant.center()+"/"+grant.head(),slot,available,pending,assigned);
    }

    private Map<String,Object> coverageScope(Map<String,Object> in,String actor,String role) {
        var grant=Fixtures.COVERAGE_GRANT;
        if (!"head".equals(role) || !canIssueCoverage(actor)) throw denied(actor,CoverageOffer.ACTION);
        String id=str(in,"sessionId");
        if (in.containsKey("teacherId")==in.containsKey("proposalId")
                || in.containsKey("teacherId") && !grant.recipient().equals(in.get("teacherId")))
            throw denied(actor,CoverageOffer.ACTION);
        return sessions().stream().filter(s -> id.equals(s.get("id")) && grant.includes(s)).findFirst()
            .orElseThrow(() -> denied(actor,CoverageOffer.ACTION));
    }

    private void offerCoverage(Map<String,Object> session,Map<String,Object> input) {
        var grant=Fixtures.COVERAGE_GRANT;
        if (!Boolean.FALSE.equals(session.get("closed")))
            throw error(HttpStatus.CONFLICT,"La sesión está cerrada","session_closed");
        String sessionId=str(session,"id"), recipient=grant.recipient();
        require(!recipient.equals(session.get("teacherId")),"coverage_already_assigned");
        var slot=CoverageOffer.window(session);
        require(sessions().stream().filter(other -> !sessionId.equals(other.get("id")) && recipient.equals(other.get("teacherId")))
            .noneMatch(other -> slot.overlaps(CoverageOffer.window(other))),"timetable_conflict");
        var academic=map(state.get("academic"));
        var offers=list(academic.computeIfAbsent(CoverageOffer.STORE, key -> new ArrayList<>()));
        for (Object value : offers) {
            var offer=map(value);
            if (!"PENDING".equals(offer.get("status"))) continue;
            require(!sessionId.equals(offer.get("sessionId")),"coverage_already_offered");
            if (recipient.equals(offer.get("recipientId"))) require(!slot.overlaps(CoverageOffer.window(offer)),"timetable_conflict");
        }
        var plan=demoPlan(session);
        if (input.containsKey("proposalId")) plan.selected(str(input,"proposalId"));
        // Compatibilidad con el antiguo cliente de demo solo para la opción calculada.
        if (plan.candidates().isEmpty() || !plan.candidates().getFirst().account().equals(recipient))
            throw error(HttpStatus.CONFLICT,"Horario de guardias no disponible","stale_proposal");
        UUID id=UUID.randomUUID();
        offers.add(Map.of("id",id.toString(),"sessionId",sessionId,"recipientId",recipient,"offeredBy",grant.head(),
            "centerId",grant.center(),"group",grant.group(),"date",slot.date().toString(),"time",session.get("time"),"status","PENDING"));
        var event=Map.of("eventId",id.toString(),"recipientId",recipient,"title","Solicitud de cobertura docente",
            "body",str(session,"subject")+" · "+slot.date()+" · "+session.get("time")+" · "+str(session,"room"));
        jdbc.update("INSERT INTO outbox(id,event_id,payload) VALUES(?,?,"+(postgres?"?::jsonb":"?")+")",id,id,writeJson(event));
    }

    private record CoverageResponse(Map<String,Object> offer, Map<String,Object> session) {}

    boolean canReceiveCoverage(String actor) {
        var grant=Fixtures.COVERAGE_GRANT;
        if (!grant.recipient().equals(actor) || (postgres && StaffDirectory.departed(jdbc, actor))) return false;
        var person=account(actor);
        return Set.of("teacher","tutor").contains(person.get("role")) && grant.group().equals(person.get("group"));
    }

    private void requireCoverageRecipient(String actor) {
        if (!canReceiveCoverage(actor)) throw denied(actor,CoverageOffer.RESPOND);
    }

    private List<Map<String,Object>> storedCoverageOffers() {
        return list(map(state.get("academic")).getOrDefault(CoverageOffer.STORE,List.of()))
            .stream().map(ReviewState::map).toList();
    }

    private Optional<Map<String,Object>> coverageSessionFor(Map<String,Object> offer,String actor) {
        var grant=Fixtures.COVERAGE_GRANT;
        if (!actor.equals(offer.get("recipientId")) || !grant.head().equals(offer.get("offeredBy"))
                || !grant.center().equals(offer.get("centerId")) || !grant.group().equals(offer.get("group"))
                || !(offer.get("sessionId") instanceof String sessionId)) return Optional.empty();
        return sessions().stream().filter(s -> sessionId.equals(s.get("id")) && grant.includes(s)).findFirst();
    }

    public synchronized List<Map<String,Object>> coverageOffers(String actor) {
        requireCoverageRecipient(actor);
        refreshState(false);
        return storedCoverageOffers().stream().filter(ReviewState::visibleCoverageStatus)
            .flatMap(offer -> coverageSessionFor(offer,actor).stream().map(session -> {
                Map<String,Object> view=new LinkedHashMap<>(coverageView(offer));
                for (String field : List.of("subject", "group", "room"))
                    if (session.get(field) instanceof String value) view.put(field,value);
                return view;
            })).toList();
    }

    public synchronized List<Map<String,Object>> issuedCoverageOffers(String actor) {
        var grant=Fixtures.COVERAGE_GRANT;
        if (!grant.head().equals(actor) || !"head".equals(ApiController.actor(actor).get("role")))
            throw denied(actor,"academic_coverage_issued_read");
        refreshState(false);
        var issued=storedCoverageOffers().stream().filter(o -> actor.equals(o.get("offeredBy")) && visibleCoverageStatus(o))
            .flatMap(o -> coverageSessionFor(o,grant.recipient()).stream().map(session -> {
                Map<String,Object> view=new LinkedHashMap<>(coverageView(o));
                var schedule=coverageSchedule(session,grant.recipient());
                view.put("schedule",schedule);
                if ("ACCEPTED".equals(o.get("status")) && Boolean.TRUE.equals(schedule.get("assignedToRecipient"))
                        && !"UNAVAILABLE".equals(schedule.get("status"))
                        && schedule.get("date").equals(o.get("date")) && schedule.get("time").equals(o.get("time"))) {
                    var teacher=ApiController.actor(grant.recipient());
                    if (Set.of("teacher","tutor").contains(teacher.get("role")) && grant.group().equals(teacher.get("group"))
                            && teacher.get("name") instanceof String name && !name.isBlank()
                            && session.get("subject") instanceof String subject && !subject.isBlank())
                        view.put("acceptance",Map.of("teacherName",name,"subject",subject));
                }
                return view;
            })).toList();
        // Offers are appended in issuance order. Keep history in that order, but let only
        // the latest eligible acceptance identify the current assignment for each exact slot.
        Set<List<Object>> currentOccurrences=new HashSet<>();
        for (var view : issued.reversed()) {
            if (view.containsKey("acceptance") && !currentOccurrences.add(List.of(view.get("sessionId"),view.get("date"),view.get("time"))))
                view.remove("acceptance");
        }
        return issued;
    }

    private static boolean visibleCoverageStatus(Map<String,Object> offer) {
        return offer.get("status") instanceof String status && ("PENDING".equals(status) || CoverageOffer.DECISIONS.contains(status));
    }

    private static Map<String,Object> coverageView(Map<String,Object> offer) {
        return Map.of("id",offer.get("id"),"sessionId",offer.get("sessionId"),"date",offer.get("date"),
            "time",offer.get("time"),"status",offer.get("status"));
    }

    private static Map<String,Object> coverageSchedule(Map<String,Object> session,String recipient) {
        boolean assigned=recipient.equals(session.get("teacherId"));
        if (session.get("closed") instanceof Boolean closed) {
            try {
                var slot=CoverageOffer.window(session);
                return Map.of("status",closed ? "CLOSED" : "OPEN","assignedToRecipient",assigned,
                    "date",slot.date().toString(),"time",session.get("time"));
            } catch (ApiException ex) {
                if (!"coverage_slot_unavailable".equals(ex.code())) throw ex;
            }
        }
        return Map.of("status","UNAVAILABLE","assignedToRecipient",assigned);
    }

    private CoverageResponse coverageResponseScope(Map<String,Object> in,String actor) {
        requireCoverageRecipient(actor);
        String id=str(in,"offerId");
        return storedCoverageOffers().stream().filter(o -> id.equals(o.get("id")))
            .flatMap(o -> coverageSessionFor(o,actor).stream().map(session -> new CoverageResponse(o,session)))
            .findFirst().orElseThrow(() -> denied(actor,CoverageOffer.RESPOND));
    }

    private void respondToCoverage(CoverageResponse answer,String decision) {
        require(CoverageOffer.DECISIONS.contains(decision),"invalid_coverage_decision");
        var offer=answer.offer(); var session=answer.session();
        require("PENDING".equals(offer.get("status")),"coverage_already_answered");
        if ("ACCEPTED".equals(decision)) {
            if (!Boolean.FALSE.equals(session.get("closed")))
                throw error(HttpStatus.CONFLICT,"La sesión está cerrada","session_closed");
            var slot=CoverageOffer.window(session);
            require(slot.equals(CoverageOffer.window(offer)),"coverage_session_changed");
            String recipient=str(offer,"recipientId"), sessionId=str(offer,"sessionId");
            require(!recipient.equals(session.get("teacherId")),"coverage_already_assigned");
            require(sessions().stream().filter(other -> !sessionId.equals(other.get("id")) && recipient.equals(other.get("teacherId")))
                .noneMatch(other -> slot.overlaps(CoverageOffer.window(other))),"timetable_conflict");
            session.put("teacherId",recipient);
        }
        UUID eventId=UUID.randomUUID();
        offer.put("status",decision);
        offer.put("responseEventId",eventId.toString());
        var event=Map.of("eventId",eventId.toString(),"recipientId",offer.get("offeredBy"),
            "title","ACCEPTED".equals(decision) ? "Cobertura aceptada" : "Cobertura rechazada",
            "body","Oferta "+offer.get("id")+" · "+str(session,"subject")+" · "+offer.get("date")+" · "+offer.get("time"));
        jdbc.update("INSERT INTO outbox(id,event_id,payload) VALUES(?,?,"+(postgres?"?::jsonb":"?")+")",eventId,eventId,writeJson(event));
    }

    private void assign(Map<String,Object> in,String actor,String role) {
        // La vía anterior solo permite a Jefatura devolver la clase de muestra a su titular.
        if (!"head".equals(role) || !canIssueCoverage(actor)) throw denied(actor,"academic-assign");
        var grant=Fixtures.COVERAGE_GRANT;
        Map<String,Object> s=session(str(in,"sessionId"));
        require(!bool(s,"closed"),"closed"); String target=str(in,"teacherId");
        if (!grant.includes(s) || !Fixtures.COVERAGE_DUTIES.containsKey(s.get("id"))
                || !grant.recipient().equals(s.get("teacherId")) || !"u-teacher".equals(target)
                || storedCoverageOffers().stream().noneMatch(o -> "ACCEPTED".equals(o.get("status"))
                    && coverageSessionFor(o,grant.recipient()).orElse(null)==s))
            throw denied(actor,"academic-assign");
        require(s.get("rollCall")==null,"class_started");
        var slot=CoverageOffer.window(s);
        require(sessions().stream().noneMatch(row -> target.equals(row.get("teacherId"))
                && slot.overlaps(CoverageOffer.window(row))),"timetable_conflict");
        s.put("teacherId",target);
        UUID eventId=UUID.randomUUID();
        Map<String,Object> event=Map.of("eventId",eventId.toString(),"recipientId",target,"title","Nueva asignación de clase","body",s.get("subject")+" · "+s.get("time")+" · "+s.get("room"));
        jdbc.update("INSERT INTO outbox(id,event_id,payload) VALUES(?,?,"+(postgres?"?::jsonb":"?")+")",UUID.randomUUID(),eventId,writeJson(event));
    }
    private void dayClose(Map<String,Object> in,String actor,String role) {
        Map<String,Object> p=ApiController.actor(actor); String group=in.containsKey("group")?str(in,"group"):(String)p.get("group");
        require(role.equals("tutor")&&Objects.equals(group,p.get("group")),"forbidden");
        List<Map<String,Object>> sessions=list(map(state.get("academic")).get("sessions")).stream().map(ReviewState::map).filter(s->Objects.equals(s.get("group"),group)).toList();
        require(!bool(map(state.get("academic")),"dayClosed"),"already_closed");
        require(!sessions.isEmpty()&&sessions.stream().allMatch(s->bool(s,"closed")),"sessions_open"); map(state.get("academic")).put("dayClosed",true);
    }
    private void submit(Map<String,Object> in,String actor,String role) {
        require(role.equals("student"),"forbidden"); String activity=str(in,"activityId"), text=CommandRules.text(in.get("text"),2000,"text");
        Map<String,Object> l=map(state.get("lms")); Map<String,Object> a=list(l.get("activities")).stream().map(ReviewState::map).filter(x->Objects.equals(x.get("id"),activity)).findFirst().orElseThrow(()->error(HttpStatus.NOT_FOUND,"Actividad no encontrada","not_found"));
        Map<String,Object> c=list(l.get("courses")).stream().map(ReviewState::map).filter(x->Objects.equals(x.get("id"),a.get("courseId"))).findFirst().orElseThrow();
        Object studentId = ApiController.actor(actor).get("studentId");
        require(list(c.get("students")).contains(studentId)&&LocalDate.parse((String)a.get("due")).compareTo(LocalDate.parse("2026-11-09"))>=0,"forbidden");
        List<Object> subs=list(l.get("submissions")); Map<String,Object> old=subs.stream().map(ReviewState::map).filter(s->Objects.equals(s.get("activityId"),activity)&&Objects.equals(s.get("studentId"),studentId)).findFirst().orElse(null);
        if(old==null){old=new LinkedHashMap<>();old.put("id","submission-"+UUID.randomUUID());old.put("activityId",activity);old.put("studentId",studentId);subs.add(old);} old.put("text",text);old.put("submittedAt","2026-11-09");old.put("feedback","");old.put("mark","");
    }
    private void createActivity(Map<String,Object> in,String actor,String role) {
        require(Set.of("teacher","tutor","head","director").contains(role),"forbidden"); Map<String,Object> l=map(state.get("lms"));
        Map<String,Object> c=list(l.get("courses")).stream().map(ReviewState::map).filter(x->Objects.equals(x.get("id"),in.get("courseId"))).findFirst().orElseThrow(()->error(HttpStatus.NOT_FOUND,"Curso no encontrado","not_found"));
        require(Objects.equals(c.get("teacherId"),actor)||Set.of("head","director").contains(role),"forbidden");
        String title=CommandRules.text(in.get("title"),100,"title"), instructions=CommandRules.text(in.get("instructions"),1000,"instructions"), due=str(in,"due");
        try { require(due.matches("2026-\\d{2}-\\d{2}")&&!LocalDate.parse(due).isBefore(LocalDate.parse("2026-11-09")),"invalid_date"); }
        catch(java.time.DateTimeException ex) { throw error(HttpStatus.BAD_REQUEST,"Fecha no válida","invalid_date"); }
        list(l.get("activities")).add(new LinkedHashMap<>(Map.of("id","activity-"+UUID.randomUUID(),"courseId",c.get("id"),"title",title,"instructions",instructions,"due",due,"teacherId",actor)));
    }
    private void feedback(Map<String,Object> in,String actor,String role) {
        require(Set.of("teacher","tutor","head","director").contains(role),"forbidden"); Map<String,Object> l=map(state.get("lms")); String id=str(in,in.containsKey("id")?"id":"submissionId");
        Map<String,Object> sub=list(l.get("submissions")).stream().map(ReviewState::map).filter(s->Objects.equals(s.get("id"),id)).findFirst().orElseThrow(()->error(HttpStatus.NOT_FOUND,"Entrega no encontrada","not_found"));
        Map<String,Object> activity=list(l.get("activities")).stream().map(ReviewState::map).filter(a->Objects.equals(a.get("id"),sub.get("activityId"))).findFirst().orElseThrow();
        Map<String,Object> course=list(l.get("courses")).stream().map(ReviewState::map).filter(c->Objects.equals(c.get("id"),activity.get("courseId"))).findFirst().orElseThrow();
        require(Objects.equals(course.get("teacherId"),actor)||Set.of("head","director").contains(role),"forbidden");
        Object feedbackValue=in.getOrDefault("feedback",""); require(feedbackValue instanceof String,"invalid_feedback");
        String fb=(String)feedbackValue; require(fb.length()<=1000,"invalid_feedback"); Object markValue=in.getOrDefault("mark","");
        String markText=String.valueOf(markValue).trim();
        if(!markText.isEmpty()) { try { double mark=Double.parseDouble(markText); require(CommandRules.validMark(mark),"invalid_mark"); } catch(NumberFormatException ex) { throw error(HttpStatus.BAD_REQUEST,"Calificación no válida","invalid_mark"); } }
        sub.put("feedback",fb);sub.put("mark",markText);
    }
    private void planSubmit(Map<String,Object> in,String actor,String role) { require(Set.of("teacher","tutor","head","director").contains(role),"forbidden"); Map<String,Object> plans=map(state.get("lms")); Map<String,Object> p=list(plans.get("plans")).stream().map(ReviewState::map).filter(x->Objects.equals(x.get("id"),in.getOrDefault("id",in.get("planId")))&&Objects.equals(x.get("teacherId"),actor)).findFirst().orElseThrow(()->error(HttpStatus.NOT_FOUND,"Plan no encontrado","not_found"));p.put("status","Enviada · pendiente de revisión");p.put("submittedAt","2026-11-09"); }
    private void message(Map<String,Object> in,String actor,String role) {
        require(role.equals("family")||role.equals("tutor"),"forbidden");
        Map<String,Object> f=map(state.get("family")), academic=map(state.get("academic"));
        ensureKnownLegacyThread(f);
        String threadId=str(in,"threadId"), studentId=str(in,"studentId");
        Map<String,Object> thread=list(f.get("threads")).stream().map(ReviewState::map).filter(t->Objects.equals(t.get("id"),threadId)&&Objects.equals(t.get("studentId"),studentId)).findFirst().orElseThrow(()->error(HttpStatus.NOT_FOUND,"Conversación no disponible","not_found"));
        require(conversationParticipant(thread,actor,academic),"forbidden");
        String text=CommandRules.text(in.get("message"),1000,"message");
        Map<String,Object> m=new LinkedHashMap<>();m.put("id","msg-"+UUID.randomUUID());m.put("from",actor.equals(thread.get("familyId"))?thread.get("familyName"):thread.get("tutorName"));m.put("text",text);m.put("at",Instant.now().toString());m.put("threadId",threadId);m.put("studentId",studentId);m.put("senderId",actor);list(f.get("messages")).add(m);
    }
    private void contact(Map<String,Object> in,String actor,String role) { require(role.equals("family")&&actor.equals("u-family"),"forbidden");String email=str(in,"email"),phone=str(in,"phone");require(email.length()<=120&&email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")&&phone.matches("[0-9 +()\\-]{7,20}"),"invalid_contact");map(map(state.get("family")).get("contacts")).put(actor,Map.of("email",email,"phone",phone)); }
    private void responsePeriod(Map<String,Object> in,String actor,String role) { require(role.equals("admin"),"forbidden");int hours=Integer.parseInt(String.valueOf(in.get("hours")));require(hours>=1,"invalid_period");map(state.get("family")).put("responseHours",hours); }
    private void supplier(Map<String,Object> in,String role) { require(Set.of("admin","director","head").contains(role),"forbidden");String name=CommandRules.text(in.get("name"),100,"name"),email=str(in,"email");require(email.length()<=120&&email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"),"invalid_email");List<Object> list=list(map(state.get("erp")).get("suppliers"));require(list.stream().map(ReviewState::map).noneMatch(s->email.equalsIgnoreCase((String)s.get("email"))),"duplicate_supplier");list.add(Map.of("id","supplier-"+UUID.randomUUID(),"name",name,"email",email)); }
    private void order(Map<String,Object> in,String role) { require(Set.of("admin","director","head").contains(role),"forbidden");int qty=Integer.parseInt(String.valueOf(in.get("quantity")));require(qty>0&&qty<=10000,"invalid_quantity");Map<String,Object> erp=map(state.get("erp"));String supplier=str(in,"supplierId"),item=str(in,"itemId");require(exists(erp,"suppliers",supplier)&&exists(erp,"inventory",item),"unknown_reference");list(erp.get("orders")).add(Map.of("id","order-"+UUID.randomUUID(),"supplierId",supplier,"itemId",item,"quantity",qty,"received",false)); }
    private void receive(Map<String,Object> in,String role) { require(Set.of("admin","director","head").contains(role),"forbidden");Map<String,Object> erp=map(state.get("erp"));Map<String,Object> o=list(erp.get("orders")).stream().map(ReviewState::map).filter(x->Objects.equals(x.get("id"),in.get("id"))).findFirst().orElseThrow(()->error(HttpStatus.NOT_FOUND,"Pedido no encontrado","not_found"));require(!bool(o,"received"),"already_received");Map<String,Object>item=list(erp.get("inventory")).stream().map(ReviewState::map).filter(x->Objects.equals(x.get("id"),o.get("itemId"))).findFirst().orElseThrow();long newStock=((Number)item.get("quantity")).longValue()+((Number)o.get("quantity")).longValue();require(newStock<=Integer.MAX_VALUE,"stock_overflow");item.put("quantity",(int)newStock);o.put("received",true); }

    private Map<String,Object> session(String id) { return list(map(state.get("academic")).get("sessions")).stream().map(ReviewState::map).filter(s->Objects.equals(s.get("id"),id)).findFirst().orElseThrow(()->error(HttpStatus.NOT_FOUND,"Sesión no encontrada","not_found")); }
    private boolean exists(Map<String,Object> p,String key,String id) { return list(p.get(key)).stream().map(ReviewState::map).anyMatch(x->Objects.equals(x.get("id"),id)); }
    private static List<Map<String,Object>> authorizedThreads(Map<String,Object> family,String actor,Map<String,Object> academic) {
        ensureKnownLegacyThread(family);
        Object value=family.get("threads");
        if(!(value instanceof List<?> threads)) return List.of();
        return threads.stream().map(ReviewState::map).filter(thread -> conversationParticipant(thread,actor,academic)).toList();
    }
    private static void ensureKnownLegacyThread(Map<String,Object> family) {
        if(family.get("threads") instanceof List<?>) return;
        List<Object> messages=family.get("messages") instanceof List<?> rows ? (List<Object>)rows : List.of();
        boolean known=messages.size()==1 && messages.stream().map(ReviewState::map).anyMatch(message ->
            Objects.equals(message.get("id"),"msg-demo") && Objects.equals(message.get("from"),"Clara Romero (tutora)")
            && Objects.equals(message.get("text"),"<script>alert(1)</script>") && Objects.equals(message.get("at"),"2026-11-09 09:15")
            && message.get("threadId")==null && message.get("studentId")==null && message.get("senderId")==null);
        if(known) family.put("threads",new ArrayList<>(List.of(new LinkedHashMap<>(Map.of("id","thread-s1-family-tutor","studentId","s1","familyId","u-family","familyName","Elena Vega","tutorId","u-tutor","tutorName","Clara Romero")))));
    }
    private static boolean conversationParticipant(Map<String,Object> thread,String actor,Map<String,Object> academic) {
        if(Objects.equals(thread.get("familyId"),actor)) return Objects.equals(thread.get("studentId"),"s1");
        if(!Objects.equals(thread.get("tutorId"),actor)||!Objects.equals(thread.get("studentId"),"s1")) return false;
        return list(academic.get("sessions")).stream().map(ReviewState::map).anyMatch(session->Objects.equals(session.get("teacherId"),actor)&&Objects.equals(session.get("group"),"3A"));
    }
    private static List<Object> conversationMessages(Map<String,Object> family,List<Map<String,Object>> threads,String actor) {
        Set<String> allowed=threads.stream().map(t->String.valueOf(t.get("id"))).collect(java.util.stream.Collectors.toSet());
        List<Object> result=new ArrayList<>();
        for(Object value:list(family.get("messages"))) {
            Map<String,Object> original=map(value), message=new LinkedHashMap<>(original);
            if(message.get("threadId")==null && message.get("studentId")==null && message.get("senderId")==null
                && Objects.equals(message.get("id"),"msg-demo") && Objects.equals(message.get("from"),"Clara Romero (tutora)")
                && Objects.equals(message.get("text"),"<script>alert(1)</script>") && Objects.equals(message.get("at"),"2026-11-09 09:15")) {
                message.put("threadId","thread-s1-family-tutor"); message.put("studentId","s1"); message.put("senderId","u-tutor");
            }
            if(allowed.contains(String.valueOf(message.get("threadId"))) && threads.stream().anyMatch(t->Objects.equals(t.get("studentId"),message.get("studentId")))) {
                if(actor.equals(message.get("senderId"))) message.put("from","Yo");
                result.add(message);
            }
        }
        return result;
    }
    private static Map<String,Object> emptyErp(){return Map.of("inventory",List.of(),"suppliers",List.of(),"orders",List.of(),"payroll",List.of(),"payments",List.of());}
    private static Map<String,Object> emptyLms(){return Map.of("courses",List.of(),"materials",List.of(),"activities",List.of(),"submissions",List.of(),"plans",List.of());}
    private static Map<String,Object> personalAcademic(List<Map<String,Object>> grades) {
        return Map.of("sessions",List.of(),"timetable",List.of(),"grades",grades,"dayClosed",false);
    }

    private static boolean visiblePersonalRow(Map<String,Object> row,Object group) {
        return WorkspaceData.visiblePersonalRow(row, group);
    }

    private static Map<String,Object> teachingAcademic(Map<String,Object> academic,Map<String,Object> workspace,String actor,Object group,
                                                        boolean tutor,Map<String,Object> demoWorkspace,boolean canStartClass,
                                                        Map<Map<String,Object>,Map<String,Object>> ownDrafts) {
        Set<Object> pupils = new HashSet<>();
        List<Object> grades = new ArrayList<>();
        for (Object value : list(workspace.get("students"))) {
            var pupil=map(value);
            pupils.add(pupil.get("id")); grades.addAll(list(pupil.get("grades")));
        }
        var storedSessions = list(academic.get("sessions")).stream().map(ReviewState::map).toList();
        var sessions = storedSessions.stream()
            .filter(row -> actor.equals(row.get("teacherId")) && WorkspaceData.inDemoGroup(row,group))
            .map(row -> {
                Map<String,Object> own = new LinkedHashMap<>(row);
                Object phase = own.remove(AcademicClassSession.STATE);
                if (ownDrafts.containsKey(row)) own.putAll(ownDrafts.get(row));
                if (canStartClass && startClassAvailable(storedSessions,row,demoWorkspace,actor))
                    own.put("startClassAvailable",true);
                if (demoWorkspace!=null && AcademicClassSession.fixtureDate(row)
                        && (AcademicClassSession.PENDING.equals(phase) || AcademicClassSession.CONFIRMED.equals(phase))) {
                    var roster = AcademicClassSession.roster(row,demoWorkspace,GROUP);
                    if (!roster.isEmpty() && pupils.containsAll(roster.keySet())) own.put("rollCall",
                        AcademicClassSession.view(roster,AcademicClassSession.CONFIRMED.equals(phase),bool(row,"closed")));
                }
                AttendanceSessionDate.from(row).ifPresent(date -> own.put("date",date.toString()));
                own.put("attendance",list(row.get("attendance")).stream().map(ReviewState::map)
                    .filter(entry -> pupils.contains(entry.get("studentId")) && visiblePersonalRow(entry,group)).toList());
                return own;
            }).toList();
        var timetable = list(workspace.get("timetable")).stream().map(ReviewState::map)
            .filter(row -> "class".equals(row.get("kind")) && actor.equals(row.get("teacherId"))).toList();
        return Map.of("sessions",sessions,"timetable",timetable,"grades",grades,
            "dayClosed",tutor && GROUP.equals(group) && bool(academic,"dayClosed"));
    }

    private static void projectStudentLms(Map<String,Object> lms,Object studentId,Object group) {
        Set<Object> courseIds = new HashSet<>(), activityIds = new HashSet<>();
        var courses = list(lms.get("courses")).stream().map(ReviewState::map)
            .filter(row -> WorkspaceData.inDemoGroup(row,group) && studentId != null && list(row.get("students")).contains(studentId))
            .map(row -> {
                courseIds.add(row.get("id"));
                Map<String,Object> own = new LinkedHashMap<>(row);
                own.put("students",List.of(studentId));
                return own;
            }).toList();
        var activities = list(lms.get("activities")).stream().map(ReviewState::map)
            .filter(row -> visiblePersonalRow(row,group) && courseIds.contains(row.get("courseId"))).toList();
        for (var activity : activities) activityIds.add(activity.get("id"));
        lms.put("courses",courses); lms.put("activities",activities);
        lms.put("submissions",list(lms.get("submissions")).stream().map(ReviewState::map)
            .filter(row -> visiblePersonalRow(row,group) && Objects.equals(studentId,row.get("studentId")) && activityIds.contains(row.get("activityId"))).toList());
        lms.put("materials",List.of()); lms.put("plans",List.of());
    }

    private static void filterTeachingLms(Map<String,Object> lms,String actor,String role) {
        List<Object> courses = list(lms.get("courses"));
        Set<Object> allowed = new HashSet<>();
        courses.removeIf(value -> {
            Map<String,Object> course=map(value);
            boolean visible = Objects.equals(course.get("teacherId"),actor) || Set.of("head","director").contains(role);
            if(visible) allowed.add(course.get("id"));
            return !visible;
        });
        List<Object> activities=list(lms.get("activities"));
        Set<Object> activityIds=new HashSet<>();
        activities.removeIf(value->{Map<String,Object> activity=map(value); boolean visible=allowed.contains(activity.get("courseId")); if(visible)activityIds.add(activity.get("id")); return !visible;});
        list(lms.get("submissions")).removeIf(value->!activityIds.contains(map(value).get("activityId")));
        list(lms.get("materials")).removeIf(value->!allowed.contains(map(value).get("courseId")));
        list(lms.get("plans")).removeIf(value->!Objects.equals(map(value).get("teacherId"),actor));
    }
    @SuppressWarnings("unchecked") private static Map<String,Object> map(Object value){return (Map<String,Object>)value;}
    @SuppressWarnings("unchecked") private static List<Object> list(Object value){return (List<Object>)value;}
    private static String str(Map<String,Object> map,String key){Object v=map.get(key);if(!(v instanceof String s)||s.isBlank()||s.length()>200)throw error(HttpStatus.BAD_REQUEST,"Campo no válido: "+key,"invalid_field");return s;}
    private static boolean bool(Map<String,Object> m,String key){return Boolean.TRUE.equals(m.get(key));}
    private static void require(boolean ok,String code){
        if(ok)return;
        HttpStatus status=code.equals("forbidden")?HttpStatus.FORBIDDEN:
            code.startsWith("invalid_")||code.equals("stock_overflow")?HttpStatus.BAD_REQUEST:
            code.equals("not_found")?HttpStatus.NOT_FOUND:HttpStatus.CONFLICT;
        throw error(status,"No se puede completar la acción: "+code,code);
    }
    private static ResponseStatusException error(HttpStatus status,String message,String code){return new ApiException(status,message,code);}
}
