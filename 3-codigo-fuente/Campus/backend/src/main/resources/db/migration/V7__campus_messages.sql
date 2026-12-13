CREATE TABLE campus_message (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sender_id varchar(100) NOT NULL REFERENCES accounts(id),
    recipient_id varchar(100) NOT NULL REFERENCES accounts(id),
    command_id uuid NOT NULL,
    body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
    sent_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    read_at timestamptz,
    CHECK (sender_id <> recipient_id),
    UNIQUE (sender_id, command_id)
);
CREATE INDEX campus_message_pair ON campus_message (sender_id, recipient_id, id DESC);
CREATE INDEX campus_message_unread ON campus_message (recipient_id, sender_id) WHERE read_at IS NULL;
