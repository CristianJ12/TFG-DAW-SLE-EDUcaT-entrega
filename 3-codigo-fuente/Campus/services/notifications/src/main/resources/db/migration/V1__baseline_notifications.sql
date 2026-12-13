CREATE TABLE notification (
  id VARCHAR(36) PRIMARY KEY,
  event_id VARCHAR(100) NOT NULL UNIQUE,
  recipient_id VARCHAR(100) NOT NULL,
  title VARCHAR(200) NOT NULL,
  body VARCHAR(2000) NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX notification_recipient_created_idx ON notification(recipient_id, created_at DESC);
