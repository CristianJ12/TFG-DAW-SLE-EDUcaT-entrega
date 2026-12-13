-- Vínculos explícitos. Dar de alta personal no da acceso a un grupo ni a la demo.
CREATE TABLE academic_teacher_account (
    account_id varchar(100) PRIMARY KEY REFERENCES accounts(id),
    person_id bigint NOT NULL UNIQUE REFERENCES academic_educator(person_id),
    starts_on date NOT NULL,
    ends_on date NOT NULL CHECK (starts_on < ends_on),
    UNIQUE (account_id, person_id)
);

CREATE TABLE academic_student_label (
    student_id bigint PRIMARY KEY REFERENCES academic_student(id),
    display_name varchar(120) NOT NULL CHECK (btrim(display_name) <> '')
);

-- Una fila por clase fechada. substitute_id solo recoge una sustitución ya aceptada.
CREATE TABLE academic_occurrence (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    center_id bigint NOT NULL,
    group_id bigint NOT NULL,
    subject_id bigint NOT NULL,
    teacher_id bigint NOT NULL,
    substitute_id bigint CHECK (substitute_id <> teacher_id),
    effective_id bigint GENERATED ALWAYS AS (coalesce(substitute_id, teacher_id)) STORED,
    class_day date NOT NULL,
    starts_at time NOT NULL,
    ends_at time NOT NULL,
    room varchar(100) NOT NULL CHECK (btrim(room) <> ''),
    CHECK (starts_at < ends_at AND ends_at < time '24:00'
        AND extract(second FROM starts_at) = 0 AND extract(second FROM ends_at) = 0),
    FOREIGN KEY (center_id, group_id, subject_id) REFERENCES academic_group_subject(center_id, group_id, subject_id),
    FOREIGN KEY (teacher_id, center_id) REFERENCES academic_educator_center(person_id, center_id),
    FOREIGN KEY (substitute_id, center_id) REFERENCES academic_educator_center(person_id, center_id),
    UNIQUE (group_id, class_day, starts_at),
    UNIQUE (effective_id, class_day, starts_at),
    UNIQUE (id, effective_id, center_id, group_id, subject_id, class_day, starts_at, ends_at)
);

-- La carga y la lectura comparten la misma comprobación del docente titular.
CREATE VIEW academic_scheduled_lesson AS
SELECT o.* FROM academic_occurrence o
WHERE (EXISTS (SELECT 1 FROM academic_teaching t
          WHERE t.person_id=o.teacher_id AND t.center_id=o.center_id
            AND t.group_id=o.group_id AND t.subject_id=o.subject_id
            AND t.starts_on<=o.class_day AND t.ends_on>o.class_day)
    OR EXISTS (SELECT 1 FROM academic_tutorship t
          WHERE t.person_id=o.teacher_id AND t.center_id=o.center_id AND t.group_id=o.group_id
            AND t.starts_on<=o.class_day AND t.ends_on>o.class_day));

-- Preservar el contexto original al empezar. Una reasignación no puede trasladar un parte.
CREATE TABLE academic_class_record (
    occurrence_id uuid PRIMARY KEY,
    account_id varchar(100) NOT NULL,
    person_id bigint NOT NULL,
    center_id bigint NOT NULL,
    group_id bigint NOT NULL,
    subject_id bigint NOT NULL,
    class_day date NOT NULL,
    starts_at time NOT NULL,
    ends_at time NOT NULL,
    payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    FOREIGN KEY (account_id, person_id) REFERENCES academic_teacher_account(account_id, person_id),
    FOREIGN KEY (occurrence_id, person_id, center_id, group_id, subject_id, class_day, starts_at, ends_at)
        REFERENCES academic_occurrence(id, effective_id, center_id, group_id, subject_id, class_day, starts_at, ends_at)
);

CREATE TABLE teacher_workday (
    account_id varchar(100) NOT NULL REFERENCES accounts(id),
    work_day date NOT NULL,
    entered_at timestamptz NOT NULL,
    exited_at timestamptz CHECK (exited_at >= entered_at),
    PRIMARY KEY (account_id, work_day)
);
