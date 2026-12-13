package edu.educat;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;

import edu.educat.CoveragePlanner.Duty;
import edu.educat.CoveragePlanner.Slot;
import edu.educat.CoveragePlanning.Rule;

/** Centro de entrenamiento inventado. Ningún id coincide con una cuenta del Campus. */
final class CoverageExample {
    private static final List<String> NAMES=List.of("Iria Mar","Leo Prado","Celia Abril","Damián Luz",
        "Berta Ríos","Joel Olmo","Aitana Sol","Sergio Río");
    private static final LocalDate DATE=LocalDate.of(2027,2,8);
    private record ClassTime(int owner,String from,String to,String subject,String group,
                             String activity,String block) {}
    private record Window(int person,String from,String to,String kind) {}
    private static final List<ClassTime> CLASSES=List.of(
        new ClassTime(1,"08:30","09:15","Taller de lectura","2N","LESSON","a"),
        new ClassTime(2,"08:30","09:15","Cálculo","4S","LESSON","b"),
        new ClassTime(1,"09:20","09:45","Conocimiento del medio","2N","LESSON","c"),
        new ClassTime(1,"09:45","10:10","Conocimiento del medio","2N","LESSON","c"),
        new ClassTime(2,"09:20","10:10","Apoyo digital","4S","SUPPORT","d"),
        new ClassTime(2,"10:20","10:55","Taller compartido","Infantil","COMPANION","e"),
        new ClassTime(1,"11:00","11:30","Expresión oral","2N","LESSON","f"),
        new ClassTime(2,"11:35","12:20","Aula de proyectos","4S","LESSON","g"),
        new ClassTime(1,"12:30","13:10","Matemáticas","2N","LESSON","h"),
        new ClassTime(2,"13:10","13:30","Pendiente","Pendiente","REVIEW","i"),
        new ClassTime(3,"13:10","13:30","Salida didáctica","6N","TRIP","j"),
        new ClassTime(6,"09:20","10:10","Segunda lengua","6N","LESSON","k"));
    private static final List<Window> DUTIES=List.of(
        new Window(3,"08:30","09:45","GREEN"),new Window(4,"08:30","09:15","GREEN"),
        new Window(5,"08:30","10:10","BLACK"),new Window(6,"08:30","09:15","PT"),
        new Window(6,"11:00","11:30","PT"),new Window(7,"11:00","11:30","BLACK"),
        new Window(8,"11:00","11:30","PT"),new Window(4,"11:35","12:20","BLACK"),
        new Window(5,"11:35","12:20","BLACK"),new Window(3,"12:30","13:10","GREEN"),
        new Window(4,"12:30","13:10","GREEN"));
    private static String id(int number) { return "ejemplo-"+number; }
    private static String name(int number) { return NAMES.get(number-1); }
    private static Slot slot(ClassTime c) {
        return new Slot(c.block()+"-"+c.from(),DATE,LocalTime.parse(c.from()),LocalTime.parse(c.to()),
            c.subject(),c.group(),"",CoveragePlanner.DEFAULT,false);
    }

    static Map<String,Object> config() {
        var teachers=java.util.stream.IntStream.rangeClosed(1,NAMES.size())
            .mapToObj(i->Map.of("id",id(i),"name",name(i))).toList();
        return Map.of("demo",true,"days",List.of(Map.of("date",DATE.toString(),"teachers",teachers)));
    }

    static Map<String,Object> preview(CoveragePlanning.Input input) {
        if (!DATE.equals(input.date()) || input.absences().stream().anyMatch(a->!a.teacher().matches("ejemplo-[1-8]")))
            throw new ApiException(HttpStatus.BAD_REQUEST,"Fecha o docente fuera del horario.","invalid_fields");
        var plan=new CoveragePlanning(input.answers());
        Set<String> affected=CLASSES.stream().filter(c->input.absences().stream()
            .anyMatch(a->a.affects(id(c.owner()),slot(c)))).map(ClassTime::block).collect(Collectors.toSet());
        for (var c:CLASSES.stream().filter(c->affected.contains(c.block()))
                .sorted(java.util.Comparator.comparing(ClassTime::from)).toList()) {
            var s=slot(c);
            var duties=new ArrayList<Duty>();
            var rules=new LinkedHashMap<Long,Rule>();
            for (var d:DUTIES) {
                if (d.person()==c.owner() || d.from().compareTo(c.from())>0 || d.to().compareTo(c.to())<0
                    || input.absences().stream().anyMatch(a->a.affects(id(d.person()),s))) continue;
                if (CLASSES.stream().anyMatch(other->other.owner()==d.person() && !"SUPPORT".equals(other.activity())
                    && other.from().compareTo(c.to())<0 && c.from().compareTo(other.to())<0)) continue;
                duties.add(new Duty(id(d.person()),d.person(),name(d.person()),d.kind(),0,d.person()==4?35:0,null));
            }
            if (c.block().equals("f")) {
                rules.put(6L,Rule.of(s,6,1,false,"FAMILY",null,null));
                rules.put(7L,Rule.of(s,7,2,false,"PRESENCE",null,null));
                rules.put(8L,Rule.of(s,8,3,false,"NONE",null,null));
            }
            if (c.block().equals("g")) rules.put(5L,Rule.of(s,5,0,true,"NONE",null,null));
            plan.include(plan.select("ejemplo",s,c.activity(),duties,rules,false,false,false));
        }
        return plan.summary("ejemplo",input,true);
    }
    private CoverageExample() {}
}
