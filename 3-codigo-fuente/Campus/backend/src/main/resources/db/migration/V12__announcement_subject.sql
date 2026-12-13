-- Los comunicados anteriores conservan el asunto nulo y los acuses ya registrados.
ALTER TABLE campus_message
    ADD COLUMN subject varchar(80),
    ADD CONSTRAINT message_subject_for_announcements
        CHECK (subject IS NULL OR (announcement IS NOT NULL AND btrim(subject) <> ''));
