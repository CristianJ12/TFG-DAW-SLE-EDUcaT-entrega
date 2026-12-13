package edu.educat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CoveragePlanningTest {
    private static final ObjectMapper JSON=new ObjectMapper();
    private static Map<String,String> absent(int id,String from,String to) {
        return Map.of("teacherId","ejemplo-"+id,"from",from,"to",to);
    }
    private static JsonNode trial(List<Map<String,String>> absences,List<Map<String,Object>> replies) {
        var input=CoveragePlanning.parse(Map.of("date","2027-02-08","absences",absences,"answers",replies),false);
        return JSON.valueToTree(CoverageExample.preview(input));
    }
    @Test void simultaneousAbsencesNeverConsumeTheSamePersonOrAnUnlistedTeacher() {
        var people=List.of(absent(1,"",""),absent(2,"",""));
        var result=trial(people,List.of());
        assertFalse(result.path("canApply").asBoolean());
        var rows=result.path("rows");
        assertEquals("Celia Abril",rows.get(0).path("teacher").asText());
        assertEquals("Damián Luz",rows.get(1).path("teacher").asText());
        assertTrue(rows.toString().contains("Apoyo que puede cederse"));
        assertTrue(rows.toString().contains("Avisar a la docente pertinente"));
        assertTrue(rows.toString().contains("Elección pendiente"));
        assertTrue(rows.toString().contains("Asignatura y grupo por confirmar"));
        assertTrue(trial(List.of(absent(3,"","")),List.of()).toString().contains("alumnado que se queda"));
        assertEquals(result,trial(people.reversed(),List.of()));
        var all=trial(List.of(absent(1,"08:30","08:40"),absent(3,"",""),absent(4,"",""),
            absent(5,"",""),absent(6,"","")),List.of());
        assertEquals("Sin cobertura: requiere revisión",all.at("/rows/0/status").asText());
    }
    @Test void shortAbsenceIncludesEveryScheduledPartAndAllowsDifferentTeachers() {
        var result=trial(List.of(absent(1,"09:30","09:31")),List.of()).path("rows");
        assertEquals(2,result.size());
        assertEquals("09:20–09:45",result.get(0).path("time").asText());
        assertEquals("09:45–10:10",result.get(1).path("time").asText());
        assertNotEquals(result.get(0).path("teacher"),result.get(1).path("teacher"));
    }
    @Test void noResponseIsNotARefusalAndTheSpecialOrderPrecedesColors() {
        var people=List.of(absent(1,"11:10","11:13"));
        var pending=trial(people,List.of());
        assertEquals("Consulta pendiente",pending.at("/rows/0/status").asText());
        String family=pending.at("/questions/0/id").asText();
        assertEquals("Joel Olmo",trial(people,List.of(Map.of("id",family,"value",true))).at("/rows/0/teacher").asText());
        var no=Map.<String,Object>of("id",family,"value",false);
        var second=trial(people,List.of(no));
        assertEquals("Consulta pendiente",second.at("/rows/0/status").asText());
        String presence=second.at("/questions/1/id").asText();
        assertEquals("Aitana Sol",trial(people,List.of(no,Map.of("id",presence,"value",true))).at("/rows/0/teacher").asText());
        assertEquals("Sergio Río",trial(people,List.of(no,Map.of("id",presence,"value",false))).at("/rows/0/teacher").asText());
    }
    @Test void invalidDatesUnknownPeopleAndMalformedIntervalsAreRejected() {
        assertThrows(ApiException.class,()->trial(List.of(absent(9,"","")),List.of()));
        assertThrows(ApiException.class,()->trial(List.of(absent(1,"11:30","11:00")),List.of()));
        assertThrows(ApiException.class,()->trial(List.of(absent(2,"11:30","")),List.of()));
        assertThrows(ApiException.class,()->trial(List.of(absent(1,"","")),List.of(Map.of("id","fake","value",true))));
    }
}
