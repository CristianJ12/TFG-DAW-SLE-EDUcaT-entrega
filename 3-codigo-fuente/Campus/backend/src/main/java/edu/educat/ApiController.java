package edu.educat;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

@RestController
@RequestMapping("/api")
public class ApiController {
    private final AuthenticationManager authenticationManager;
    private final ReviewState reviewState;
    @Autowired(required=false) private DemoAccounts demoAccess;

    private static Map<String,Object> settingsUser() {
        return Map.of("id",DemoPolicy.MANAGER,"name","Administración","role","admin","label","Configuración");
    }
    private boolean settingsOnly(Authentication auth) {
        return demoAccess!=null && demoAccess.privateAccess() && DemoPolicy.MANAGER.equals(auth.getName())
            && DemoPolicy.manager(auth);
    }
    private DemoPolicy.Settings settings() {
        return demoAccess==null ? DemoPolicy.defaults(true) : demoAccess.settings();
    }
    private final TeacherSchedule schedule;
    private final ScheduledCoverage coverage;
    private final boolean syntheticCalendarEnabled;
    private final boolean syntheticAppointmentsEnabled;
    private final CalendarProjection.TimetablePreview syntheticTimetablePreview;
    private DemoWeek demoWeek;

    public ApiController(AuthenticationManager authenticationManager, ReviewState reviewState) {
        this(authenticationManager, reviewState, false);
    }

    public ApiController(AuthenticationManager authenticationManager, ReviewState reviewState, boolean syntheticCalendarEnabled) {
        this(authenticationManager, reviewState, syntheticCalendarEnabled, false);
    }

    public ApiController(AuthenticationManager authenticationManager, ReviewState reviewState,
                         boolean syntheticCalendarEnabled, boolean syntheticAppointmentsEnabled) {
        this(authenticationManager, reviewState, syntheticCalendarEnabled, syntheticAppointmentsEnabled, false, null, null);
    }

    @Autowired
    public ApiController(AuthenticationManager authenticationManager, ReviewState reviewState,
                         @Value("${educat.synthetic-calendar:false}") boolean syntheticCalendarEnabled,
                         @Value("${educat.synthetic-appointments:false}") boolean syntheticAppointmentsEnabled,
                         @Value("${educat.synthetic-timetable-preview:false}") boolean syntheticTimetablePreviewEnabled,
                         ObjectProvider<TeacherSchedule> schedules, ObjectProvider<ScheduledCoverage> proposals) {
        this.schedule = schedules==null ? null : schedules.getIfAvailable();
        this.coverage = proposals==null ? null : proposals.getIfAvailable();
        this.authenticationManager = authenticationManager;
        this.reviewState = reviewState;
        this.syntheticCalendarEnabled = syntheticCalendarEnabled;
        this.syntheticAppointmentsEnabled = syntheticAppointmentsEnabled;
        this.syntheticTimetablePreview = syntheticTimetablePreviewEnabled ? CalendarProjection.loadTimetablePreview() : null;
    }

    @Autowired
    void configureDemoWeek(@Value("${educat.demo-school-week:false}") boolean enabled) {
        this.demoWeek = enabled ? DemoWeek.load() : null;
    }

    @GetMapping("/auth/csrf")
    public Map<String, String> csrf(CsrfToken token) { return Map.of("token", token.getToken(), "headerName", token.getHeaderName()); }

    @PostMapping("/auth/login")
    public Map<String, Object> login(@RequestParam String username, @RequestParam String password,
                                     HttpServletRequest request, HttpServletResponse response) {
        try {
            Authentication auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(username, password));
            var policy = signedDemo(auth) ? settings() : null;
            if (policy!=null && !policy.on("active"))
                throw new ApiException(HttpStatus.UNAUTHORIZED,"Credenciales no válidas","unauthorized");
            request.getSession(true);
            request.changeSessionId();
            HttpSession session = request.getSession(false);
            SecurityContext context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(auth);
            SecurityContextHolder.setContext(context);
            session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, context);
            if (policy!=null) session.setAttribute(DemoPolicy.SESSION,policy.epoch());
            else session.removeAttribute(DemoPolicy.SESSION);
            return settingsOnly(auth) ? settingsUser() : reviewState.account(auth.getName());
        } catch (org.springframework.security.core.AuthenticationException ex) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Credenciales no válidas", "unauthorized");
        }
    }

    @PostMapping("/auth/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) session.invalidate();
        SecurityContextHolder.clearContext();
    }

    @GetMapping("/bootstrap")
    public Map<String, Object> bootstrap(Authentication authentication, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Autenticación requerida.", "unauthorized");
        }
        String id = authentication.getName();
        if (settingsOnly(authentication)) return Map.of("user",settingsUser(),"state",Map.of(),
            "capabilities",Map.of("demoManager",true,"demoSettings",settings()));
        if (schedule!=null && TeacherSchedule.nominal(authentication)) {
            var home = schedule.bootstrap(authentication, reviewState.account(id));
            if (coverage==null || !coverage.recipient(authentication)) return home;
            var result = new LinkedHashMap<String,Object>(home);
            var capabilities = new LinkedHashMap<String,Object>();
            if (home.get("capabilities") instanceof Map<?,?> existing)
                existing.forEach((key,value) -> capabilities.put((String)key,value));
            capabilities.put("coverageRecipient",true);
            result.put("capabilities",capabilities);
            return result;
        }
        boolean appointments = demoAppointments(authentication);
        Map<String,Object> snapshot = reviewState.snapshot(id, appointments, signedDemo(authentication));
        if (DemoAccounts.APPOINTMENT_FAMILY_ID.equals(id)) {
            return Map.of("user", actor(id), "state", snapshot,
                "capabilities", Map.of("familyAppointments", true, "appointmentsOnly", true));
        }
        Map<String, Object> result = new LinkedHashMap<>();
        Map<String,Object> user = new LinkedHashMap<>(reviewState.account(id));
        if (snapshot.get("profile") instanceof Map<?,?> profile) user.put("name", profile.get("displayName"));
        result.put("user", user);
        Object role = user.get("role");
        boolean teaching = java.util.Set.of("teacher", "tutor").contains(role);
        boolean personal = java.util.Set.of("student", "family").contains(role);
        result.put("people", teaching ? java.util.List.of(user) : personal || id.startsWith("staff-") ? java.util.List.of() : staffDirectory());
        if (teaching && snapshot.get("workspace") instanceof Map<?,?> workspace) {
            result.put("students", workspace.get("students") instanceof java.util.List<?> pupils
                ? pupils.stream().map(p -> (Map<?,?>) p).map(p -> Map.of("id", p.get("id"), "name", p.get("name"), "group", p.get("group"))).toList()
                : java.util.List.of());
        } else {
            result.put("students", "family".equals(role) || id.startsWith("staff-") ? java.util.List.of() : studentsFor(id));
        }
        if ("family".equals(user.get("role"))) { user.remove("studentId"); user.remove("group"); }
        result.put("today", AttendanceSessionDate.operatingDay().toString());
        result.put("state", snapshot);
        var calendar = syntheticCalendarEnabled && teaching && DemoAccounts.SESSION_MARKER.equals(authentication.getDetails())
            ? CalendarProjection.forTeachingSnapshot(id, snapshot) : List.<Map<String, String>>of();
        Map<String,Object> capabilities = new LinkedHashMap<>();
        if (snapshot.remove("capabilities") instanceof Map<?,?> existing) {
            existing.forEach((key, value) -> capabilities.put((String) key, value));
        }
        var mode=settings();
        if ("admin".equals(role) && demoAccess!=null && demoAccess.enabled()) {
            capabilities.put("demoSettings",mode);
            capabilities.put("demoEditable",DemoPolicy.manager(authentication));
        }
        if (signedDemo(authentication)) capabilities.put("demoOptions",mode.options());
        if (demoWeek != null && mode.on("samples")) {
            var week = demoWeek.forAccount(authentication, user);
            if (week != null) snapshot.put("demoWeek", week);
        }
        capabilities.put("calendarRead", !calendar.isEmpty());
        if ("head".equals(role) && (signedDemo(authentication) && mode.on("coverage") && reviewState.canIssueCoverage(id)
                || coverage!=null && coverage.canIssue(authentication)))
            capabilities.put("coverageIssuer",true);
        if (teaching && signedDemo(authentication) && mode.on("coverage") && reviewState.canReceiveCoverage(id))
            capabilities.put("coverageRecipient", true);
        capabilities.put("teacherDayDemo", syntheticCalendarEnabled && "u-teacher".equals(id)
            && "teacher".equals(role) && "3A".equals(user.get("group"))
            && DemoAccounts.SESSION_MARKER.equals(authentication.getDetails()));
        if (appointments && "u-tutor".equals(id)) {
            capabilities.put("appointmentFamilyTargets", List.of(
                Map.of("id", "u-family", "label", "Familia de demo 1"),
                Map.of("id", DemoAccounts.APPOINTMENT_FAMILY_ID, "label", "Familia de demo 2")));
        }
        result.put("capabilities", capabilities);
        result.put("calendar", calendar);
        if (mode.on("samples") && syntheticTimetablePreview != null && "u-teacher".equals(id) && "teacher".equals(role)
            && syntheticTimetablePreview.group().equals(user.get("group"))
            && DemoAccounts.SESSION_MARKER.equals(authentication.getDetails())
            && CalendarProjection.hasTeachingAssignment(id, snapshot)) {
            result.put("syntheticTimetablePreview", syntheticTimetablePreview);
        }
        return result;
    }

    @GetMapping("/family/attendance")
    public Map<String,Object> familyAttendance(@RequestParam String centerId, @RequestParam String group,
            @RequestParam String studentId, Authentication authentication, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        return Map.of("attendance", reviewState.familyAttendance(authentication.getName(), centerId, group, studentId));
    }

    @GetMapping("/academic/coverage-offers")
    public Map<String,Object> coverageOffers(Authentication authentication, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        if (coverage!=null && ScheduledCoverage.nominal(authentication)) return coverage.received(authentication);
        requireDemoCoverage(authentication);
        return Map.of("offers", reviewState.coverageOffers(authentication.getName()));
    }

    @GetMapping("/academic/coverage-offers/issued")
    public Map<String,Object> issuedCoverageOffers(Authentication authentication, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        if (coverage!=null && ScheduledCoverage.nominal(authentication)) return coverage.issued(authentication);
        requireDemoCoverage(authentication);
        var board=new LinkedHashMap<>(reviewState.coverageBoard(authentication.getName()));
        board.put("planning",CoverageExample.config());
        return board;
    }

    @PostMapping("/academic/coverage-planning/preview")
    public Map<String,Object> previewCoverage(Authentication auth, @RequestBody Map<String,Object> input,
                                              HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        if (coverage!=null && ScheduledCoverage.nominal(auth)) return coverage.planning(auth,input,false);
        requireDemoCoverage(auth);
        if (!reviewState.canIssueCoverage(auth.getName()))
            throw new ApiException(HttpStatus.FORBIDDEN,"Se requiere Jefatura.","forbidden");
        return CoverageExample.preview(CoveragePlanning.parse(input,false));
    }

    @PostMapping("/academic/coverage-planning/apply")
    public Map<String,Object> confirmCoverage(Authentication auth, @RequestBody Map<String,Object> input,
                                              HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        if (coverage==null || !ScheduledCoverage.nominal(auth))
            throw new ApiException(HttpStatus.FORBIDDEN,"La muestra no permite guardar planes.","forbidden");
        return coverage.planning(auth,input,true);
    }

    private void requireDemoCoverage(Authentication authentication) {
        if (!settings().on("coverage") || authentication == null || !authentication.isAuthenticated() || !DemoAccounts.SESSION_MARKER.equals(authentication.getDetails()))
            throw new ApiException(HttpStatus.FORBIDDEN, "No tienes permiso para esta acción", "forbidden");
    }

    @PostMapping("/commands/{action}")
    public Object command(@PathVariable String action, @RequestHeader("X-Command-Id") java.util.UUID commandId,
                          @RequestBody Map<String, Object> command, Authentication authentication, HttpServletResponse response) {
        if (command.size() > 32) throw new ApiException(HttpStatus.BAD_REQUEST, "Demasiados campos", "invalid_fields");
        if ("academic-assign".equals(action)) requireDemoCoverage(authentication);
        if (CoverageOffer.ACTION.equals(action) || CoverageOffer.RESPOND.equals(action)) {
            if (coverage!=null && ScheduledCoverage.nominal(authentication)) {
                coverage.command(authentication,action,command,commandId);
                return bootstrap(authentication,response);
            }
            requireDemoCoverage(authentication);
        }
        if ((ClassDisruptionDraft.ACTION.equals(action) || StudentIncidentDraft.ACTION.equals(action))
                && (authentication == null || !authentication.isAuthenticated()))
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Autenticación requerida.", "unauthorized");
        if (schedule!=null && TeacherSchedule.nominal(authentication) && TeacherSchedule.handles(action)) {
            schedule.execute(authentication, action, command, commandId);
            return bootstrap(authentication,response);
        }
        reviewState.execute(action, command, authentication.getName(), commandId, demoAppointments(authentication),
            (AcademicClassSession.handles(action) || "academic-close".equals(action)
                    || "family-homework-grant".equals(action) || "family-homework-revoke".equals(action))
                    && signedDemo(authentication));
        return bootstrap(authentication, response);
    }

    private static boolean signedDemo(Authentication authentication) {
        return authentication != null && authentication.isAuthenticated()
            && DemoAccounts.SESSION_MARKER.equals(authentication.getDetails());
    }

    private boolean demoAppointments(Authentication authentication) {
        return syntheticAppointmentsEnabled && authentication != null && authentication.isAuthenticated()
            && DemoAccounts.SESSION_MARKER.equals(authentication.getDetails());
    }

    static Map<String, Object> actor(String id) {
        if (DemoAccounts.APPOINTMENT_FAMILY_ID.equals(id))
            return Map.of("id", id, "name", "Familia sintética 2", "role", "family", "label", "Familia de tutorías 2 (demo)");
        return people().stream().filter(person -> person.get("id").equals(id)).findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Cuenta no válida"));
    }
    private static java.util.List<Map<String, Object>> people() {
        return java.util.List.of(person("u-admin","Vera Torres","admin","Administración",null,null),
            person("u-director","Inés Navarro","director","Dirección",null,null),
            person("u-head","Hugo Martín","head","Jefatura de estudios",null,null),
            person("u-teacher","Mateo Soler","teacher","Profesorado",null,"3A"),
            person("u-tutor","Clara Romero","tutor","Tutoría",null,"3A"),
            person("u-family","Elena Vega","family","Familia","s1","3A"),
            person("u-student","Lucía Vega","student","Alumnado","s1","3A"),
            person("u-student-normal","Daniel Ríos","student","Alumnado","s2","3A"));
    }
    private static Map<String, Object> person(String id,String name,String role,String label,String studentId,String group) {
        Map<String,Object> p = new LinkedHashMap<>(); p.put("id",id); p.put("name",name); p.put("role",role); p.put("label",label); p.put("studentId",studentId); p.put("group",group); return p;
    }
    private static java.util.List<Map<String,Object>> staffDirectory() {
        return people().stream().filter(p -> java.util.Set.of("admin","director","head","teacher","tutor").contains(p.get("role"))).toList();
    }
    private static java.util.List<Map<String,Object>> studentsFor(String id) {
        java.util.List<Map<String, Object>> all = java.util.List.of(Map.of("id","s1","name","Lucía Vega","group","3A"),Map.of("id","s2","name","Daniel Ríos","group","3A"),Map.of("id","s3","name","Nora Vidal","group","3A"));
        Object studentId = actor(id).get("studentId");
        return studentId == null ? all : all.stream().filter(student -> studentId.equals(student.get("id"))).toList();
    }
}
