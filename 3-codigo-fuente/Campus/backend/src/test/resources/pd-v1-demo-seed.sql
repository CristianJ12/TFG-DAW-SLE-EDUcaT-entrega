-- Manually applied after Campus demo startup. Never executed by Flyway.
BEGIN;
DO $$
BEGIN
    IF current_database() !~ '^educat_demo_[a-z0-9_]+$' THEN
        RAISE EXCEPTION 'PD acceptance requires a dedicated Campus demo database';
    END IF;
    IF (SELECT count(*) FROM users WHERE username IN ('u-teacher','u-head','u-tutor') AND NOT enabled) <> 3 THEN
        RAISE EXCEPTION 'Missing disabled Campus synthetic identities';
    END IF;
END $$;
INSERT INTO pd_assignment (assignment_id, teacher_id, center_id, stage_id, academic_year, level_id, group_id, subject_id)
    VALUES ('QA-PD-ASSIGNMENT-A','u-teacher','QA-CENTER','PRIMARY','2026-27','3','3A','QA-SUBJECT'),
           ('QA-PD-OTHER-CENTER','u-teacher','QA-OTHER','PRIMARY','2026-27','3','3A','QA-SUBJECT'),
           ('QA-PD-OTHER-STAGE','u-teacher','QA-CENTER','SECONDARY','2026-27','3','3A','QA-SUBJECT');
INSERT INTO pd_teacher_assignment VALUES ('u-teacher','QA-PD-ASSIGNMENT-A');
INSERT INTO pd_head_grant VALUES ('u-head','QA-CENTER','PRIMARY',true);
COMMIT;
