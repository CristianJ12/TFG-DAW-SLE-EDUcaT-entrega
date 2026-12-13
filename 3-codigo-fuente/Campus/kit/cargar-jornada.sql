-- Ejecutar dentro de la transacción de CargarJornada. No se conceden permisos desde la web.
-- La carga es aditiva. Una coincidencia de clave con distinto contenido rechaza el lote entero.
SET LOCAL lock_timeout = '5s';
LOCK TABLE academic_occurrence IN SHARE ROW EXCLUSIVE MODE;

DO $validar$
DECLARE lote jsonb := current_setting('educat.jornada')::jsonb;
BEGIN
    IF jsonb_typeof(lote) <> 'object' OR (lote - 'cuentas' - 'clases' - 'alumnos') <> '{}'::jsonb
       OR jsonb_typeof(lote->'cuentas') IS DISTINCT FROM 'array'
       OR jsonb_typeof(lote->'clases') IS DISTINCT FROM 'array'
       OR (lote ? 'alumnos' AND jsonb_typeof(lote->'alumnos') <> 'array')
       OR (lote->'cuentas' = '[]'::jsonb AND lote->'clases' = '[]'::jsonb) THEN
        RAISE EXCEPTION 'Lote vacío o estructura incorrecta';
    END IF;
END $validar$;

CREATE TEMP TABLE lote_cuentas ON COMMIT DROP AS
    SELECT * FROM jsonb_to_recordset(current_setting('educat.jornada')::jsonb->'cuentas')
        AS c(account_id text, person_id bigint, starts_on date, ends_on date);
CREATE TEMP TABLE lote_clases ON COMMIT DROP AS
    SELECT * FROM jsonb_to_recordset(current_setting('educat.jornada')::jsonb->'clases')
        AS c(id uuid, center_id bigint, group_id bigint, subject_id bigint, teacher_id bigint,
             substitute_id bigint, class_day date, starts_at time, ends_at time, room text);
CREATE TEMP TABLE lote_alumnos ON COMMIT DROP AS
    SELECT * FROM jsonb_to_recordset(current_setting('educat.jornada')::jsonb->'alumnos')
        AS c(student_id bigint, display_name text);
ALTER TABLE lote_clases ADD PRIMARY KEY(id);
ALTER TABLE lote_cuentas ADD PRIMARY KEY(account_id);
ALTER TABLE lote_alumnos ADD PRIMARY KEY(student_id);

INSERT INTO academic_teacher_account(account_id,person_id,starts_on,ends_on)
    SELECT * FROM lote_cuentas ON CONFLICT(account_id) DO NOTHING;
INSERT INTO academic_student_label(student_id,display_name)
    SELECT * FROM lote_alumnos ON CONFLICT(student_id) DO NOTHING;
INSERT INTO academic_occurrence(id,center_id,group_id,subject_id,teacher_id,substitute_id,class_day,starts_at,ends_at,room)
    SELECT * FROM lote_clases ON CONFLICT(id) DO NOTHING;

DO $validar$
BEGIN
    IF EXISTS (SELECT * FROM lote_cuentas EXCEPT SELECT account_id,person_id,starts_on,ends_on FROM academic_teacher_account)
       OR EXISTS (SELECT * FROM lote_alumnos EXCEPT SELECT student_id,display_name FROM academic_student_label)
       OR EXISTS (SELECT * FROM lote_clases EXCEPT SELECT id,center_id,group_id,subject_id,teacher_id,
           substitute_id,class_day,starts_at,ends_at,room FROM academic_scheduled_lesson) THEN
        RAISE EXCEPTION 'El lote contradice una fila previa o falta la asignación del titular';
    END IF;
    IF EXISTS (
        SELECT 1 FROM lote_clases l JOIN academic_occurrence o ON l.id<>o.id AND l.class_day=o.class_day
            AND (l.group_id=o.group_id OR coalesce(l.substitute_id,l.teacher_id)=o.effective_id)
            AND l.starts_at<o.ends_at AND o.starts_at<l.ends_at
    ) THEN
        RAISE EXCEPTION 'Solapamiento de grupo o docente';
    END IF;
    IF EXISTS (
        SELECT 1 FROM lote_clases l
        WHERE NOT EXISTS (SELECT 1 FROM academic_enrollment e WHERE e.group_id=l.group_id AND e.center_id=l.center_id
            AND e.starts_on<=l.class_day AND e.ends_on>l.class_day)
    ) THEN
        RAISE EXCEPTION 'El grupo no tiene matrícula vigente';
    END IF;
    IF EXISTS (
        WITH necesarios AS (
            SELECT coalesce(substitute_id,teacher_id) person_id,class_day FROM lote_clases
            UNION SELECT person_id,starts_on FROM lote_cuentas
        )
        SELECT 1 FROM necesarios n WHERE NOT EXISTS (
            SELECT 1 FROM academic_teacher_account t JOIN accounts a ON t.account_id=a.id
                JOIN users u ON a.id=u.username JOIN authorities r ON a.id=r.username AND r.authority='ROLE_'||upper(a.role)
            WHERE t.person_id=n.person_id AND t.starts_on<=n.class_day AND t.ends_on>n.class_day
                AND a.role IN ('teacher','tutor') AND u.enabled
                AND NOT EXISTS (SELECT 1 FROM staff_departures d WHERE d.account_id=a.id))
    ) THEN
        RAISE EXCEPTION 'Falta una cuenta docente activa y vigente';
    END IF;
END $validar$;
