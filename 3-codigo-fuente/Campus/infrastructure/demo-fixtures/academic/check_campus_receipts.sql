-- After check_campus_http.py, run with psql -v ON_ERROR_STOP=1 in a new connection.
DO $$
BEGIN
    IF (SELECT count(*) FROM academic_command_receipt) <> 13
        OR EXISTS (SELECT 1 FROM academic_command_receipt WHERE actor <> 'u-admin'
            OR identity_source <> 'DEMO' OR request_key IN ('anon', 'wrong', 'foreign', 'expired', 'not-registry', 'move', 'bad-link'))
        OR (SELECT count(*) FROM academic_command_receipt WHERE operation = 'UPDATE') <> 3
        OR NOT EXISTS (SELECT 1 FROM academic_center WHERE id = 101 AND code = 'SYN-A2')
        OR NOT EXISTS (SELECT 1 FROM academic_center WHERE id = 102 AND code = 'SYN-B')
        OR NOT EXISTS (SELECT 1 FROM academic_center WHERE id = 103 AND code = 'SYN-C')
        OR NOT EXISTS (SELECT 1 FROM academic_group WHERE id = 1002 AND center_id = 102 AND code = 'P6-B')
        OR NOT EXISTS (SELECT 1 FROM academic_group WHERE id = 1003 AND year_code = '2027/2028')
        OR NOT EXISTS (SELECT 1 FROM academic_grade WHERE stage_code = 'SECONDARY' AND grade_no = 2)
        OR NOT EXISTS (SELECT 1 FROM academic_enrollment WHERE id = 5003 AND student_id = 2003 AND group_id = 1003)
        OR NOT EXISTS (SELECT 1 FROM academic_teaching WHERE id = 6003 AND subject_id = 403 AND ends_on = '2027-06-01')
    THEN
        RAISE EXCEPTION 'D04-01 persisted writes/receipts differ from expected';
    END IF;
END $$;
