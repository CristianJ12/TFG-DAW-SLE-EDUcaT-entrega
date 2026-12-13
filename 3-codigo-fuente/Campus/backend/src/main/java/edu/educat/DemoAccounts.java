package edu.educat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.JdbcUserDetailsManager;
import org.springframework.stereotype.Component;

/** Temporary local-development logins; permanent JDBC accounts are never changed. */
@Component
public class DemoAccounts {
    public static final String SESSION_MARKER = "educat-development-login";
    static final String APPOINTMENT_FAMILY_ID = "u-family-appointments-2";
    private static final String APPOINTMENT_FAMILY_ALIAS = "fam_tutorias_2";
    private static final Map<String,String> IDENTITIES = Map.of(
        "admin", "u-admin", "prof_normal", "u-teacher", "prof_tutor", "u-tutor",
        "prof_director", "u-director", "prof_jefatura", "u-head",
        "alu_acneae", "u-student", "alu_normal", "u-student-normal", "fam_normal", "u-family");
    private static final List<String> USERNAMES = List.of(
        "admin", "prof_normal", "prof_tutor", "prof_director", "prof_jefatura",
        "alu_acneae", "alu_normal", "fam_normal");
    private final boolean enabled;
    private final boolean appointmentsEnabled;
    private final String passwordHash;
    private StaffDirectory staff;
    private DemoPolicy policy;
    private String managerHash;

    @Autowired(required=false)
    void configurePolicy(DemoPolicy policy, PasswordEncoder encoder, @Value("${EDUCAT_DEMO_ADMIN_KEY:}") String key) {
        this.policy=policy;
        if (enabled && key.length()>=32 && key.length()<=64) managerHash=encoder.encode(key);
    }

    DemoPolicy.Settings settings() { return policy==null ? DemoPolicy.defaults(enabled) : policy.read(); }
    boolean privateAccess() { return managerHash!=null; }

    @Autowired(required = false)
    void connectStaffDirectory(StaffDirectory directory) {
        this.staff = directory;
    }

    boolean departed(String actorId) {
        return staff != null && staff.departed(actorId);
    }

    public DemoAccounts(boolean enabled, PasswordEncoder encoder) {
        this(enabled, false, encoder);
    }

    @Autowired
    public DemoAccounts(@Value("${educat.development-login:false}") boolean enabled,
                        @Value("${educat.synthetic-appointments:false}") boolean syntheticAppointments,
                        PasswordEncoder encoder) {
        this.enabled = enabled;
        this.appointmentsEnabled = enabled && syntheticAppointments;
        this.passwordHash = encoder.encode("admin");
    }

    public boolean enabled() { return enabled; }
    boolean appointmentsEnabled() { return appointmentsEnabled; }
    public boolean isDemoUsername(String username) { return APPOINTMENT_FAMILY_ALIAS.equals(username) || IDENTITIES.containsKey(username); }

    public UserDetails load(String username, JdbcUserDetailsManager permanentUsers) {
        if (APPOINTMENT_FAMILY_ID.equals(username) || (APPOINTMENT_FAMILY_ALIAS.equals(username) && !appointmentsEnabled))
            throw new UsernameNotFoundException("Appointment demo login is unavailable");
        if (DemoPolicy.MANAGER.equals(username) && managerHash!=null && !permanentUsers.userExists(username))
            return User.withUsername(username).password(managerHash).roles("ADMIN").build();
        String actorId = APPOINTMENT_FAMILY_ALIAS.equals(username) ? APPOINTMENT_FAMILY_ID : IDENTITIES.get(username);
        if (actorId == null) return permanentUsers.loadUserByUsername(username);
        if (!enabled || !settings().on("active") || departed(actorId)) throw new UsernameNotFoundException("Development login is disabled");
        String role = (String) ApiController.actor(actorId).get("role");
        return User.withUsername(actorId).password(passwordHash)
            .roles(role.toUpperCase(java.util.Locale.ROOT)).build();
    }

    public Map<String,Object> configuration() {
        var mode=settings();
        if (!enabled || !mode.on("active")) return Map.of("enabled", false);
        var users = new ArrayList<Map<String,String>>();
        for (String name : USERNAMES) {
            String id = IDENTITIES.get(name);
            if (!departed(id)) users.add(loginOption(name, id));
        }
        if (appointmentsEnabled) users.add(loginOption(APPOINTMENT_FAMILY_ALIAS, APPOINTMENT_FAMILY_ID));
        return Map.of("enabled", true, "options",mode.options(),"revision",mode.version(),"users", List.copyOf(users), "password", "admin");
    }

    private static Map<String,String> loginOption(String login, String actor) {
        return Map.of("username", login, "label", (String) ApiController.actor(actor).get("label"));
    }
}
