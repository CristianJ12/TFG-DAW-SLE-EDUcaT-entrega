CREATE TABLE IF NOT EXISTS users (
  username varchar(100) PRIMARY KEY, password varchar(100) NOT NULL, enabled boolean NOT NULL
);
CREATE TABLE IF NOT EXISTS authorities (
  username varchar(100) NOT NULL REFERENCES users(username), authority varchar(50) NOT NULL,
  CONSTRAINT authorities_unique UNIQUE(username, authority)
);
CREATE TABLE IF NOT EXISTS accounts (
  id varchar(100) PRIMARY KEY REFERENCES users(username), name varchar(120) NOT NULL,
  role varchar(30) NOT NULL, label varchar(80) NOT NULL, student_id varchar(100), group_id varchar(30)
);
CREATE TABLE IF NOT EXISTS module_state (
  module varchar(40) PRIMARY KEY, revision bigint NOT NULL, payload jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS command_receipts (
  actor_id varchar(100) NOT NULL, action varchar(100) NOT NULL, command_id uuid NOT NULL,
  body_hash varchar(64) NOT NULL, response jsonb NOT NULL, PRIMARY KEY(actor_id, action, command_id)
);
CREATE TABLE IF NOT EXISTS outbox (
  id uuid PRIMARY KEY, event_id uuid NOT NULL UNIQUE, payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), delivered_at timestamptz
);

-- Spring Session JDBC tables are application-owned so repeated starts are safe.
CREATE TABLE IF NOT EXISTS spring_session (
  primary_id char(36) NOT NULL PRIMARY KEY,
  session_id char(36) NOT NULL,
  creation_time bigint NOT NULL,
  last_access_time bigint NOT NULL,
  max_inactive_interval integer NOT NULL,
  expiry_time bigint NOT NULL,
  principal_name varchar(100)
);
CREATE UNIQUE INDEX IF NOT EXISTS spring_session_ix1 ON spring_session(session_id);
CREATE INDEX IF NOT EXISTS spring_session_ix2 ON spring_session(expiry_time);
CREATE INDEX IF NOT EXISTS spring_session_ix3 ON spring_session(principal_name);
CREATE TABLE IF NOT EXISTS spring_session_attributes (
  session_primary_id char(36) NOT NULL,
  attribute_name varchar(200) NOT NULL,
  attribute_bytes bytea NOT NULL,
  CONSTRAINT spring_session_attributes_pk PRIMARY KEY(session_primary_id,attribute_name),
  CONSTRAINT spring_session_attributes_fk FOREIGN KEY(session_primary_id)
    REFERENCES spring_session(primary_id) ON DELETE CASCADE
);
