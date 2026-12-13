package edu.educat;

import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.context.ApplicationContext;
import java.util.UUID;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.JdbcUserDetailsManager;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.web.SecurityFilterChain;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Configuration
public class SecurityConfiguration {
    @Bean PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(); }

    @Bean JdbcUserDetailsManager users(JdbcTemplate jdbc) {
        JdbcUserDetailsManager manager = new JdbcUserDetailsManager(jdbc.getDataSource());
        manager.setEnableAuthorities(true);
        return manager;
    }

    @Bean CommandLineRunner seedAccounts(JdbcUserDetailsManager users, JdbcTemplate jdbc, PasswordEncoder encoder,
                                         DemoAccounts demos, PlatformTransactionManager transactionManager) {
        if (!demos.enabled()) return args -> {};
        String database = jdbc.queryForObject("SELECT current_database()", String.class);
        if (database == null || !database.matches("educat_demo_[a-z0-9_]+")) {
            throw new IllegalStateException("El acceso de demostración requiere una base PostgreSQL dedicada educat_demo_<sufijo>.");
        }
        TransactionTemplate transactions = new TransactionTemplate(transactionManager);
        return args -> transactions.executeWithoutResult(status -> {
            Object[][] accounts = {
                {"u-admin","Vera Torres","admin","Administración",null,null},
                {"u-director","Inés Navarro","director","Dirección",null,null},
                {"u-head","Hugo Martín","head","Jefatura de estudios",null,null},
                {"u-teacher","Mateo Soler","teacher","Profesorado",null,"3A"},
                {"u-tutor","Clara Romero","tutor","Tutoría",null,"3A"},
                {"u-family","Elena Vega","family","Familia","s1","3A"},
                {"u-student","Lucía Vega","student","Alumnado","s1","3A"},
                {"u-student-normal","Daniel Ríos","student","Alumnado","s2","3A"}
            };
            for (Object[] account : accounts) {
                String id = (String) account[0];
                if (users.userExists(id)) {
                    if (!Boolean.FALSE.equals(jdbc.queryForObject("SELECT enabled FROM users WHERE username=?", Boolean.class, id))) {
                        throw new IllegalStateException("La base de demostración contiene una cuenta ficticia habilitada. Usa una base nueva.");
                    }
                } else {
                    // These records support domain relationships; demo login uses temporary aliases.
                    users.createUser(User.withUsername(id)
                        .password(encoder.encode(UUID.randomUUID().toString()))
                        .authorities(List.of()).disabled(true).build());
                }
                jdbc.update("INSERT INTO accounts(id,name,role,label,student_id,group_id) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING", account);
            }
        });
    }

    @Bean AuthenticationManager authenticationManager(JdbcUserDetailsManager users,
                                                       PasswordEncoder encoder, DemoAccounts demos) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider();
        provider.setPasswordEncoder(encoder);
        provider.setUserDetailsService(username -> demos.load(username, users));
        AuthenticationManager delegate = new ProviderManager(provider);
        return request -> {
            org.springframework.security.core.Authentication auth = delegate.authenticate(request);
            if (demos.isDemoUsername(request.getName()) && auth instanceof AbstractAuthenticationToken token)
                token.setDetails(DemoAccounts.SESSION_MARKER);
            return auth;
        };
    }

    private static boolean directLabRequest(HttpServletRequest request) {
        return "127.0.0.1".equals(request.getLocalAddr())
            && "127.0.0.1".equals(request.getRemoteAddr())
            && "127.0.0.1".equals(request.getServerName())
            && Collections.list(request.getHeaderNames()).stream()
                .map(header -> header.toLowerCase(Locale.ROOT))
                .noneMatch(header -> header.equals("forwarded") || header.equals("via")
                    || header.startsWith("x-forwarded-"));
    }

    @Bean SecurityFilterChain security(HttpSecurity http,ObjectMapper mapper, DemoAccounts demos) throws Exception {
        var paths = PathPatternRequestMatcher.withDefaults();
        var sessionLogout = paths.matcher(HttpMethod.POST, "/api/auth/logout");
        var registrationPage = paths.matcher(HttpMethod.GET, "/alta-simulacion/index.html");
        var environment = http.getSharedObject(ApplicationContext.class).getEnvironment();
        boolean registrationLab = "true".equals(environment.getProperty("EDUCAT_REGISTRATION_SIMULATION"))
            && "127.0.0.1".equals(environment.getProperty("server.address"))
            && "none".equalsIgnoreCase(environment.getProperty("server.forward-headers-strategy", "none"));
        var appointmentSessionPaths = List.of(
            paths.matcher(HttpMethod.GET, "/"), paths.matcher(HttpMethod.GET, "/index.html"), paths.matcher(HttpMethod.GET, "/assets/**"),
            paths.matcher(HttpMethod.GET, "/api/auth/csrf"), paths.matcher(HttpMethod.GET, "/api/bootstrap"),
            paths.matcher(HttpMethod.POST, "/api/commands/family-appointment"), paths.matcher(HttpMethod.POST, "/api/commands/family-tutor-confirm"),
            paths.matcher(HttpMethod.POST, "/api/commands/family-tutor-propose"), paths.matcher(HttpMethod.POST, "/api/commands/family-accept-time"));
        http.addFilterBefore(new DemoSessionFilter(demos), AuthorizationFilter.class)
            .csrf(Customizer.withDefaults())
            .authorizeHttpRequests(auth -> auth
                // Match the restricted principal first; all other paths fail closed for this session.
                .requestMatchers(request -> {
                    var actor = SecurityContextHolder.getContext().getAuthentication();
                    return actor != null && DemoAccounts.APPOINTMENT_FAMILY_ID.equals(actor.getName());
                }).access((authentication, context) -> {
                    var actor = authentication.get();
                    // A marked session may still close with CSRF after appointment access is revoked.
                    return new AuthorizationDecision(actor.isAuthenticated()
                        && DemoAccounts.SESSION_MARKER.equals(actor.getDetails())
                        && (sessionLogout.matches(context.getRequest()) || (demos.appointmentsEnabled()
                            && appointmentSessionPaths.stream().anyMatch(path -> path.matches(context.getRequest())))));
                })
                .requestMatchers(registrationPage).access((authentication, context) ->
                    new AuthorizationDecision(registrationLab && directLabRequest(context.getRequest()) && demos.settings().on("registration")))
                .requestMatchers(paths.matcher("/alta-simulacion/**")).denyAll()
                .requestMatchers("/api/auth/csrf", "/api/auth/login", "/api/auth/demo", "/health", "/actuator/health").permitAll()
                .requestMatchers(HttpMethod.GET, "/", "/index.html", "/assets/**").permitAll()
                .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll()
                .requestMatchers(request -> {
                    var authn = SecurityContextHolder.getContext().getAuthentication();
                    return authn != null && DemoPolicy.MANAGER.equals(authn.getName()) && demos.privateAccess();
                }).access((authentication,context) -> new AuthorizationDecision(DemoPolicy.manager(authentication.get())
                    && (paths.matcher(HttpMethod.GET,"/api/bootstrap").matches(context.getRequest())
                        || paths.matcher(HttpMethod.POST,"/api/admin/demo").matches(context.getRequest())
                        || sessionLogout.matches(context.getRequest()))))
                .requestMatchers(request -> {
                    var actor = SecurityContextHolder.getContext().getAuthentication();
                    return actor != null && actor.getName().startsWith("staff-");
                }).access((authentication, context) -> {
                    var request = context.getRequest();
                    var uri = request.getRequestURI();
                    boolean allowed = uri.equals("/api/bootstrap") || uri.equals("/api/messages")
                        || uri.equals("/api/messages/read") || uri.equals("/api/auth/logout");
                    boolean preference = uri.equals("/api/teacher-clock/animation")
                        && ("POST".equals(request.getMethod()) || "GET".equals(request.getMethod()))
                        && authentication.get().getAuthorities().stream().anyMatch(a ->
                            java.util.Set.of("ROLE_TEACHER","ROLE_TUTOR","ROLE_HEAD","ROLE_DIRECTOR").contains(a.getAuthority()));
                    boolean scheduled = TeacherSchedule.nominal(authentication.get()) && (
                        uri.equals("/api/teacher-clock") && ("POST".equals(request.getMethod()) || "GET".equals(request.getMethod()))
                        || paths.matcher(HttpMethod.GET, "/api/teacher-schedule/week").matches(request)
                        || "POST".equals(request.getMethod()) && uri.startsWith("/api/commands/")
                            && TeacherSchedule.handles(uri.substring("/api/commands/".length())));
                    boolean head = authentication.get().getAuthorities().stream()
                        .anyMatch(a -> "ROLE_HEAD".equals(a.getAuthority()));
                    boolean coverage = ScheduledCoverage.nominal(authentication.get()) && (
                        head && ("GET".equals(request.getMethod()) && uri.equals("/api/academic/coverage-offers/issued")
                              || "POST".equals(request.getMethod()) && (
                                  uri.equals("/api/commands/academic-coverage-offer")
                                  || uri.equals("/api/academic/coverage-planning/preview")
                                  || uri.equals("/api/academic/coverage-planning/apply")))
                        || TeacherSchedule.nominal(authentication.get()) && (
                            "GET".equals(request.getMethod()) && uri.equals("/api/academic/coverage-offers")
                            || "POST".equals(request.getMethod()) && uri.equals("/api/commands/academic-coverage-respond")));
                    return new AuthorizationDecision(authentication.get().isAuthenticated() && (allowed || scheduled || coverage || preference));
                })
                .anyRequest().authenticated())
            .formLogin(login -> login.disable())
            .httpBasic(basic -> basic.disable())
            .logout(logout -> logout.disable())
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((request,response,exception)->{
                    if (CampusErrorViews.publicNavigation(request)) {
                        CampusErrorViews.write(response, 404);
                        return;
                    }
                    response.setStatus(401); response.setContentType("application/json");
                    response.setCharacterEncoding(StandardCharsets.UTF_8.name());
                    mapper.writeValue(response.getWriter(), java.util.Map.of("message","Autenticación requerida.","code","unauthorized"));
                })
                .accessDeniedHandler((request,response,exception)->{
                    response.setStatus(403); response.setContentType("application/json");
                    response.setCharacterEncoding(StandardCharsets.UTF_8.name());
                    mapper.writeValue(response.getWriter(), java.util.Map.of("message","No tienes permiso para esta acción.","code","forbidden"));
                }));
        return http.build();
    }
}
