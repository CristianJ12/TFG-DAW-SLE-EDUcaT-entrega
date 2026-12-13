-- Solo en una base desechable. El ensayo inyecta el día local y las dos cuentas de Personal.
CREATE TEMP TABLE prueba_dia ON COMMIT DROP AS SELECT current_setting('educat.today')::date AS d;
INSERT INTO academic_center VALUES (86000,'CENTRO-JORNADA');
INSERT INTO academic_year VALUES (86000,'2026-2027');
INSERT INTO academic_stage VALUES ('JORNADA');
INSERT INTO academic_grade VALUES ('JORNADA',4),('JORNADA',5);
INSERT INTO academic_group VALUES (86001,86000,'2026-2027','JORNADA',4,'4A'),(86002,86000,'2026-2027','JORNADA',5,'5B');
INSERT INTO academic_subject VALUES (86003,86000,'Historia'),(86004,86000,'Ciencias');
INSERT INTO academic_group_subject VALUES (86000,86001,86003),(86000,86002,86004);
INSERT INTO academic_educator VALUES (86005),(86006);
INSERT INTO academic_educator_center VALUES (86005,86000),(86006,86000);
CREATE TEMP TABLE muestra_cuentas (LIKE academic_teacher_account) ON COMMIT DROP;
CREATE TEMP TABLE muestra_clases (LIKE academic_occurrence INCLUDING DEFAULTS) ON COMMIT DROP;
CREATE TEMP TABLE muestra_alumnos (LIKE academic_student_label) ON COMMIT DROP;
INSERT INTO muestra_cuentas
 SELECT current_setting('educat.teacher'),86005,d-20,d+20 FROM prueba_dia
 UNION ALL SELECT current_setting('educat.tutor'),86006,d-20,d+20 FROM prueba_dia;
INSERT INTO academic_teaching
 SELECT 86007,86005,86000,86001,86003,d-20,d+20 FROM prueba_dia
 UNION ALL SELECT 86008,86005,86000,86002,86004,d-20,d+20 FROM prueba_dia;
INSERT INTO academic_tutorship SELECT 86009,86006,86000,86001,d-20,d+20 FROM prueba_dia;
INSERT INTO academic_student SELECT 86100+i,86000 FROM generate_series(1,7) AS i;
INSERT INTO muestra_alumnos SELECT 86100+i,'Estudiante de prueba '||i FROM generate_series(1,7) AS i;
INSERT INTO academic_enrollment
 SELECT 86200+i,86000,CASE WHEN i<3 THEN 86001 ELSE 86002 END,86100+i,d-10,
        CASE WHEN i=7 THEN d ELSE d+10 END FROM prueba_dia CROSS JOIN generate_series(1,7) AS i;
INSERT INTO muestra_clases(center_id,group_id,subject_id,teacher_id,substitute_id,class_day,starts_at,ends_at,room)
 SELECT 86000,86001+i%2,86003+i%2,CASE WHEN i=2 THEN 86006 ELSE 86005 END,
        CASE WHEN i=2 THEN 86005 END,d,time '08:00'+i*interval '1 hour',time '08:50'+i*interval '1 hour','Aula '||i
 FROM prueba_dia CROSS JOIN generate_series(0,5) AS i ORDER BY i DESC;
INSERT INTO muestra_clases(center_id,group_id,subject_id,teacher_id,substitute_id,class_day,starts_at,ends_at,room)
 SELECT 86000,86002,86004,86005,86006,d,time '14:00',time '14:50','Aula de apoyo' FROM prueba_dia;
INSERT INTO muestra_clases(center_id,group_id,subject_id,teacher_id,class_day,starts_at,ends_at,room)
 SELECT 86000,86001,86003,86005,d+1,time '08:00',time '08:50','Aula siguiente' FROM prueba_dia;
