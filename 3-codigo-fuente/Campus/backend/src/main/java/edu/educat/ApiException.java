package edu.educat;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class ApiException extends ResponseStatusException {
    private final String code;
    public ApiException(HttpStatus status,String message,String code){super(status,message);this.code=code;}
    public String code(){return code;}
}
