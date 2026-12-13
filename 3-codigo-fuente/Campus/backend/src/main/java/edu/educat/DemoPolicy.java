package edu.educat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** La instalación habilita el laboratorio. El panel solo puede limitarlo. */
@Component
class DemoPolicy {
    static final String MANAGER = "admin-campus";
    static final String SESSION = "educat.demo.epoch";
    private static final String MODULE = "demo_policy";
    private static final Set<String> KEYS = Set.of("active","badges","registration","practice","samples","coverage");
    private final JdbcTemplate db;
    private final ObjectMapper json;
    private final boolean available;

    DemoPolicy(JdbcTemplate db, ObjectMapper json, @Value("${educat.development-login:false}") boolean available) {
        this.db=db;
        this.json=json;
        this.available=available;
    }

    record Settings(long version, long epoch, Map<String,Boolean> options) {
        boolean on(String key) { return options.get("active") && options.get(key); }
        boolean accepts(Object stamp) {
            return on("active") && (stamp==null ? epoch==0 : Long.valueOf(epoch).equals(stamp));
        }
    }

    static Settings defaults(boolean active) {
        var options=new LinkedHashMap<String,Boolean>();
        for (String key:KEYS) options.put(key,active);
        return new Settings(0,0,Map.copyOf(options));
    }

    Settings read() {
        if (!available) return defaults(false);
        var rows=db.query("SELECT revision,payload::text FROM module_state WHERE module=?", (rs,n)-> {
            try {
                JsonNode payload=json.readTree(rs.getString(2));
                return new Settings(rs.getLong(1),payload.required("epoch").longValue(),options(payload.required("options")));
            } catch (java.io.IOException ex) {
                throw new IllegalStateException("Configuración de Demo no disponible",ex);
            }
        },MODULE);
        return rows.isEmpty()?defaults(true):rows.getFirst();
    }

    private static Map<String,Boolean> options(JsonNode input) {
        if (!input.isObject() || input.size()!=KEYS.size()) throw invalid();
        var values=new LinkedHashMap<String,Boolean>();
        for (String key:KEYS) {
            if (!input.path(key).isBoolean()) throw invalid();
            values.put(key,input.get(key).booleanValue());
        }
        return Map.copyOf(values);
    }

    static boolean manager(Authentication actor) {
        return actor!=null && actor.isAuthenticated() && !DemoAccounts.SESSION_MARKER.equals(actor.getDetails())
            && actor.getAuthorities().stream().anyMatch(a->"ROLE_ADMIN".equals(a.getAuthority()));
    }

    @Transactional
    public Settings save(Authentication auth, JsonNode body) {
        if (!available || !manager(auth)) throw new ApiException(HttpStatus.FORBIDDEN,"Se requiere Administración.","forbidden");
        if (!body.isObject() || body.size()!=2 || !body.path("version").isIntegralNumber()
                || !body.path("version").canConvertToLong()) throw invalid();
        var next=options(body.path("options"));
        var prior=read();
        long revision=body.get("version").longValue();
        if (revision!=prior.version()) throw conflict();
        long epoch=prior.epoch()+(prior.on("active") && !next.get("active")?1:0);
        String payload=json.valueToTree(Map.of("options",next,"epoch",epoch,"updatedBy",auth.getName(),
            "updatedAt",java.time.Instant.now().toString())).toString();
        int count=revision==0
            ? db.update("INSERT INTO module_state(module,revision,payload) VALUES(?,1,?::jsonb) ON CONFLICT DO NOTHING",MODULE,payload)
            : db.update("UPDATE module_state SET revision=revision+1,payload=?::jsonb WHERE module=? AND revision=?",payload,MODULE,revision);
        if (count!=1) throw conflict();
        return new Settings(revision+1,epoch,next);
    }

    private static ApiException invalid() { return new ApiException(HttpStatus.BAD_REQUEST,"Revisa las opciones de Demo.","invalid_fields"); }
    private static ApiException conflict() { return new ApiException(HttpStatus.CONFLICT,"Otra sesión ha cambiado la configuración. Vuelve a cargarla.","version_conflict"); }
}
