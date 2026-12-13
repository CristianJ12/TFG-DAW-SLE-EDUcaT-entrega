package edu.educat;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CommandRulesTest {
    @Test void attendanceAcceptsOnlySourceStatuses() {
        assertTrue(CommandRules.validAttendance("Presente"));
        assertTrue(CommandRules.validAttendance("Ausente"));
        assertTrue(CommandRules.validAttendance("Tardanza"));
        assertTrue(CommandRules.validAttendance("Justificada"));
        assertTrue(CommandRules.validAttendance("Se ha ido"));
        assertFalse(CommandRules.validAttendance("Justificado"));
    }

    @Test void marksMustBeFiniteAndBetweenZeroAndTen() {
        assertTrue(CommandRules.validMark(0));
        assertTrue(CommandRules.validMark(10));
        assertFalse(CommandRules.validMark(-0.1));
        assertFalse(CommandRules.validMark(10.1));
        assertFalse(CommandRules.validMark(Double.NaN));
    }
}
