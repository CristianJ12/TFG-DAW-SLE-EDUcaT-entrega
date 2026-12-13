-- Run only against an explicitly authorized disposable Campus database after V2.
BEGIN;
DO $$
BEGIN
    IF current_database() !~ '^educat_demo_[a-z0-9_]+$' THEN
        RAISE EXCEPTION 'D04 demo requires a disposable educat_demo_<suffix> database';
    END IF;
END $$;
INSERT INTO academic_center (id, code) VALUES (101, 'SYN-A'), (102, 'SYN-B');
INSERT INTO academic_year (center_id, year_code) VALUES (101, '2026/2027'), (102, '2026/2027');
INSERT INTO academic_stage (code) VALUES ('PRIMARY');
INSERT INTO academic_grade (stage_code, grade_no) VALUES ('PRIMARY', 6);
INSERT INTO academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES
    (1001, 101, '2026/2027', 'PRIMARY', 6, 'P6-A'),
    (1002, 102, '2026/2027', 'PRIMARY', 6, 'P6-B');
INSERT INTO academic_subject (id, center_id, code) VALUES (401, 101, 'MATH'), (402, 102, 'MATH');
INSERT INTO academic_group_subject (center_id, group_id, subject_id) VALUES (101, 1001, 401), (102, 1002, 402);
INSERT INTO academic_student (id, center_id) VALUES (2001, 101), (2002, 102);
INSERT INTO academic_educator (person_id) VALUES (3001);
INSERT INTO academic_educator_center (person_id, center_id) VALUES (3001, 101);
INSERT INTO academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES
    (5001, 101, 1001, 2001, '2026-09-01', '2027-07-01'),
    (5002, 102, 1002, 2002, '2026-09-01', '2027-07-01');
INSERT INTO academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES
    (6001, 3001, 101, 1001, 401, '2026-09-01', '2027-07-01');
INSERT INTO academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES
    (7001, 3001, 101, 1001, '2026-09-01', '2027-07-01');
INSERT INTO academic_demo_grant (actor, kind, scope_id, starts_on, ends_on) VALUES
    ('u-admin', 'CENTER', 101, '2000-01-01', '2100-01-01'),
    ('u-admin', 'REGISTRY', 103, '2000-01-01', '2100-01-01'),
    ('u-admin', 'REGISTRY', 104, '2000-01-01', '2001-01-01'),
    ('u-admin', 'CURRICULUM', 0, '2000-01-01', '2100-01-01');
COMMIT;
