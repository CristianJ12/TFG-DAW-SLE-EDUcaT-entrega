package edu.educat;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;

/** A UTC day of clock marks belonging to the sole permitted synthetic account. */
final class TeacherClock {
    enum Action { IN, OUT }

    record Marks(Instant entry, Instant exit) {
        static final Marks EMPTY = new Marks(null, null);
    }

    record Result(String code, Marks marks) { }

    static LocalDate dayOf(Instant timestamp) {
        return timestamp.atOffset(ZoneOffset.UTC).toLocalDate();
    }

    private TeacherClock() { }
}
