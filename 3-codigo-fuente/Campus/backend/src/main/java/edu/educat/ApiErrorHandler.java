package edu.educat;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
public class ApiErrorHandler {
    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String,String>> status(ResponseStatusException error) {
        String message=error.getReason()==null?"No se pudo completar la solicitud.":error.getReason();
        String code=error instanceof ApiException api?api.code():error.getStatusCode().value()==404?"not_found":"request_failed";
        return ResponseEntity.status(error.getStatusCode()).body(Map.of("message",message,"code",code));
    }
    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String,String>> invalid(IllegalArgumentException error) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message","Solicitud no válida.","code","invalid_input"));
    }
}
