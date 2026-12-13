package edu.educat;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.ResultSetExtractor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Jornada de cuentas nominales. Las relaciones y fechas proceden del centro, nunca del perfil cliente. */
@Service
class TeacherSchedule {
    static final ZoneId MADRID = ZoneId.of("Europe/Madrid");
    private final JdbcTemplate db;
    private final ObjectMapper json;
    private final Clock clock;

    @Autowired
    TeacherSchedule(JdbcTemplate db, ObjectMapper json) {
        this(db, json, Clock.systemUTC());
    }

    TeacherSchedule(JdbcTemplate db, ObjectMapper json, Clock clock) {
        this.db = db;
        this.json = json;
        this.clock = clock;
    }

    static ApiException denied() {
        return new ApiException(HttpStatus.FORBIDDEN, "No tienes acceso a esta jornada.", "forbidden");
    }

    static boolean nominal(Authentication auth) {
        return auth != null && auth.isAuthenticated() && !DemoAccounts.SESSION_MARKER.equals(auth.getDetails())
            && auth.getAuthorities().stream().anyMatch(a -> Set.of("ROLE_TEACHER", "ROLE_TUTOR").contains(a.getAuthority()));
    }

    static boolean handles(String action) {
        return AcademicClassSession.handles(action) || "academic-close".equals(action);
    }

    record Teacher(String id, String role, String name, Long person) {}

    Teacher identify(Authentication auth, LocalDate today, boolean lock) {
        if (!nominal(auth)) throw denied();
        var rows = db.query("""
            SELECT a.id, a.role, a.name FROM accounts a JOIN users u ON u.username=a.id
            JOIN authorities r ON r.username=a.id AND r.authority='ROLE_' || upper(a.role)
            WHERE a.id=? AND a.role IN ('teacher','tutor') AND u.enabled
              AND NOT EXISTS (SELECT 1 FROM staff_departures d WHERE d.account_id=a.id)
            """ + (lock ? " FOR UPDATE OF a" : ""),
            (rs,n) -> new Teacher(rs.getString(1), rs.getString(2), rs.getString(3), null), auth.getName());
        if (rows.size()!=1) throw denied();
        Teacher account = rows.getFirst();
        // La baja puede haberse confirmado mientras esperábamos el bloqueo de la cuenta.
        if (lock && StaffDirectory.departed(db, account.id())) throw denied();
        if (auth.getAuthorities().stream().noneMatch(a -> a.getAuthority().equals("ROLE_" + account.role().toUpperCase(Locale.ROOT))))
            throw denied();
        var links = db.queryForList("""
            SELECT person_id FROM academic_teacher_account WHERE account_id=? AND starts_on<=? AND ends_on>?
            """ + (lock ? " FOR SHARE" : ""), Long.class, account.id(), today, today);
        return new Teacher(account.id(), account.role(), account.name(), links.isEmpty() ? null : links.getFirst());
    }

    // V2 usa intervalos [inicio, fin). El sustituto solo ve las ocurrencias que ya le han asignado.
    private static final String CLASSES = """
        SELECT o.id, o.center_id, g.code AS group_code, s.code AS subject, o.class_day, o.starts_at, o.ends_at,
               o.room, o.substitute_id IS NOT NULL AS substitution, r.payload::text AS data,
               e.student_id, l.display_name,
               EXISTS (SELECT 1 FROM academic_occurrence other
                       WHERE other.id<>o.id AND other.class_day=o.class_day
                         AND (other.effective_id=o.effective_id OR other.group_id=o.group_id)
                         AND other.starts_at<o.ends_at AND o.starts_at<other.ends_at) AS conflict
        FROM academic_scheduled_lesson o
        JOIN academic_teacher_account a ON a.person_id=o.effective_id
          AND o.class_day>=a.starts_on AND o.class_day<a.ends_on
        JOIN academic_group g ON g.id=o.group_id AND g.center_id=o.center_id
        JOIN academic_subject s ON s.id=o.subject_id AND s.center_id=o.center_id
        LEFT JOIN academic_class_record r ON r.occurrence_id=o.id AND r.account_id=a.account_id
        LEFT JOIN academic_enrollment e ON e.center_id=o.center_id AND e.group_id=o.group_id
            AND e.starts_on<=o.class_day AND e.ends_on>o.class_day AND o.class_day=?
        LEFT JOIN academic_student_label l ON l.student_id=e.student_id
        WHERE a.account_id=? AND o.effective_id=? AND o.class_day BETWEEN ? AND ?
        """;

    private List<ScheduledClass> classes(Teacher teacher, LocalDate today, UUID single) {
        if (teacher.person()==null) return List.of();
        LocalDate first = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        var args = new ArrayList<Object>(List.of(today, teacher.id(), teacher.person(), first, first.plusDays(6)));
        String filter = "";
        if (single!=null) {
            filter = " AND o.id=?";
            args.add(single);
        }
        ResultSetExtractor<List<ScheduledClass>> extract = rs -> {
            var slots = new LinkedHashMap<UUID,ScheduledClass>();
            while (rs.next()) {
                UUID id = rs.getObject("id", UUID.class);
                if (!slots.containsKey(id)) slots.put(id, readSlot(rs, id));
                Long pupil = rs.getObject("student_id", Long.class);
                if (pupil!=null) {
                    String label = rs.getString("display_name");
                    slots.get(id).students().put("student-" + pupil, label==null ? "Estudiante " + pupil : label);
                }
            }
            return List.copyOf(slots.values());
        };
        return db.query(CLASSES + filter + " ORDER BY o.class_day,o.starts_at,o.id,e.student_id", extract, args.toArray());
    }

    private ScheduledClass readSlot(ResultSet rs, UUID id) throws SQLException {
        String data = rs.getString("data");
        try {
            return new ScheduledClass(id, rs.getString("center_id"), rs.getString("group_code"),
                rs.getString("subject"), rs.getObject("class_day", LocalDate.class),
                rs.getObject("starts_at", LocalTime.class), rs.getObject("ends_at", LocalTime.class),
                rs.getString("room"), rs.getBoolean("substitution"), rs.getBoolean("conflict"),
                new LinkedHashMap<>(), data==null ? new LinkedHashMap<>() : json.readValue(data, new TypeReference<>() {}));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("No se pudo leer el parte de clase", e);
        }
    }

    @Transactional(readOnly=true)
    public Map<String,Object> bootstrap(Authentication auth, Map<String,Object> user) {
        LocalDate today = LocalDate.now(clock.withZone(MADRID));
        var teacher = identify(auth, today, false);
        if (!teacher.id().equals(user.get("id")) || !teacher.role().equals(user.get("role"))) throw denied();
        var slots = classes(teacher, today, null);
        var pupils = new LinkedHashMap<String,Map<String,String>>();
        for (var slot : slots) {
            slot.students().forEach((id,name) -> pupils.putIfAbsent(id, Map.of("id",id,"name",name,"group",slot.group())));
        }
        var students = List.copyOf(pupils.values());
        var sessions = slots.stream().map(row -> row.view(teacher.id(), today)).toList();
        var academic = Map.of("sessions",sessions,"timetable",sessions,"grades",List.of(),"dayClosed",false);
        var workspace = Map.of("students",students,"teacherId",teacher.id(),"teachers",List.of(),"books",List.of(),
            "courses",List.of(),"materials",List.of(),"timetable",sessions,"limitations",List.of());
        var state = Map.of("academic",academic,"workspace",workspace,"profile",ProfileData.own(Map.of(),teacher.id(),teacher.name()),
            "currentUserId",teacher.id(),"version",1,"alerts",List.of(),"counters",Map.of());
        return Map.of("user",user,"people",List.of(user),"students",students,"today",today.toString(),
            "state",state,"calendar",List.of(),"capabilities",Map.of("teacherDay",teacher.person()!=null,
                "teacherDayDemo",false,"calendarRead",false));
    }

    record WeekSlot(String date, String start, String end, String subject, String group,
                    String room, boolean substitution) {}
    record Week(String monday, List<WeekSlot> slots) {}

    @Transactional(readOnly=true)
    public Week week(Authentication auth, LocalDate monday) {
        LocalDate today = LocalDate.now(clock.withZone(MADRID));
        Teacher teacher = identify(auth, today, false);
        if (teacher.person()==null) return new Week(monday.toString(), List.of());
        var slots = db.query("""
            SELECT o.class_day, o.starts_at, o.ends_at, s.code AS subject, g.code AS group_code,
                   o.room, o.substitute_id IS NOT NULL AS substitution
            FROM academic_scheduled_lesson o
            JOIN academic_teacher_account a ON a.person_id=o.effective_id
              AND o.class_day>=a.starts_on AND o.class_day<a.ends_on
            JOIN academic_group g ON g.id=o.group_id AND g.center_id=o.center_id
            JOIN academic_subject s ON s.id=o.subject_id AND s.center_id=o.center_id
            WHERE a.account_id=? AND o.effective_id=? AND o.class_day BETWEEN ? AND ?
            ORDER BY o.class_day,o.starts_at,o.id
            """, (rs, row) -> new WeekSlot(rs.getObject("class_day", LocalDate.class).toString(),
                rs.getObject("starts_at", LocalTime.class).toString(), rs.getObject("ends_at", LocalTime.class).toString(),
                rs.getString("subject"), rs.getString("group_code"), rs.getString("room"), rs.getBoolean("substitution")),
            teacher.id(), teacher.person(), monday, monday.plusDays(6));
        return new Week(monday.toString(), List.copyOf(slots));
    }

    private String write(Object value) {
        try {
            return json.writeValueAsString(value);
        } catch (JsonProcessingException ex) {
            throw new IllegalArgumentException("Parte de clase no válido", ex);
        }
    }

    private String fingerprint(Map<String,Object> input) {
        var sorted = new TreeMap<>(input);
        if (input.get("marks") instanceof Map<?,?> marks) sorted.put("marks", new TreeMap<>(marks));
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(write(sorted).getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    @Transactional
    public void execute(Authentication auth, String action, Map<String,Object> input, UUID key) {
        if (!handles(action) || key==null) throw denied();
        ReviewState.validateFields(action, input);
        LocalDate today = LocalDate.now(clock.withZone(MADRID));
        Teacher teacher = identify(auth, today, true);
        if (teacher.person()==null || !today.toString().equals(input.get("date")) || input.containsKey("id")) throw denied();
        UUID id = UUID.fromString(CommandRules.text(input.get("sessionId"),36,"sessionId"));
        var locked = db.queryForList("""
            SELECT id FROM academic_occurrence WHERE id=? AND effective_id=? AND class_day=? FOR UPDATE
            """,UUID.class,id,teacher.person(),today);
        if (locked.size()!=1) throw denied();
        var slots = classes(teacher,today,id);
        if (slots.size()!=1 || !slots.getFirst().matches(input)) throw denied();
        var slot = slots.getFirst();
        String hash = fingerprint(input);
        int inserted = db.update("""
            INSERT INTO command_receipts (actor_id, action, command_id, body_hash, response)
            VALUES (?, ?, ?, ?, '{}'::jsonb) ON CONFLICT DO NOTHING
            """,teacher.id(),action,key,hash);
        if (inserted==0) {
            String previous = db.queryForObject("""
                SELECT body_hash FROM command_receipts WHERE actor_id=? AND action=? AND command_id=?
                """,String.class,teacher.id(),action,key);
            if (!hash.equals(previous)) throw new ApiException(HttpStatus.CONFLICT,
                "Clave de comando reutilizada con otro contenido", "idempotency_conflict");
            return;
        }
        slot.apply(action,input,teacher.id(),key);
        int saved = db.update("""
            INSERT INTO academic_class_record
              (occurrence_id, account_id, person_id, center_id, group_id, subject_id, class_day, starts_at, ends_at, payload)
            SELECT id, ?, effective_id, center_id, group_id, subject_id, class_day, starts_at, ends_at, ?::jsonb
            FROM academic_occurrence WHERE id=?
            ON CONFLICT (occurrence_id) DO UPDATE SET payload=EXCLUDED.payload,updated_at=clock_timestamp()
            WHERE academic_class_record.account_id=EXCLUDED.account_id
            """,teacher.id(),write(slot.record()),id);
        if (saved!=1) throw denied();
    }
}
