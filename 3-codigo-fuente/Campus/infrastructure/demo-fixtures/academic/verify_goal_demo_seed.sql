-- GOAL-DEMO-SEED-01 verification (read-only). Raises on first failure.
DO $$
DECLARE n bigint; bad bigint;
BEGIN
    IF current_database() !~ '^educat_demo_[a-z0-9_]+$' THEN RAISE EXCEPTION 'C1 database name'; END IF;
    SELECT count(*) INTO n FROM academic_center WHERE id = 9001 AND code = 'GOAL-DEMO-01';
    IF n <> 1 THEN RAISE EXCEPTION 'C2 center GOAL-DEMO-01 missing (%)', n; END IF;
    SELECT count(*) INTO n FROM academic_year WHERE center_id = 9001 AND year_code = '2026/2027';
    IF n <> 1 THEN RAISE EXCEPTION 'C2 year (%)', n; END IF;
    SELECT count(*) INTO n FROM academic_stage WHERE code IN ('DEMO_INF','DEMO_PRI');
    IF n <> 2 THEN RAISE EXCEPTION 'C2 stages (%)', n; END IF;
    SELECT count(*) INTO n FROM academic_student WHERE center_id = 9001;
    IF n <> 420 THEN RAISE EXCEPTION 'C3 students % <> 420', n; END IF;
    SELECT count(*) INTO n FROM academic_educator_center WHERE center_id = 9001;
    IF n <> 35 THEN RAISE EXCEPTION 'C3 educators % <> 35', n; END IF;
    SELECT count(*) INTO n FROM academic_group WHERE center_id = 9001;
    IF n <> 18 THEN RAISE EXCEPTION 'C3 groups % <> 18', n; END IF;
    SELECT count(*) INTO n FROM academic_group WHERE center_id = 9001 AND stage_code = 'DEMO_INF';
    IF n <> 6 THEN RAISE EXCEPTION 'C4 infantil groups %', n; END IF;
    SELECT count(*) INTO n FROM academic_group WHERE center_id = 9001 AND stage_code = 'DEMO_PRI';
    IF n <> 12 THEN RAISE EXCEPTION 'C4 primaria groups %', n; END IF;
    SELECT count(*) INTO bad FROM academic_group g WHERE g.center_id = 9001
      AND (SELECT count(*) FROM academic_enrollment e WHERE e.group_id = g.id)
          <> CASE g.stage_code WHEN 'DEMO_INF' THEN 20 ELSE 25 END;
    IF bad <> 0 THEN RAISE EXCEPTION 'C4 % groups with wrong size', bad; END IF;
    SELECT count(*) INTO bad FROM academic_group WHERE center_id = 9001
      AND NOT ((stage_code = 'DEMO_INF' AND grade_no BETWEEN 1 AND 3) OR (stage_code = 'DEMO_PRI' AND grade_no BETWEEN 1 AND 6));
    IF bad <> 0 THEN RAISE EXCEPTION 'C4 % groups with bad grade', bad; END IF;
    SELECT count(*) INTO bad FROM academic_student s WHERE s.center_id = 9001
      AND (SELECT count(*) FROM academic_enrollment e WHERE e.student_id = s.id AND e.center_id = 9001) <> 1;
    IF bad <> 0 THEN RAISE EXCEPTION 'C5 % students without exactly 1 enrollment', bad; END IF;
    SELECT count(*) INTO n FROM academic_enrollment WHERE center_id = 9001;
    IF n <> 420 THEN RAISE EXCEPTION 'C5 enrollments %', n; END IF;
    SELECT count(*) INTO bad FROM academic_group g WHERE g.center_id = 9001
      AND (SELECT count(*) FROM academic_tutorship t WHERE t.group_id = g.id) <> 1;
    IF bad <> 0 THEN RAISE EXCEPTION 'C6 % groups without exactly 1 tutor', bad; END IF;
    SELECT count(DISTINCT person_id) INTO n FROM academic_tutorship WHERE center_id = 9001;
    IF n <> 18 THEN RAISE EXCEPTION 'C6 distinct tutors %', n; END IF;
    SELECT count(*) INTO bad FROM academic_tutorship t WHERE t.center_id = 9001
      AND NOT EXISTS (SELECT 1 FROM academic_teaching x WHERE x.person_id = t.person_id AND x.group_id = t.group_id);
    IF bad <> 0 THEN RAISE EXCEPTION 'C6 % tutors not teaching own group', bad; END IF;
    SELECT count(*) INTO n FROM academic_group_subject WHERE center_id = 9001;
    IF n <> 138 THEN RAISE EXCEPTION 'C7 offers %', n; END IF;
    SELECT count(*) INTO n FROM academic_teaching WHERE center_id = 9001;
    IF n <> 138 THEN RAISE EXCEPTION 'C7 teachings %', n; END IF;
    SELECT count(*) INTO bad FROM academic_group_subject o WHERE o.center_id = 9001
      AND (SELECT count(*) FROM academic_teaching x WHERE x.center_id = 9001 AND x.group_id = o.group_id AND x.subject_id = o.subject_id) <> 1;
    IF bad <> 0 THEN RAISE EXCEPTION 'C7 % offers without exactly 1 teacher', bad; END IF;
    SELECT count(*) INTO bad FROM academic_group_subject o
      JOIN academic_group g ON g.id = o.group_id AND g.center_id = o.center_id
      JOIN academic_subject s ON s.id = o.subject_id AND s.center_id = o.center_id
     WHERE o.center_id = 9001
       AND s.code NOT LIKE CASE g.stage_code WHEN 'DEMO_INF' THEN 'INF\_%' ELSE 'PRI\_%' END;
    IF bad <> 0 THEN RAISE EXCEPTION 'C7 % offers with subject of other stage', bad; END IF;
    SELECT count(*) INTO bad FROM academic_educator_center c WHERE c.center_id = 9001
      AND NOT EXISTS (SELECT 1 FROM academic_teaching x WHERE x.person_id = c.person_id);
    IF bad <> 0 THEN RAISE EXCEPTION 'C8 % educators without teaching', bad; END IF;
    SELECT count(*) INTO n FROM academic_educator WHERE person_id BETWEEN 920001 AND 920035;
    IF n <> 35 THEN RAISE EXCEPTION 'C8 educator rows %', n; END IF;
    SELECT (SELECT count(*) FROM academic_demo_grant WHERE scope_id = 9001 OR actor LIKE 'goal-demo%')
         + (SELECT count(*) FROM academic_command_receipt WHERE center_id = 9001)
         + (SELECT count(*) FROM users WHERE username LIKE 'goal-demo%' OR username LIKE 'GOAL-DEMO%')
         + (SELECT count(*) FROM accounts WHERE student_id::text ~ '^9100' OR group_id ~ '^91')
         + (SELECT count(*) FROM pd_assignment WHERE center_id = '9001')
         + (SELECT count(*) FROM module_state WHERE module ILIKE '%goal%demo%')
      INTO n;
    IF n <> 0 THEN RAISE EXCEPTION 'C9 seed leaked % profile/permission rows', n; END IF;
    SELECT (SELECT count(*) FROM academic_student WHERE center_id = 9001 AND id NOT BETWEEN 910001 AND 910420)
         + (SELECT count(*) FROM academic_group WHERE center_id = 9001 AND id NOT BETWEEN 9101 AND 9118)
         + (SELECT count(*) FROM academic_subject WHERE center_id = 9001 AND id NOT BETWEEN 9201 AND 9214)
         + (SELECT count(*) FROM academic_enrollment WHERE center_id = 9001 AND id NOT BETWEEN 930001 AND 930420)
         + (SELECT count(*) FROM academic_teaching WHERE center_id = 9001 AND id NOT BETWEEN 940001 AND 940138)
         + (SELECT count(*) FROM academic_tutorship WHERE center_id = 9001 AND id NOT BETWEEN 950001 AND 950018)
      INTO n;
    IF n <> 0 THEN RAISE EXCEPTION 'C10 % rows outside reserved ranges', n; END IF;
    RAISE NOTICE 'GOAL-DEMO-SEED-01 verify OK';
END $$;
