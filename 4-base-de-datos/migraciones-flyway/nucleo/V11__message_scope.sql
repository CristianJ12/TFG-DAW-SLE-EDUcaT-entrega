-- Las conversaciones existentes mantienen destinatario, identificador y reintentos.
-- Un comunicado tiene un cuerpo y un acuse privado por destinatario.
ALTER TABLE campus_message
    ADD COLUMN announcement varchar(180),
    ALTER COLUMN recipient_id DROP NOT NULL,
    ADD CONSTRAINT message_destination CHECK ((recipient_id IS NULL) = (announcement IS NOT NULL));
CREATE INDEX campus_message_announcement ON campus_message(announcement, id DESC)
    WHERE announcement IS NOT NULL;

CREATE TABLE campus_message_delivery (
    message_id bigint NOT NULL REFERENCES campus_message(id),
    recipient_id varchar(100) NOT NULL REFERENCES accounts(id),
    read_at timestamptz,
    PRIMARY KEY (message_id, recipient_id)
);
CREATE INDEX campus_message_received ON campus_message_delivery(recipient_id, message_id DESC);

-- La Dirección de un centro nominal exige una asignación explícita de ese centro.
-- No se deduce de la existencia de una cuenta ni de un permiso de sustituciones.
CREATE TABLE campus_message_direction (
    account_id varchar(100) NOT NULL REFERENCES accounts(id),
    center_id bigint NOT NULL REFERENCES academic_center(id),
    starts_on date NOT NULL,
    ends_on date NOT NULL CHECK (starts_on < ends_on),
    PRIMARY KEY (account_id, center_id, starts_on)
);

-- Solo relaciones de la fecha civil del centro, con extremo final excluido.
-- La tutoría de un grupo no convierte en tutor a quien sustituye una clase.
CREATE VIEW campus_message_scope AS
WITH local_day AS (
    SELECT (statement_timestamp() AT TIME ZONE 'Europe/Madrid')::date AS today
), assignments AS (
    SELECT t.person_id, t.center_id, t.group_id, 'teacher' AS role
      FROM academic_teaching t, local_day d
     WHERE t.starts_on <= d.today AND d.today < t.ends_on
    UNION
    SELECT t.person_id, t.center_id, t.group_id, 'tutor'
      FROM academic_tutorship t, local_day d
     WHERE t.starts_on <= d.today AND d.today < t.ends_on
)
SELECT a.account_id, t.role, g.center_id, g.stage_code, g.id AS group_id
  FROM assignments t
  JOIN academic_teacher_account a ON a.person_id = t.person_id
  JOIN academic_group g ON g.id = t.group_id AND g.center_id = t.center_id
 CROSS JOIN local_day d
 WHERE a.starts_on <= d.today AND d.today < a.ends_on
UNION ALL
SELECT h.account_id, 'head', h.center_id, p.stage_code, NULL
  FROM coverage_head h JOIN coverage_primary p ON p.center_id = h.center_id
 CROSS JOIN local_day d
 WHERE h.starts_on <= d.today AND d.today < h.ends_on
UNION ALL
SELECT a.account_id, 'director', a.center_id, NULL, NULL
  FROM campus_message_direction a, local_day d
 WHERE a.starts_on <= d.today AND d.today < a.ends_on;
