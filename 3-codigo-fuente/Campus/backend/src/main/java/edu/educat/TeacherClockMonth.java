package edu.educat;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

/** El día procede del calendario de cada reloj. Las marcas son instantes UTC. */
record TeacherClockMonth(String day, List<Row> days) {
    record Row(String day, String entry, String exit) {}

    static Row row(ResultSet rs, int index) throws SQLException {
        var date = rs.getObject("clock_day", LocalDate.class);
        var entry = rs.getObject("entered_at", OffsetDateTime.class);
        var exit = rs.getObject("exited_at", OffsetDateTime.class);
        return new Row(date.toString(), entry.toInstant().toString(), exit == null ? null : exit.toInstant().toString());
    }
}
