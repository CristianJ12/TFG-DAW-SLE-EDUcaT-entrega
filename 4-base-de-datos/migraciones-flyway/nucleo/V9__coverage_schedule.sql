-- El centro identifica expresamente su etapa de Primaria y su Jefatura.
-- Ningún alta de Personal concede estas competencias por sí sola.
CREATE TABLE coverage_primary (
    center_id bigint PRIMARY KEY REFERENCES academic_center(id),
    stage_code varchar(20) NOT NULL REFERENCES academic_stage(code)
);

CREATE TABLE coverage_head (
    account_id varchar(100) PRIMARY KEY REFERENCES accounts(id),
    center_id bigint NOT NULL REFERENCES coverage_primary(center_id),
    starts_on date NOT NULL,
    ends_on date NOT NULL CHECK (starts_on < ends_on)
);

-- Solo se planifican días lectivos y franjas que haya entregado el centro.
CREATE TABLE coverage_day (
    center_id bigint NOT NULL REFERENCES coverage_primary(center_id),
    class_day date NOT NULL,
    teaching boolean NOT NULL,
    PRIMARY KEY (center_id, class_day)
);

CREATE TABLE coverage_duty (
    center_id bigint NOT NULL,
    class_day date NOT NULL,
    person_id bigint NOT NULL,
    starts_at time NOT NULL,
    ends_at time NOT NULL,
    kind varchar(12) NOT NULL CHECK (kind IN ('GREEN','BLACK','PT','PROTECTED','ABSENT')),
    PRIMARY KEY (center_id, class_day, person_id, starts_at, kind),
    FOREIGN KEY (center_id, class_day) REFERENCES coverage_day(center_id, class_day),
    FOREIGN KEY (person_id, center_id) REFERENCES academic_educator_center(person_id, center_id),
    CHECK (starts_at < ends_at AND ends_at < time '24:00' AND extract(second FROM starts_at)=0
           AND extract(second FROM ends_at)=0)
);

-- La fecha y las horas siempre proceden de la ocurrencia de V8.
-- La secuencia de esta fila permite excepciones sin cambiar el horario de origen.
CREATE TABLE coverage_calendar (
    occurrence_id uuid PRIMARY KEY REFERENCES academic_occurrence(id),
    priority varchar(20) NOT NULL DEFAULT 'GREEN,BLACK,PT' CHECK (priority IN
        ('GREEN,BLACK,PT','GREEN,PT,BLACK','BLACK,GREEN,PT','BLACK,PT,GREEN','PT,GREEN,BLACK','PT,BLACK,GREEN')),
    consult boolean NOT NULL DEFAULT false
);

-- Las franjas de una misma clase llevan el mismo identificador de bloque.
-- Los apoyos se representan en el cuadro de guardias. Una clase en V8 siempre
-- bloquea a quien la imparte, incluso cuando procede de otra etapa.
CREATE TABLE coverage_activity (
    occurrence_id uuid PRIMARY KEY REFERENCES academic_occurrence(id),
    block_id uuid,
    kind varchar(12) NOT NULL DEFAULT 'LESSON'
        CHECK (kind IN ('LESSON','SUPPORT','COMPANION','REVIEW','TRIP'))
);

-- Una condición nunca convierte a una persona en candidata por sí sola.
CREATE TABLE coverage_condition (
    occurrence_id uuid NOT NULL REFERENCES academic_occurrence(id),
    person_id bigint NOT NULL REFERENCES academic_educator(person_id),
    step smallint NOT NULL DEFAULT 0 CHECK (step>=0),
    requirement varchar(16) NOT NULL DEFAULT 'NONE'
        CHECK (requirement IN ('NONE','FAMILY','PRESENCE','AUTHORIZATION')),
    consult_tie boolean NOT NULL DEFAULT false,
    answer boolean,
    answered_by varchar(100) REFERENCES accounts(id),
    answer_key varchar(64),
    CHECK ((answer IS NULL AND answered_by IS NULL AND answer_key IS NULL)
        OR (answer IS NOT NULL AND answered_by IS NOT NULL AND answer_key IS NOT NULL)),
    PRIMARY KEY (occurrence_id,person_id)
);

CREATE TABLE coverage_offer (
    id uuid PRIMARY KEY,
    occurrence_id uuid NOT NULL REFERENCES academic_occurrence(id),
    center_id bigint NOT NULL REFERENCES coverage_primary(center_id),
    issuer varchar(100) NOT NULL REFERENCES accounts(id),
    recipient varchar(100) NOT NULL,
    person_id bigint NOT NULL,
    original_id bigint NOT NULL,
    group_id bigint NOT NULL,
    subject_id bigint NOT NULL,
    class_day date NOT NULL,
    starts_at time NOT NULL,
    ends_at time NOT NULL,
    offered_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    advanced boolean NOT NULL DEFAULT false,
    status varchar(12) NOT NULL CHECK (status IN ('PENDING','ACCEPTED','REJECTED','EXPIRED')),
    responded_at timestamptz,
    FOREIGN KEY (recipient, person_id) REFERENCES academic_teacher_account(account_id, person_id),
    FOREIGN KEY (person_id, center_id) REFERENCES academic_educator_center(person_id, center_id),
    CHECK (offered_at < expires_at AND starts_at < ends_at AND person_id <> original_id),
    CHECK ((status='PENDING') = (responded_at IS NULL)),
    UNIQUE (occurrence_id, person_id)
);
CREATE UNIQUE INDEX coverage_single_active ON coverage_offer(occurrence_id)
    WHERE status IN ('PENDING','ACCEPTED');
CREATE INDEX coverage_due ON coverage_offer(expires_at) WHERE status='PENDING';
CREATE INDEX coverage_recipient ON coverage_offer(recipient, class_day);
CREATE INDEX coverage_issuer ON coverage_offer(issuer, class_day);

-- Una guardia se refiere exclusivamente a Primaria en ese centro.
-- Una clase iniciada conserva siempre al docente que inició el parte.
CREATE VIEW coverage_slot AS
SELECT o.*, g.code AS group_code, s.code AS subject,
       COALESCE(c.priority,'GREEN,BLACK,PT') AS priority, COALESCE(c.consult,false) AS consult,
       d.teaching AND (c.occurrence_id IS NOT NULL OR absent.found) AS teaching,
       COALESCE(detail.kind,'LESSON') AS activity,
       EXISTS (SELECT 1 FROM academic_class_record r WHERE r.occurrence_id=o.id) AS started
FROM academic_scheduled_lesson o
LEFT JOIN coverage_calendar c ON o.id=c.occurrence_id
LEFT JOIN coverage_activity detail ON detail.occurrence_id=o.id
JOIN coverage_primary p ON p.center_id=o.center_id
JOIN academic_group g ON g.id=o.group_id AND g.center_id=p.center_id AND g.stage_code=p.stage_code
JOIN academic_subject s ON s.id=o.subject_id AND s.center_id=o.center_id
JOIN coverage_day d ON d.center_id=o.center_id AND d.class_day=o.class_day
-- Un solape parcial con una ausencia obliga a cubrir la sesión completa.
CROSS JOIN LATERAL (
    SELECT EXISTS (SELECT 1 FROM coverage_duty b
        WHERE b.center_id=o.center_id AND b.person_id=o.teacher_id AND b.kind='ABSENT' AND b.class_day=o.class_day
          AND ((b.starts_at<o.ends_at AND o.starts_at<b.ends_at)
            OR (detail.block_id IS NOT NULL AND EXISTS (
              SELECT 1 FROM coverage_activity part JOIN academic_scheduled_lesson span ON span.id=part.occurrence_id
              WHERE part.block_id=detail.block_id AND span.class_day=o.class_day AND span.teacher_id=o.teacher_id
                AND span.center_id=o.center_id AND span.group_id=o.group_id AND span.subject_id=o.subject_id
                AND b.starts_at<span.ends_at AND span.starts_at<b.ends_at)))) AS found
) absent
WHERE c.occurrence_id IS NOT NULL OR absent.found
   OR EXISTS (SELECT 1 FROM coverage_offer f WHERE f.occurrence_id=o.id);

CREATE VIEW coverage_active_account AS
SELECT a.id, a.name, a.role FROM accounts a
JOIN users u ON u.username=a.id AND u.enabled
JOIN authorities r ON r.username=a.id AND r.authority='ROLE_' || upper(a.role)
WHERE a.role IN ('head','teacher','tutor')
  AND NOT EXISTS (SELECT 1 FROM staff_departures d WHERE d.account_id=a.id);

-- La carga es tiempo de sustitución, no tiempo de docencia ordinaria.
-- V8 conserva las confirmadas. Las provisionales se contabilizan una sola vez.
CREATE VIEW coverage_load AS
SELECT id AS occurrence_id, center_id, substitute_id AS person_id, class_day, starts_at, ends_at,
       CAST(extract(epoch FROM ends_at-starts_at)/60 AS integer) AS minutes, true AS confirmed
FROM academic_occurrence WHERE substitute_id IS NOT NULL
UNION ALL
SELECT occurrence_id, center_id, person_id, class_day, starts_at, ends_at,
       CAST(extract(epoch FROM ends_at-starts_at)/60 AS integer), false
FROM coverage_offer WHERE status='PENDING';

CREATE VIEW coverage_candidate AS
SELECT o.id AS occurrence_id, d.person_id, a.id AS account_id, a.name, d.kind,
    COALESCE(sum(l.minutes) FILTER (WHERE l.class_day=o.class_day),0) AS day_minutes,
    COALESCE(sum(l.minutes) FILTER (WHERE l.class_day BETWEEN
        o.class_day-(extract(isodow FROM o.class_day)::int-1) AND
        o.class_day+(7-extract(isodow FROM o.class_day)::int)),0) AS week_minutes,
    max(l.class_day+l.starts_at) FILTER (WHERE l.confirmed
        AND l.class_day+l.starts_at < o.class_day+o.starts_at) AS last_turn
FROM coverage_slot o
-- Un turno amplio y una guardia de refuerzo pueden acreditar la misma franja.
-- Contar una sola vez cada docente y prioridad antes de sumar sus sustituciones.
CROSS JOIN LATERAL (
    SELECT DISTINCT duty.person_id,duty.kind FROM coverage_duty duty
    WHERE duty.center_id=o.center_id AND duty.class_day=o.class_day
      AND duty.starts_at<=o.starts_at AND duty.ends_at>=o.ends_at
      AND duty.kind IN ('GREEN','BLACK','PT')
) d
JOIN academic_teacher_account t ON t.person_id=d.person_id AND t.starts_on<=o.class_day AND t.ends_on>o.class_day
JOIN coverage_active_account a ON a.id=t.account_id AND a.role IN ('teacher','tutor')
LEFT JOIN coverage_load l ON l.center_id=o.center_id AND l.person_id=d.person_id AND l.occurrence_id<>o.id
WHERE o.teaching AND o.activity='LESSON' AND NOT o.started AND o.substitute_id IS NULL AND d.person_id<>o.teacher_id
  AND NOT EXISTS (SELECT 1 FROM coverage_duty b WHERE b.person_id=d.person_id AND b.class_day=o.class_day
      AND b.kind IN ('ABSENT','PROTECTED') AND b.starts_at<o.ends_at AND o.starts_at<b.ends_at)
  AND NOT EXISTS (SELECT 1 FROM academic_occurrence b WHERE b.class_day=o.class_day
      AND (b.effective_id=d.person_id OR (b.group_id=o.group_id AND b.id<>o.id))
      AND b.starts_at<o.ends_at AND o.starts_at<b.ends_at)
  AND NOT EXISTS (SELECT 1 FROM coverage_offer b WHERE b.person_id=d.person_id
      AND ((b.occurrence_id=o.id AND b.status IN ('REJECTED','EXPIRED'))
        OR (b.occurrence_id<>o.id AND b.status='PENDING' AND b.class_day=o.class_day
            AND b.starts_at<o.ends_at AND o.starts_at<b.ends_at)))
GROUP BY o.id, o.class_day, o.starts_at, d.person_id, a.id, a.name, d.kind;
