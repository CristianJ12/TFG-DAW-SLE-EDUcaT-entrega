package edu.educat;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class DemoLoginController {
    private final DemoAccounts accounts;
    public DemoLoginController(DemoAccounts accounts) { this.accounts = accounts; }

    @org.springframework.beans.factory.annotation.Autowired(required=false)
    private DemoPolicy policy;

    @org.springframework.web.bind.annotation.PostMapping("/api/admin/demo")
    DemoPolicy.Settings save(org.springframework.security.core.Authentication actor,
            @org.springframework.web.bind.annotation.RequestBody com.fasterxml.jackson.databind.JsonNode settings) {
        if (policy==null) throw new ApiException(org.springframework.http.HttpStatus.FORBIDDEN,"Función no disponible.","forbidden");
        return policy.save(actor,settings);
    }

    @GetMapping("/api/auth/demo")
    public Map<String,Object> configuration() { return accounts.configuration(); }
}
