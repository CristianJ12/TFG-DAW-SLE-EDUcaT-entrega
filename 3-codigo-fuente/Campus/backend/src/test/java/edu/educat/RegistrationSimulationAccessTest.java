package edu.educat;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.MapPropertySource;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.mock.web.MockServletContext;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class RegistrationSimulationAccessTest {
    private static final String PAGE = "/alta-simulacion/index.html";
    private static final String UNAUTHORIZED = "{\"message\":\"Autenticación requerida.\",\"code\":\"unauthorized\"}";
    private static final String FORBIDDEN = "{\"message\":\"No tienes permiso para esta acción.\",\"code\":\"forbidden\"}";

    @Test void anonymousLabGetServesTheStaticPageWithoutASession() throws Exception {
        try (var app = new App(Map.of("EDUCAT_REGISTRATION_SIMULATION", "true", "server.address", "127.0.0.1"))) {
            var response = app.http.perform(get(PAGE).with(RegistrationSimulationAccessTest::loopback))
                .andExpect(status().isOk()).andExpect(content().string(containsString("Registro del centro EDUcaT")))
                .andReturn();
            assertNull(response.getRequest().getSession(false));
            assertNull(response.getResponse().getHeader("Set-Cookie"));
        }
    }

    @Test void flagAndLoopbackBindAreRequired() throws Exception {
        for (Map<String, Object> props : java.util.List.of(
                Map.<String, Object>of("server.address", "127.0.0.1"),
                Map.<String, Object>of("EDUCAT_REGISTRATION_SIMULATION", "true"),
                Map.<String, Object>of("EDUCAT_REGISTRATION_SIMULATION", "true", "server.address", "0.0.0.0"))) {
            try (var app = new App(props)) {
                app.http.perform(get(PAGE).with(RegistrationSimulationAccessTest::loopback))
                    .andExpect(status().isUnauthorized()).andExpect(content().json(UNAUTHORIZED));
            }
        }
    }

    @Test void forwardedMetadataCannotAuthorizeTheLab() throws Exception {
        try (var app = new App(Map.of("EDUCAT_REGISTRATION_SIMULATION", "true", "server.address", "127.0.0.1"))) {
            app.http.perform(get(PAGE).with(RegistrationSimulationAccessTest::loopback).with(request -> {
                request.setRemoteAddr("192.0.2.10");
                return request;
            }).header("X-Forwarded-For", "127.0.0.1"))
                .andExpect(status().isUnauthorized()).andExpect(content().json(UNAUTHORIZED));
            app.http.perform(get(PAGE).with(RegistrationSimulationAccessTest::loopback)
                .header("Forwarded", "for=127.0.0.1"))
                .andExpect(status().isUnauthorized()).andExpect(content().json(UNAUTHORIZED));
        }
    }

    @Test void noSiblingOrOtherMethodIsMadePublicAndLoginCsrfStaysEnabled() throws Exception {
        try (var app = new App(Map.of("EDUCAT_REGISTRATION_SIMULATION", "true", "server.address", "127.0.0.1"))) {
            for (String path : new String[]{"/alta-simulacion/otro.html", "/api/bootstrap"}) {
                app.http.perform(get(path).with(RegistrationSimulationAccessTest::loopback))
                    .andExpect(status().isUnauthorized()).andExpect(content().json(UNAUTHORIZED));
            }
            app.http.perform(head(PAGE).with(RegistrationSimulationAccessTest::loopback))
                .andExpect(status().isUnauthorized());
            for (String path : new String[]{PAGE, "/api/auth/login"}) {
                app.http.perform(post(path).with(RegistrationSimulationAccessTest::loopback))
                    .andExpect(status().isForbidden()).andExpect(content().json(FORBIDDEN));
            }
        }
    }

    @Test void restrictedFamilySessionStillCannotEnterTheSimulation() throws Exception {
        try (var app = new App(Map.of("EDUCAT_REGISTRATION_SIMULATION", "true", "server.address", "127.0.0.1"))) {
            var actor = UsernamePasswordAuthenticationToken.authenticated(DemoAccounts.APPOINTMENT_FAMILY_ID, null, java.util.List.of());
            actor.setDetails(DemoAccounts.SESSION_MARKER);
            var securityContext = SecurityContextHolder.createEmptyContext();
            securityContext.setAuthentication(actor);
            var session = new MockHttpSession(app.context.getServletContext());
            session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, securityContext);
            app.http.perform(get(PAGE).session(session).with(RegistrationSimulationAccessTest::loopback))
                .andExpect(status().isForbidden()).andExpect(content().json(FORBIDDEN));
        }
    }

    private static MockHttpServletRequest loopback(MockHttpServletRequest request) {
        request.setRemoteAddr("127.0.0.1");
        request.setLocalAddr("127.0.0.1");
        request.setServerName("127.0.0.1");
        return request;
    }

    private static final class App implements AutoCloseable {
        final AnnotationConfigWebApplicationContext context = new AnnotationConfigWebApplicationContext();
        final MockMvc http;

        App(Map<String, Object> props) {
            context.setServletContext(new MockServletContext());
            context.getEnvironment().getPropertySources().addFirst(new MapPropertySource("lab-test", props));
            context.register(Config.class);
            context.refresh();
            http = MockMvcBuilders.webAppContextSetup(context)
                .addFilters(context.getBean(FilterChainProxy.class)).build();
        }

        @Override public void close() { context.close(); }
    }

    @Configuration(proxyBeanMethods = false)
    @EnableWebMvc
    @EnableWebSecurity
    static class Config implements WebMvcConfigurer {
        @Override public void addResourceHandlers(ResourceHandlerRegistry resources) {
            resources.addResourceHandler("/**").addResourceLocations("classpath:/static/");
        }

        @Bean SecurityFilterChain filter(HttpSecurity http) throws Exception {
            return new SecurityConfiguration().security(http, new ObjectMapper(),
                new DemoAccounts(true, true, new BCryptPasswordEncoder(4)));
        }
    }
}
