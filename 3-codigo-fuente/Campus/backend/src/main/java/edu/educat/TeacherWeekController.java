package edu.educat;

import jakarta.servlet.http.HttpServletResponse;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class TeacherWeekController {
    private final TeacherSchedule schedule;

    TeacherWeekController(TeacherSchedule schedule) {
        this.schedule = schedule;
    }

    @GetMapping("/api/teacher-schedule/week")
    TeacherSchedule.Week week(@RequestParam MultiValueMap<String,String> params, Authentication auth,
                              HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        if (!TeacherSchedule.nominal(auth)) throw TeacherSchedule.denied();
        if (!params.keySet().equals(Set.of("monday")) || params.get("monday").size()!=1) throw invalidWeek();
        String value = params.getFirst("monday");
        if (value==null || !value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) throw invalidWeek();
        LocalDate monday;
        try {
            monday = LocalDate.parse(value);
        } catch (DateTimeParseException invalid) {
            throw invalidWeek();
        }
        if (monday.getYear()<1 || monday.getDayOfWeek()!=DayOfWeek.MONDAY) throw invalidWeek();
        return schedule.week(auth, monday);
    }

    private static ApiException invalidWeek() {
        return new ApiException(HttpStatus.BAD_REQUEST, "Selecciona un lunes válido.", "invalid_week");
    }
}
