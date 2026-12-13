package edu.educat;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.http.HttpStatus;

import edu.educat.CoveragePlanner.Duty;
import edu.educat.CoveragePlanner.Plan;
import edu.educat.CoveragePlanner.Slot;

/** Un cálculo por fecha. Solo se puntúan las guardias que el horario acredita. */
final class CoveragePlanning {
    record Absence(String teacher, LocalTime from, LocalTime to) {
        boolean affects(String id, Slot slot) {
            return teacher.equals(id) && from.isBefore(slot.end()) && slot.start().isBefore(to);
        }
    }

    record Input(LocalDate date, List<Absence> absences, Map<String,Boolean> answers, String version) {}

    private static ApiException invalid() {
        return new ApiException(HttpStatus.BAD_REQUEST,"Revisa la fecha, los tramos y las respuestas.","invalid_fields");
    }

    static Input parse(Map<String,Object> body, boolean apply) {
        var fields=apply ? Set.of("date","absences","answers","version") : Set.of("date","absences","answers");
        if (!body.keySet().equals(fields) || !(body.get("date") instanceof String date)
            || !(body.get("absences") instanceof List<?> entries) || entries.isEmpty() || entries.size()>200
            || !(body.get("answers") instanceof List<?> replies) || replies.size()>1000
            || !(body.getOrDefault("version","") instanceof String version)) throw invalid();
        var absences=new ArrayList<Absence>();
        var answers=new TreeMap<String,Boolean>();
        for (var entry:replies) {
            if (!(entry instanceof Map<?,?> m) || m.size()!=2 || !(m.get("id") instanceof String id)
                || !id.matches("[0-9a-f]{64}") || !(m.get("value") instanceof Boolean value)
                || answers.putIfAbsent(id,value)!=null) throw invalid();
        }
        try {
            for (var entry:entries) {
                if (!(entry instanceof Map<?,?> m) || m.size()!=3 || !(m.get("teacherId") instanceof String id)
                    || id.isBlank() || id.length()>100 || !(m.get("from") instanceof String from)
                    || !(m.get("to") instanceof String to)) throw invalid();
                boolean full=from.isEmpty() && to.isEmpty();
                if (!full && (from.length()!=5 || to.length()!=5)) throw invalid();
                var start=full ? LocalTime.MIN : LocalTime.parse(from);
                var end=full ? LocalTime.of(23,59) : LocalTime.parse(to);
                if (!start.isBefore(end)) throw invalid();
                absences.add(new Absence(id,start,end));
            }
            absences.sort(Comparator.comparing(Absence::teacher).thenComparing(Absence::from).thenComparing(Absence::to));
            return new Input(LocalDate.parse(date),absences.stream().distinct().toList(),answers,version);
        } catch (java.time.DateTimeException ex) { throw invalid(); }
    }

    record Rule(long person, int step, boolean tie, String requirement, Boolean stored, String key) {
        static Rule of(Slot slot, long person, int step, boolean tie, String kind, Boolean answer, String priorKey) {
            String key=CoveragePlanner.digest(slot+"/"+person+"/"+step+"/"+tie+"/"+kind);
            return new Rule(person,step,tie,kind,key.equals(priorKey)?answer:null,key);
        }

        String question(String name, Slot slot) {
            String detail=switch(requirement) {
                case "FAMILY" -> "¿Se ha confirmado que no tiene cita con familias?";
                case "PRESENCE" -> "¿Ha confirmado que puede cubrir la clase?";
                case "AUTHORIZATION" -> "¿Se ha autorizado expresamente la reorganización y confirmado su disponibilidad?";
                default -> throw invalid();
            };
            return name+" · "+slot.date()+" · "+slot.time()+" · "+slot.group()+" · "+detail;
        }
    }

    record Result(Plan plan, String reason, String status, String teacher) {
        Map<String,Object> session() {
            var row=new LinkedHashMap<>(plan.view());
            row.put("reason",reason);
            return row;
        }
    }

    record Reply(String slot, Rule rule, boolean value) {}
    private record Reservation(long person, Slot slot) {}
    private final Map<String,Boolean> answers;
    private final List<Map<String,String>> questions=new ArrayList<>();
    private final List<Map<String,String>> rows=new ArrayList<>();
    private final List<Reservation> suggested=new ArrayList<>();
    private final List<Reply> replies=new ArrayList<>();
    private final List<String> signatures=new ArrayList<>();
    private boolean pending;

    CoveragePlanning(Map<String,Boolean> answers) { this.answers=answers; }

    List<Reply> replies() { return List.copyOf(replies); }

    private Duty adjust(Duty d, Slot slot) {
        int minutes=0;
        for (var r:suggested) {
            if (r.person()!=d.person() || !r.slot().date().equals(slot.date())) continue;
            if (r.slot().start().isBefore(slot.end()) && slot.start().isBefore(r.slot().end())) return null;
            minutes+=Math.toIntExact(Duration.between(r.slot().start(),r.slot().end()).toMinutes());
        }
        return new Duty(d.account(),d.person(),d.name(),d.kind(),d.day()+minutes,d.week()+minutes,d.last());
    }

    private Result note(String scope,Slot slot,String status,String reason) {
        return new Result(CoveragePlanner.rank(scope,slot,List.of(),false,false),reason,status,"");
    }

    Result select(String scope, Slot slot, String activity, List<Duty> candidates, Map<Long,Rule> rules,
                  boolean offered, boolean assigned, boolean conflict) {
        if (offered || assigned) {
            var plan=CoveragePlanner.rank(scope,slot,List.of(),offered,assigned);
            return new Result(plan,assigned?"Se mantiene la asignación vigente":"Se espera la respuesta del docente",
                assigned?"Asignada":"Enviada","");
        }
        if ("SUPPORT".equals(activity)) return note(scope,slot,"Sin sustitución","Apoyo que puede cederse");
        if ("COMPANION".equals(activity)) return note(scope,slot,"Avisar a la docente pertinente","El grupo tiene acompañamiento");
        if ("TRIP".equals(activity)) return note(scope,slot,"Revisión pendiente","Confirmar quién atiende al alumnado que se queda");
        if ("REVIEW".equals(activity)) return note(scope,slot,"Revisión pendiente","Asignatura y grupo por confirmar");

        var available=candidates.stream().map(d -> adjust(d,slot)).filter(java.util.Objects::nonNull).toList();
        var ranked=CoveragePlanner.rank(scope,slot,available,false,false);
        boolean sequence=rules.values().stream().anyMatch(r -> r.step()>0);
        var order=new ArrayList<>(ranked.candidates());
        if (sequence) {
            order.removeIf(d -> !rules.containsKey(d.person()) || rules.get(d.person()).step()==0);
            order.sort(Comparator.comparingInt(d -> rules.get(d.person()).step()));
        }
        var approved=new ArrayList<Duty>();
        for (var d:order) {
            var rule=rules.get(d.person());
            if (rule!=null && !"NONE".equals(rule.requirement())) {
                if (!approved.isEmpty() && !d.kind().equals(approved.getFirst().kind())) continue;
                Boolean answer=rule.stored();
                if (answer==null) {
                    answer=answers.get(rule.key());
                    questions.add(Map.of("id",rule.key(),"text",rule.question(d.name(),slot)));
                    if (answer==null) {
                        pending=true;
                        return note(scope,slot,"Consulta pendiente",rule.question(d.name(),slot));
                    }
                    replies.add(new Reply(slot.id(),rule,answer));
                }
                if (!answer) continue;
            }
            approved.add(d);
            if (sequence) break;
        }
        if (approved.isEmpty()) return note(scope,slot,"Sin cobertura: requiere revisión",
            conflict?"La guardia coincide con una clase. Revisar el horario.":"Sin guardia confirmada y disponible para todo el tramo");
        var first=approved.getFirst();
        boolean consult=approved.stream().filter(d -> d.kind().equals(first.kind())).count()>1 &&
            (slot.consult() || approved.stream().filter(d -> d.kind().equals(first.kind()))
                .map(d -> rules.get(d.person())).anyMatch(r -> r!=null && r.tie()));
        var plan=new Plan(slot,consult?"CONSULT":"AVAILABLE",List.copyOf(approved),
            CoveragePlanner.digest(scope+"/"+slot+"/"+approved+"/"+consult));
        String warning=conflict?" · Revisar solape de otra guardia con clase":"";
        if (consult) {
            var names=approved.stream().filter(d -> d.kind().equals(first.kind())).map(Duty::name).toList();
            return new Result(plan,"Elegir en Jefatura entre "+String.join(" y ",names)+warning,"Elección pendiente","");
        }
        suggested.add(new Reservation(first.person(),slot));
        String reason=CoveragePlanner.TITLES.get(first.kind())+" · "+first.day()+" min ese día · "+
            first.week()+" min esa semana"+(sequence?" · Orden específico de la franja":"")+warning;
        return new Result(plan,reason,"Propuesta",first.name());
    }

    void replacement(Slot slot,String id,boolean accepted) {
        signatures.add(id);
        rows.add(Map.of("time",slot.time(),"subject",slot.subject(),"group",slot.group(),"teacher","",
            "reason","Ausencia de la persona propuesta","status",accepted
                ? "Al confirmar se retirará la sustitución aceptada":"Al confirmar se retirará la oferta pendiente"));
    }

    void include(Result result) {
        var slot=result.plan().slot();
        signatures.add(result.plan().version());
        rows.add(Map.of("time",slot.time(),"subject",slot.subject(),"group",slot.group(),
            "teacher",result.teacher(),"reason",result.reason(),"status",result.status()));
    }

    Map<String,Object> summary(String scope, Input input, boolean demo) {
        if (rows.isEmpty()) rows.add(Map.of("time","","subject","","group","","teacher","",
            "reason","No hay clases afectadas en el horario","status","Sin sustitución"));
        String version=CoveragePlanner.digest(scope+"/"+input.date()+"/"+input.absences()+"/"+input.answers()+
            "/"+signatures+"/"+rows.stream().map(TreeMap::new).toList()+"/"+replies);
        return Map.of("version",version,"rows",rows,"questions",questions,"canApply",!demo && !pending);
    }
}
