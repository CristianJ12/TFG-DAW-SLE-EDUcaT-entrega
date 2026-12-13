-- Academic graph derived from infrastructure/demo-fixtures/academic.
CREATE TABLE academic_center (
    id bigint PRIMARY KEY NOT NULL,
    code varchar(40) NOT NULL UNIQUE
);
CREATE TABLE academic_year (
    center_id bigint NOT NULL REFERENCES academic_center(id),
    year_code varchar(9) NOT NULL,
    PRIMARY KEY (center_id, year_code)
);
CREATE TABLE academic_stage (
    code varchar(20) PRIMARY KEY NOT NULL
);
CREATE TABLE academic_grade (
    stage_code varchar(20) NOT NULL REFERENCES academic_stage(code),
    grade_no integer NOT NULL CHECK (grade_no > 0),
    PRIMARY KEY (stage_code, grade_no)
);
CREATE TABLE academic_group (
    id bigint PRIMARY KEY NOT NULL,
    center_id bigint NOT NULL,
    year_code varchar(9) NOT NULL,
    stage_code varchar(20) NOT NULL,
    grade_no integer NOT NULL,
    code varchar(40) NOT NULL,
    UNIQUE (center_id, id),
    UNIQUE (center_id, year_code, stage_code, grade_no, code),
    FOREIGN KEY (center_id, year_code) REFERENCES academic_year(center_id, year_code),
    FOREIGN KEY (stage_code, grade_no) REFERENCES academic_grade(stage_code, grade_no)
);
CREATE TABLE academic_subject (
    id bigint PRIMARY KEY NOT NULL,
    center_id bigint NOT NULL REFERENCES academic_center(id),
    code varchar(40) NOT NULL,
    UNIQUE (center_id, id),
    UNIQUE (center_id, code)
);
CREATE TABLE academic_group_subject (
    center_id bigint NOT NULL,
    group_id bigint NOT NULL,
    subject_id bigint NOT NULL,
    PRIMARY KEY (center_id, group_id, subject_id),
    FOREIGN KEY (center_id, group_id) REFERENCES academic_group(center_id, id),
    FOREIGN KEY (center_id, subject_id) REFERENCES academic_subject(center_id, id)
);
CREATE TABLE academic_student (
    id bigint PRIMARY KEY NOT NULL,
    center_id bigint NOT NULL REFERENCES academic_center(id),
    UNIQUE (center_id, id)
);
CREATE TABLE academic_educator (
    person_id bigint PRIMARY KEY NOT NULL
);
CREATE TABLE academic_educator_center (
    person_id bigint NOT NULL REFERENCES academic_educator(person_id),
    center_id bigint NOT NULL REFERENCES academic_center(id),
    PRIMARY KEY (person_id, center_id)
);
CREATE TABLE academic_enrollment (
    id bigint PRIMARY KEY NOT NULL,
    center_id bigint NOT NULL,
    group_id bigint NOT NULL,
    student_id bigint NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL CHECK (starts_on < ends_on),
    UNIQUE (center_id, group_id, student_id, starts_on),
    FOREIGN KEY (center_id, student_id) REFERENCES academic_student(center_id, id),
    FOREIGN KEY (center_id, group_id) REFERENCES academic_group(center_id, id)
);
CREATE TABLE academic_teaching (
    id bigint PRIMARY KEY NOT NULL,
    person_id bigint NOT NULL REFERENCES academic_educator(person_id),
    center_id bigint NOT NULL,
    group_id bigint NOT NULL,
    subject_id bigint NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL CHECK (starts_on < ends_on),
    UNIQUE (person_id, center_id, group_id, subject_id, starts_on),
    FOREIGN KEY (person_id, center_id) REFERENCES academic_educator_center(person_id, center_id),
    FOREIGN KEY (center_id, group_id, subject_id) REFERENCES academic_group_subject(center_id, group_id, subject_id)
);
CREATE TABLE academic_tutorship (
    id bigint PRIMARY KEY NOT NULL,
    person_id bigint NOT NULL REFERENCES academic_educator(person_id),
    center_id bigint NOT NULL,
    group_id bigint NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL CHECK (starts_on < ends_on),
    UNIQUE (person_id, center_id, group_id, starts_on),
    FOREIGN KEY (person_id, center_id) REFERENCES academic_educator_center(person_id, center_id),
    FOREIGN KEY (center_id, group_id) REFERENCES academic_group(center_id, id)
);

-- Synthetic-only directory; no implicit grant and no nominal provisioning in Flyway.
CREATE TABLE academic_demo_grant (
    actor varchar(100) NOT NULL,
    kind varchar(12) NOT NULL,
    scope_id bigint NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL CHECK (starts_on < ends_on),
    CHECK ((kind = 'CURRICULUM' AND scope_id = 0)
        OR (kind IN ('CENTER', 'REGISTRY') AND scope_id > 0)),
    PRIMARY KEY (actor, kind, scope_id, starts_on)
);

-- A committed row is both a successful write receipt and its idempotency record.
CREATE TABLE academic_command_receipt (
    actor varchar(100) NOT NULL,
    identity_source varchar(10) NOT NULL CHECK (identity_source IN ('DEMO', 'NOMINAL')),
    request_key varchar(100) NOT NULL,
    fingerprint char(64) NOT NULL,
    resource varchar(20) NOT NULL,
    operation varchar(6) NOT NULL CHECK (operation IN ('CREATE', 'UPDATE')),
    center_id bigint,
    target_key text NOT NULL,
    recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (actor, identity_source, request_key)
);
