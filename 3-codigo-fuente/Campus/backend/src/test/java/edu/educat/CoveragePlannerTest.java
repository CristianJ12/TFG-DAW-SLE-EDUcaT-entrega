package edu.educat;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class CoveragePlannerTest {
    private static final LocalDate DATE = LocalDate.of(2026,12,16);

    private CoveragePlanner.Slot slot(boolean consult, List<String> order) {
        return new CoveragePlanner.Slot("id",DATE,LocalTime.of(9,0),LocalTime.of(9,50),
            "Ciencias","4A","Aula",order,consult);
    }

    private CoveragePlanner.Duty duty(int id,String name,String kind,int day,int week,int last) {
        return new CoveragePlanner.Duty("user-"+id,id,name,kind,day,week,
            last==0 ? null : DATE.minusDays(last).atTime(10,30));
    }

    @Test void priorityThenMinutesThenRotationAndName() {
        var plan=CoveragePlanner.rank("head",slot(false,CoveragePlanner.DEFAULT),List.of(
            duty(1,"Raúl","BLACK",0,0,0), duty(2,"Blanca","GREEN",50,50,0),
            duty(3,"Luz","GREEN",0,190,0),duty(4,"Bruno","GREEN",0,80,2),
            duty(5,"Carlos","GREEN",0,80,4),duty(6,"Lola","GREEN",0,80,0),
            duty(7,"Juan","GREEN",0,80,0),duty(8,"Lucía","PT",0,0,0),
            duty(7,"Juan","BLACK",0,80,0)),false,false);
        assertEquals(List.of(7L,6L,5L,4L,3L,2L,1L,8L),
            plan.candidates().stream().map(CoveragePlanner.Duty::person).toList());
        assertEquals("AVAILABLE",plan.status());
    }

    @Test void exceptionsRequireChoiceOnlyForSharedFirstPriority() {
        var special=slot(true,List.of("PT","BLACK","GREEN"));
        var duties=List.of(duty(1,"Luz","GREEN",0,0,0),duty(2,"Julio","PT",50,150,0),
            duty(3,"Elena","PT",0,0,0));
        var one=CoveragePlanner.rank("h",special,duties.subList(0,2),false,false);
        assertEquals("AVAILABLE",one.status());
        assertEquals(2L,one.candidates().getFirst().person());
        var two=CoveragePlanner.rank("h",special,duties,false,false);
        assertEquals("CONSULT",two.status());
        assertEquals(3L,two.candidates().getFirst().person());
        assertThrows(ApiException.class,()->two.selected(one.token(duties.get(1))));
        assertEquals("UNCOVERED",CoveragePlanner.rank("h",special,List.of(),false,false).status());
        assertEquals("PENDING",CoveragePlanner.rank("h",special,duties,true,false).status());
        assertEquals("ASSIGNED",CoveragePlanner.rank("h",special,duties,false,true).status());
    }
}
