package edu.educat;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class EducatApplication {
    public static void main(String[] args) {
        SpringApplication.run(EducatApplication.class, args);
    }
}
