-- GOAL-DEMO-SEED-01: synthetic companion seed (Flyway V1-V3 schema). Opt-in, never run by Flyway.
-- Only against a disposable educat_demo_<suffix> database. See GOAL-DEMO-SEED-01.md.
-- Repeat load: complete seed present => no-op; any other collision => exception.
BEGIN;
DO $$
DECLARE
    n bigint; ex bigint;
BEGIN
    IF current_database() !~ '^educat_demo_[a-z0-9_]+$'
       OR current_database() ~ '(live|prod|retain)' THEN
        RAISE EXCEPTION 'GOAL-DEMO-SEED-01 requires a disposable educat_demo_<suffix> database (not live/prod/retain)';
    END IF;
    IF to_regclass('academic_enrollment') IS NULL OR to_regclass('academic_tutorship') IS NULL
       OR to_regclass('academic_demo_grant') IS NULL OR to_regclass('pd_assignment') IS NULL THEN
        RAISE EXCEPTION 'GOAL-DEMO-SEED-01 requires the Flyway V1-V3 schema';
    END IF;

    -- Collision census over every reserved key range / code.
    SELECT (SELECT count(*) FROM academic_center WHERE id = 9001 OR code = 'GOAL-DEMO-01')
         + (SELECT count(*) FROM academic_year WHERE center_id = 9001)
         + (SELECT count(*) FROM academic_stage WHERE code IN ('DEMO_INF','DEMO_PRI'))
         + (SELECT count(*) FROM academic_grade WHERE stage_code IN ('DEMO_INF','DEMO_PRI'))
         + (SELECT count(*) FROM academic_group WHERE center_id = 9001 OR id BETWEEN 9101 AND 9118)
         + (SELECT count(*) FROM academic_subject WHERE center_id = 9001 OR id BETWEEN 9201 AND 9214)
         + (SELECT count(*) FROM academic_group_subject WHERE center_id = 9001)
         + (SELECT count(*) FROM academic_student WHERE center_id = 9001 OR id BETWEEN 910001 AND 910420)
         + (SELECT count(*) FROM academic_educator WHERE person_id BETWEEN 920001 AND 920035)
         + (SELECT count(*) FROM academic_educator_center WHERE center_id = 9001 OR person_id BETWEEN 920001 AND 920035)
         + (SELECT count(*) FROM academic_enrollment WHERE center_id = 9001 OR id BETWEEN 930001 AND 930420)
         + (SELECT count(*) FROM academic_teaching WHERE center_id = 9001 OR id BETWEEN 940001 AND 940138)
         + (SELECT count(*) FROM academic_tutorship WHERE center_id = 9001 OR id BETWEEN 950001 AND 950018)
      INTO n;
    ex := 1 + 1 + 2 + 9 + 18 + 14 + 138 + 420 + 35 + 35 + 420 + 138 + 18;
    IF n = ex
       AND (SELECT count(*) FROM academic_center WHERE id = 9001 AND code = 'GOAL-DEMO-01') = 1
       AND (SELECT count(*) FROM academic_student WHERE id BETWEEN 910001 AND 910420 AND center_id = 9001) = 420
       AND (SELECT count(*) FROM academic_enrollment WHERE id BETWEEN 930001 AND 930420 AND center_id = 9001) = 420
       AND (SELECT count(*) FROM academic_teaching WHERE id BETWEEN 940001 AND 940138 AND center_id = 9001) = 138
       AND (SELECT count(*) FROM academic_tutorship WHERE id BETWEEN 950001 AND 950018 AND center_id = 9001) = 18
       AND (SELECT count(*) FROM academic_group WHERE id BETWEEN 9101 AND 9118 AND center_id = 9001) = 18 THEN
        RAISE NOTICE 'GOAL-DEMO-SEED-01 already loaded; no changes';
        RETURN;
    END IF;
    IF n <> 0 THEN
        RAISE EXCEPTION 'GOAL-DEMO-SEED-01 collision: % pre-existing rows in reserved ranges (partial or foreign data); refusing', n;
    END IF;

    INSERT INTO academic_center (id, code) VALUES (9001, 'GOAL-DEMO-01');
    INSERT INTO academic_year (center_id, year_code) VALUES (9001, '2026/2027');
    INSERT INTO academic_stage (code) VALUES ('DEMO_INF'), ('DEMO_PRI');
    INSERT INTO academic_grade (stage_code, grade_no)
        SELECT 'DEMO_INF', g FROM generate_series(1, 3) g
        UNION ALL SELECT 'DEMO_PRI', g FROM generate_series(1, 6) g;

    -- Groups 1..18: Infantil 1..6 (grade 1-3 x A/B, 20 pupils), Primaria 7..18 (grade 1-6 x A/B, 25 pupils).
    CREATE TEMP TABLE goal_grp ON COMMIT DROP AS
        SELECT k, CASE WHEN k <= 6 THEN 'DEMO_INF' ELSE 'DEMO_PRI' END AS stage,
               CASE WHEN k <= 6 THEN (k + 1) / 2 ELSE (k - 6 + 1) / 2 END AS grade,
               CASE WHEN k % 2 = 1 THEN 'A' ELSE 'B' END AS letter,
               CASE WHEN k <= 6 THEN 20 ELSE 25 END AS size
        FROM generate_series(1, 18) k;
    INSERT INTO academic_group (id, center_id, year_code, stage_code, grade_no, code)
        SELECT 9100 + k, 9001, '2026/2027', stage, grade,
               (CASE WHEN stage = 'DEMO_INF' THEN 'INF-' ELSE 'PRI-' END) || grade || letter
        FROM goal_grp;

    -- Subjects: pool_start/pool_size null => taught by the group tutor; else specialist pool (educator ordinal 19..35).
    CREATE TEMP TABLE goal_sub (ord int, code text, stage text, pool_start int, pool_size int) ON COMMIT DROP;
    INSERT INTO goal_sub VALUES
        (1,'INF_COM','DEMO_INF',NULL,NULL),(2,'INF_ENT','DEMO_INF',NULL,NULL),(3,'INF_DES','DEMO_INF',NULL,NULL),
        (4,'INF_ING','DEMO_INF',19,5),(5,'INF_PSI','DEMO_INF',34,2),
        (6,'PRI_LENG','DEMO_PRI',NULL,NULL),(7,'PRI_MATE','DEMO_PRI',NULL,NULL),
        (8,'PRI_NATU','DEMO_PRI',NULL,NULL),(9,'PRI_SOCI','DEMO_PRI',NULL,NULL),
        (10,'PRI_ING','DEMO_PRI',19,5),(11,'PRI_EF','DEMO_PRI',24,4),(12,'PRI_MUS','DEMO_PRI',28,2),
        (13,'PRI_ART','DEMO_PRI',30,2),(14,'PRI_REL','DEMO_PRI',32,2);
    INSERT INTO academic_subject (id, center_id, code) SELECT 9200 + ord, 9001, code FROM goal_sub;
    INSERT INTO academic_group_subject (center_id, group_id, subject_id)
        SELECT 9001, 9100 + g.k, 9200 + s.ord FROM goal_grp g JOIN goal_sub s ON s.stage = g.stage;

    INSERT INTO academic_student (id, center_id) SELECT 910000 + i, 9001 FROM generate_series(1, 420) i;
    INSERT INTO academic_educator (person_id) SELECT 920000 + i FROM generate_series(1, 35) i;
    INSERT INTO academic_educator_center (person_id, center_id) SELECT 920000 + i, 9001 FROM generate_series(1, 35) i;

    -- Student i -> group: 1..120 Infantil (20 each), 121..420 Primaria (25 each).
    INSERT INTO academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on)
        SELECT 930000 + i, 9001,
               9100 + CASE WHEN i <= 120 THEN (i - 1) / 20 + 1 ELSE 6 + (i - 121) / 25 + 1 END,
               910000 + i, DATE '2026-09-01', DATE '2027-06-30'
        FROM generate_series(1, 420) i;

    INSERT INTO academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on)
        SELECT 950000 + k, 920000 + k, 9001, 9100 + k, DATE '2026-09-01', DATE '2027-06-30' FROM goal_grp;

    INSERT INTO academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on)
        SELECT 940000 + row_number() OVER (ORDER BY g.k, s.ord),
               920000 + CASE WHEN s.pool_start IS NULL THEN g.k ELSE s.pool_start + ((g.k - 1) % s.pool_size) END,
               9001, 9100 + g.k, 9200 + s.ord, DATE '2026-09-01', DATE '2027-06-30'
        FROM goal_grp g JOIN goal_sub s ON s.stage = g.stage;
    RAISE NOTICE 'GOAL-DEMO-SEED-01 loaded';
END $$;
COMMIT;
