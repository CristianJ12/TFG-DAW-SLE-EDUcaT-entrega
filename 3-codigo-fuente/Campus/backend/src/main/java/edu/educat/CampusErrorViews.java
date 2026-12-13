package edu.educat;

import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Map;
import org.springframework.boot.autoconfigure.web.servlet.error.ErrorViewResolver;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.ModelAndView;
import org.springframework.web.servlet.View;

@Component
class CampusErrorViews implements ErrorViewResolver {
    @Override
    public ModelAndView resolveErrorView(HttpServletRequest request, HttpStatus status, Map<String, Object> model) {
        Object source = request.getAttribute(RequestDispatcher.ERROR_REQUEST_URI);
        if (!(source instanceof String uri) || uri.equals("/api") || uri.startsWith("/api/")) return null;
        int code = status.value();
        if (code != 404 && !status.is5xxServerError()) return null;
        return new ModelAndView((View) (attributes, incoming, response) ->
            write(response, code));
    }

    static boolean publicNavigation(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String accept = request.getHeader("Accept");
        return "GET".equals(request.getMethod()) && accept != null && accept.contains("text/html")
            && !(uri.equals("/api") || uri.startsWith("/api/") || uri.equals("/error"))
            && !uri.startsWith("/actuator") && !uri.startsWith("/alta-simulacion");
    }

    static void write(HttpServletResponse response, int status) throws IOException {
        var file = new ClassPathResource(
            "static/assets/" + (status == 404 ? "error-404.html" : "error-500.html"));
        response.setStatus(status);
        response.setContentType("text/html; charset=UTF-8");
        try (var source = file.getInputStream()) {
            source.transferTo(response.getOutputStream());
        }
    }
}
