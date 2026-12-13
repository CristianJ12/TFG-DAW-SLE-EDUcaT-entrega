package edu.educat;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

public final class Fixtures {
    // This is a demo SIS grant, not authority inferred from the head role or a request parameter.
    static final CoverageOffer.Grant COVERAGE_GRANT = new CoverageOffer.Grant(
        "u-head", "demo-campus", "3A", "u-tutor", Set.of("session-1", "session-2", "session-3"));
    // Horario de guardias ficticio del único destinatario autorizado en la muestra.
    static final Map<String,String> COVERAGE_DUTIES = Map.of("session-1","GREEN","session-3","BLACK");
    private Fixtures() {}
    public static Map<String,Object> state() {
        Map<String,Object> state = new LinkedHashMap<>(); state.put("version",1); state.put("currentUserId",null); state.put("alerts",List.of()); state.put("counters",Map.of());
        state.put("academic", Map.of("timetable", List.of(
            Map.of("time","09:00–09:50","subject","Matemáticas","room","Aula 3A","group","3A","teacherId","u-teacher"),
            Map.of("time","10:00–10:50","subject","Lengua","room","Aula 3A","group","3A","teacherId","u-tutor"),
            Map.of("time","11:20–12:10","subject","Ciencias","room","Laboratorio","group","3A","teacherId","u-teacher")),
            "sessions", List.of(session("session-1","09:00–09:50","Matemáticas","Aula 3A","u-teacher",false),session("session-2","10:00–10:50","Lengua","Aula 3A","u-tutor",true),session("session-3","11:20–12:10","Ciencias","Laboratorio","u-teacher",false)),
            "grades", List.of(grade("s1","Matemáticas","8,5"),grade("s2","Matemáticas","7,5"),grade("s3","Matemáticas","9")),"dayClosed",false));
        state.put("lms", Map.of("courses",List.of(Map.of("id","course-1","title","Matemáticas","group","3A","teacherId","u-teacher","unit","Multiplicaciones y divisiones","students",List.of("s1","s2","s3")),Map.of("id","course-2","title","Ciencias Naturales","group","3A","teacherId","u-teacher","unit","Ecosistemas","students",List.of("s1","s2","s3"))),
            "materials",List.of(Map.of("id","material-1","courseId","course-1","title","Multiplicaciones: práctica guiada","type","Ficha de texto","body","Resuelve 24 × 6, 135 × 4 y explica una estrategia para comprobar el resultado.","adapted",false),Map.of("id","material-2","courseId","course-1","title","Divisiones paso a paso","type","Ejercicio adaptado","body","Reparte 24 fichas en 4 grupos iguales. Dibuja los grupos y completa: 24 ÷ 4 = __.","adapted",true),Map.of("id","material-3","courseId","course-2","title","Un ecosistema cercano","type","Lectura de texto","body","Describe un ecosistema e identifica un productor, un consumidor y una relación entre ellos.","adapted",false)),
            "activities",List.of(Map.of("id","activity-1","courseId","course-1","title","Problemas de multiplicación","instructions","Resuelve dos problemas y explica cómo comprobaste tus resultados.","due","2026-11-13","teacherId","u-teacher")),
            "submissions",List.of(Map.of("id","submission-1","activityId","activity-1","studentId","s1","text","He resuelto 24 × 6 separando 20 × 6 y 4 × 6.","feedback","","mark","","submittedAt","2026-11-09"),Map.of("id","submission-2","activityId","activity-1","studentId","s2","text","Primero multipliqué las decenas.","feedback","","mark","","submittedAt","2026-11-09")),
            "plans",List.of(Map.of("id","plan-1","title","Programación anual de Matemáticas · 3.º","teacherId","u-teacher","status","Pendiente de revisión","review","","submittedAt",""))));
        state.put("family", Map.of("contacts",Map.of("u-family",Map.of("email","elena.vega@example.test","phone","600 000 001")),"grades",List.of(),"timetable",List.of(),"daySummary",List.of(),"threads",List.of(Map.of("id","thread-s1-family-tutor","studentId","s1","familyId","u-family","familyName","Elena Vega","tutorId","u-tutor","tutorName","Clara Romero")),"messages",List.of(Map.of("id","msg-demo","from","Clara Romero (tutora)","text","<script>alert(1)</script>","at","2026-11-09 09:15","threadId","thread-s1-family-tutor","studentId","s1","senderId","u-tutor")),"appointments",List.of(),"slots",List.of(Map.of("id","slot-1","date","2026-11-10","time","16:00"),Map.of("id","slot-2","date","2026-11-11","time","16:30"),Map.of("id","slot-3","date","2026-11-12","time","17:00")),"responseHours",48));
        state.put("erp", Map.of("inventory",List.of(Map.of("id","item-paper","name","Papel A4","quantity",240,"unit","paquetes","reorderAt",80),Map.of("id","item-markers","name","Rotuladores","quantity",36,"unit","cajas","reorderAt",20)),"suppliers",List.of(Map.of("id","supplier-demo","name","Suministros Nube","email","pedidos@example.test")),"orders",List.of(Map.of("id","po-demo","supplierId","supplier-demo","itemId","item-paper","quantity",50,"received",false)),"payroll",List.of(Map.of("name","Nómina de ejemplo · octubre","status","Pendiente (ilustrativo)")),"payments",List.of(Map.of("name","Factura de material · F-104","status","Pendiente (ilustrativo)"))));
        state.put("workspace", WorkspaceData.fixtures());
        state.put("profile", Map.of("profiles", Map.of()));
        return state;
    }
    private static Map<String,Object> grade(String student,String subject,String grade) { return Map.of("studentId",student,"subject",subject,"period","Evaluación 1","grade",grade); }
    private static Map<String,Object> session(String id,String time,String subject,String room,String teacher,boolean closed) {
        Map<String,Object> value = new LinkedHashMap<>();
        value.put("id",id); value.put("time",time); value.put("subject",subject); value.put("room",room);
        value.put("date",AttendanceSessionDate.operatingDay().toString());
        value.put("group","3A"); value.put("teacherId",teacher); value.put("closed",closed);
        value.put("attendance",List.of(Map.of("studentId","s1","status","Presente"),Map.of("studentId","s2","status",id.equals("session-2")?"Tardanza":"Presente"),Map.of("studentId","s3","status","Presente")));
        value.put("lesson",closed?"Comprensión lectora":""); value.put("homework",closed?"Lectura breve":""); value.put("incident","");
        return value;
    }
}
