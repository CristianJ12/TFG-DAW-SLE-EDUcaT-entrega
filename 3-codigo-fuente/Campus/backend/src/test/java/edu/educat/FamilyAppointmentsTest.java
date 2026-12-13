package edu.educat;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;

class FamilyAppointmentsTest {
    private static final Instant START = Instant.parse("2026-11-09T12:00:00Z");
    private final Map<String,Object> family = new LinkedHashMap<>();
    private final ObjectMapper mapper = new ObjectMapper();

    @Test void eitherDemoPartyCanRequestButOnlyTheOtherCanConfirm() {
        for (String actor : List.of("u-family", "u-tutor")) {
            family.clear();
            String other = actor.equals("u-family") ? "u-tutor" : "u-family";
            run("family-appointment", request("slot-1"), actor, START);
            var row = rows(other, "appointments", START).get(0);
            var id = Map.<String,Object>of("id", row.get("id"));
            assertEquals(actor, row.get("requestedBy"));
            assertEquals(2, rows(other, "slots", START).size());
            assertThrows(ApiException.class, () -> run("family-appointment", request("slot-1"), other, START));
            assertThrows(ApiException.class, () -> run("family-tutor-confirm", id, actor, START));
            assertEquals("Pendiente de confirmación", rows(actor, "appointments", START).get(0).get("status"));
            run("family-tutor-confirm", id, other, START);
            assertEquals("Confirmada", rows(actor, "appointments", START).get(0).get("status"));
            assertEquals(2, rows(actor, "slots", START).size());
        }
    }

    @Test void counterproposalReleasesOriginalAndCanBeAcceptedJustBeforeItsOwnDeadline() {
        run("family-appointment", request("slot-1"), "u-tutor", START);
        var row = rows("u-family", "appointments", START).get(0);
        var id = Map.<String,Object>of("id", row.get("id"));
        Instant proposed = START.plusSeconds(3600);
        var move = Map.<String,Object>of("id", row.get("id"), "slotId", "slot-2");
        assertThrows(ApiException.class, () -> run("family-tutor-propose", move, "u-tutor", proposed));
        run("family-tutor-propose", move, "u-family", proposed);
        var slots = rows("u-tutor", "slots", proposed);
        assertTrue(slots.stream().anyMatch(slot -> "slot-1".equals(slot.get("id"))));
        assertFalse(slots.stream().anyMatch(slot -> "slot-2".equals(slot.get("id"))));
        Instant deadline = proposed.plusSeconds(48 * 3600);
        assertEquals(deadline.toString(), rows("u-tutor", "appointments", proposed).get(0).get("deadline"));
        assertThrows(ApiException.class, () -> run("family-accept-time", id, "u-family", proposed));
        run("family-accept-time", id, "u-tutor", deadline.minusMillis(1));
        assertEquals("Confirmada", rows("u-family", "appointments", deadline).get(0).get("status"));
    }

    @Test void exactExpiryRejectsAcceptanceAndMakesTheSlotBookableOnce() {
        run("family-appointment", request("slot-1"), "u-family", START);
        var row = rows("u-tutor", "appointments", START).get(0);
        var id = Map.<String,Object>of("id", row.get("id"));
        run("family-tutor-propose", Map.of("id", row.get("id"), "slotId", "slot-2"), "u-tutor", START);
        Instant boundary = START.plusSeconds(48 * 3600);
        assertEquals(2, rows("u-family", "slots", boundary.minusMillis(1)).size());
        assertThrows(ApiException.class, () -> run("family-accept-time", id, "u-family", boundary));
        assertEquals("Propuesta caducada", rows("u-family", "appointments", boundary).get(0).get("status"));
        assertEquals(3, rows("u-family", "slots", boundary).size());
        run("family-appointment", request("slot-2"), "u-tutor", boundary);
        assertEquals(2, rows("u-family", "slots", boundary).size());
    }

    @Test void neitherNonDemoSessionNorOtherActorCanSeeOrMutateTheFixture() {
        assertFalse(FamilyAppointments.allowed("u-family", false));
        assertTrue(FamilyAppointments.view(family, "u-family", false, clock(START)).isEmpty());
        assertTrue(FamilyAppointments.view(family, "u-admin", true, clock(START)).isEmpty());
        assertThrows(ApiException.class, () -> FamilyAppointments.execute(family, "family-appointment", request("slot-1"), "u-family", false, clock(START)));
        assertThrows(ApiException.class, () -> run("family-appointment", request("slot-1"), "u-teacher", START));
        assertTrue(family.isEmpty());
    }

    @Test void distinctFamiliesRaceForOneSlotWithOneWinnerAndNoLoserMutation() throws Exception {
        var first = "u-family";
        var second = "u-family-appointments-2";
        var ready = new CountDownLatch(2);
        var start = new CountDownLatch(1);
        try (var workers = Executors.newFixedThreadPool(2)) {
            var results = List.of(first, second).stream().map(actor -> workers.submit(() -> {
                ready.countDown();
                assertTrue(start.await(5, TimeUnit.SECONDS));
                // The caller serializes the aggregate, as ReviewState does with its transaction lock.
                synchronized (family) {
                    String before = mapper.writeValueAsString(family);
                    try {
                        run("family-appointment", request("slot-1"), actor, START);
                        return true;
                    } catch (ApiException ex) {
                        assertEquals(409, ex.getStatusCode().value());
                        assertEquals("slot_taken", ex.code());
                        assertEquals("Hueco no disponible", ex.getReason());
                        assertEquals(before, mapper.writeValueAsString(family));
                        return false;
                    }
                }
            })).toList();
            boolean bothReady = ready.await(5, TimeUnit.SECONDS);
            start.countDown();
            assertTrue(bothReady);
            boolean firstWon = results.get(0).get(5, TimeUnit.SECONDS);
            boolean secondWon = results.get(1).get(5, TimeUnit.SECONDS);
            assertNotEquals(firstWon, secondWon);
            String winner = firstWon ? first : second;
            String loser = firstWon ? second : first;
            var booking = rows(winner, "appointments", START).get(0);
            assertEquals(winner, booking.get("familyId"));
            assertEquals(winner, booking.get("requestedBy"));
            assertEquals(List.of(booking), rows("u-tutor", "appointments", START));
            assertTrue(rows(loser, "appointments", START).isEmpty());
            assertEquals(List.of("slot-2", "slot-3"), rows(loser, "slots", START).stream().map(slot -> slot.get("id")).toList());
        }
    }

    @Test void tutorCanTargetSecondFamilyButFirstFamilyCannotReadOrRespondToItsBooking() throws Exception {
        var second = "u-family-appointments-2";
        var input = new LinkedHashMap<>(request("slot-1"));
        input.put("familyId", second);
        assertFalse(FamilyAppointments.allowed(second, false));
        var forged = assertThrows(ApiException.class, () -> run("family-appointment", input, "u-family", START));
        assertEquals(403, forged.getStatusCode().value());
        assertTrue(family.isEmpty());
        var unknown = new LinkedHashMap<>(input);
        unknown.put("familyId", "outside-demo");
        assertEquals(403, assertThrows(ApiException.class, () -> run("family-appointment", unknown, "u-tutor", START)).getStatusCode().value());
        assertTrue(family.isEmpty());
        run("family-appointment", input, "u-tutor", START);
        var booking = rows(second, "appointments", START).get(0);
        assertEquals(second, booking.get("familyId"));
        assertEquals("s-appointments-demo-2", booking.get("studentId"));
        assertTrue(rows("u-family", "appointments", START).isEmpty());
        var id = Map.<String,Object>of("id", booking.get("id"));
        var move = Map.<String,Object>of("id", booking.get("id"), "slotId", "slot-2");
        String before = mapper.writeValueAsString(family);
        for (String action : List.of("family-tutor-confirm", "family-tutor-propose", "family-accept-time")) {
            var error = assertThrows(ApiException.class, () -> run(action, action.endsWith("propose") ? move : id, "u-family", START));
            assertEquals(404, error.getStatusCode().value());
            assertEquals("not_found", error.code());
            assertEquals("Tutoría no encontrada", error.getReason());
            assertEquals(before, mapper.writeValueAsString(family));
        }
        run("family-tutor-propose", move, second, START);
        Instant deadline = START.plusSeconds(48 * 3600);
        assertEquals(deadline.toString(), rows(second, "appointments", START).get(0).get("deadline"));
        assertThrows(ApiException.class, () -> run("family-accept-time", id, second, START));
        run("family-accept-time", id, "u-tutor", deadline.minusMillis(1));
        assertEquals("Confirmada", rows(second, "appointments", deadline).get(0).get("status"));
        assertTrue(rows("u-family", "appointments", deadline).isEmpty());
    }

    private static Map<String,Object> request(String slot) {
        return Map.of("slotId", slot, "title", "Demo", "description", "Synthetic discussion");
    }

    private void run(String action, Map<String,Object> input, String actor, Instant at) {
        FamilyAppointments.execute(family, action, input, actor, true, clock(at));
    }

    @SuppressWarnings("unchecked")
    private List<Map<String,Object>> rows(String actor, String key, Instant at) {
        return (List<Map<String,Object>>) FamilyAppointments.view(family, actor, true, clock(at)).get(key);
    }

    private static Clock clock(Instant at) { return Clock.fixed(at, ZoneOffset.UTC); }
}
