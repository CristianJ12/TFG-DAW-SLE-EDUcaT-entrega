package edu.educat;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Fichaje por persona y fecha del centro. No inicia ni cierra clases. */
@RestController
@RequestMapping("/api/teacher-clock")
class TeacherWorkdayController {
    private final TeacherSchedule schedule;
    private final JdbcTemplate db;
    private final Clock clock;

    @Autowired
    TeacherWorkdayController(TeacherSchedule schedule, JdbcTemplate db) {
        this(schedule, db, Clock.systemUTC());
    }

    TeacherWorkdayController(TeacherSchedule schedule, JdbcTemplate db, Clock clock) {
        this.schedule = schedule;
        this.db = db;
        this.clock = clock;
    }

    private String actor(Authentication auth, LocalDate today, boolean lock) {
        var teacher = schedule.identify(auth, today, lock);
        if (teacher.person()==null) throw TeacherSchedule.denied();
        return teacher.id();
    }

    @GetMapping(params = "!calendar")
    @Transactional(readOnly=true)
    public ResponseEntity<View> read(Authentication auth) {
        var day = LocalDate.now(clock.withZone(TeacherSchedule.MADRID));
        return response("ok", day, marks(actor(auth,day,false),day));
    }

    @GetMapping(params = "calendar=month")
    @Transactional(readOnly = true)
    public ResponseEntity<TeacherClockMonth> month(Authentication auth) {
        var today = LocalDate.now(clock.withZone(TeacherSchedule.MADRID));
        String id = actor(auth, today, false);
        var days = db.query("""
            SELECT work_day AS clock_day, entered_at, exited_at FROM teacher_workday
            WHERE account_id = ? AND work_day BETWEEN ? AND ? ORDER BY work_day
            """, TeacherClockMonth::row, id, today.withDayOfMonth(1), today);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(new TeacherClockMonth(today.toString(), days));
    }

    @PostMapping
    @Transactional
    public ResponseEntity<View> mark(Authentication auth, @RequestBody JsonNode body) {
        if (!body.isObject() || body.size()!=1 || !body.path("action").isTextual())
            throw new IllegalArgumentException("Acción de fichaje inválida");
        var now = clock.instant().truncatedTo(ChronoUnit.MICROS);
        var day = now.atZone(TeacherSchedule.MADRID).toLocalDate();
        String id = actor(auth,day,true);
        TeacherClock.Marks previous = marks(id,day);
        switch (body.path("action").textValue()) {
            case "in" -> {
                if (previous.entry()!=null) return response("unchanged",day,previous);
                db.update("INSERT INTO teacher_workday(account_id,work_day,entered_at) VALUES (?,?,?)",
                    id,day,now.atZone(TeacherSchedule.MADRID).toOffsetDateTime());
            }
            case "out" -> {
                if (previous.entry()==null) return response("entry-required",day,previous);
                if (previous.exit()!=null) return response("unchanged",day,previous);
                if (now.isBefore(previous.entry())) return response("clock-regressed",day,previous);
                db.update("UPDATE teacher_workday SET exited_at=? WHERE account_id=? AND work_day=?",
                    now.atZone(TeacherSchedule.MADRID).toOffsetDateTime(),id,day);
            }
            default -> throw new IllegalArgumentException("Acción de fichaje inválida");
        }
        return response("saved",day,marks(id,day));
    }

    private TeacherClock.Marks marks(String id, LocalDate day) {
        return db.query("SELECT entered_at, exited_at FROM teacher_workday WHERE account_id=? AND work_day=?",
            rs -> {
                if (!rs.next()) return TeacherClock.Marks.EMPTY;
                var exit = rs.getObject(2,OffsetDateTime.class);
                return new TeacherClock.Marks(rs.getObject(1,OffsetDateTime.class).toInstant(),
                    exit==null ? null : exit.toInstant());
            },id,day);
    }

    private static ResponseEntity<View> response(String code, LocalDate day, TeacherClock.Marks marks) {
        boolean conflict = "entry-required".equals(code) || "clock-regressed".equals(code);
        return ResponseEntity.status(conflict ? HttpStatus.CONFLICT : HttpStatus.OK).cacheControl(CacheControl.noStore())
            .body(new View(code,day.toString(),marks.entry()==null ? null : marks.entry().toString(),
                marks.exit()==null ? null : marks.exit().toString()));
    }

    record View(String code, String day, String entry, String exit) {}
}
