package edu.educat;

import java.io.IOException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/** Reject persisted demo sessions after development access has been disabled. */
final class DemoSessionFilter extends OncePerRequestFilter {
    private final DemoAccounts accounts;
    DemoSessionFilter(DemoAccounts accounts) { this.accounts = accounts; }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean demo=auth!=null && DemoAccounts.SESSION_MARKER.equals(auth.getDetails());
        var session=request.getSession(false);
        var mode=demo?accounts.settings():null;
        if (auth != null && auth.isAuthenticated()
                && ((demo && (!accounts.enabled() || session==null || !mode.accepts(session.getAttribute(DemoPolicy.SESSION))))
                    || (!"anonymousUser".equals(auth.getName()) && accounts.departed(auth.getName())))) {
            SecurityContextHolder.clearContext();
            if (request.getSession(false) != null) request.getSession(false).invalidate();
        } else if (demo) {
            String path=request.getServletPath();
            if ((!mode.on("practice") && (path.startsWith("/api/practice-users") || path.startsWith("/api/academic/demo-subjects")
                    || path.startsWith("/api/academic/commands/") || path.startsWith("/api/academic/records/")))
                    || (!mode.on("samples") && path.startsWith("/api/pd/v1/"))) {
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                return;
            }
        }
        chain.doFilter(request, response);
    }
}
