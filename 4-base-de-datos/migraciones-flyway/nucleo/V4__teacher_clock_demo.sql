-- Only the synthetic teacher demo uses this table. No identity data is stored.
CREATE TABLE teacher_clock_demo (
    clock_day DATE PRIMARY KEY,
    entered_at TIMESTAMPTZ NOT NULL,
    exited_at TIMESTAMPTZ,
    CHECK ((entered_at AT TIME ZONE 'UTC')::date = clock_day),
    CHECK (exited_at IS NULL OR (
        exited_at >= entered_at AND (exited_at AT TIME ZONE 'UTC')::date = clock_day
    ))
);
