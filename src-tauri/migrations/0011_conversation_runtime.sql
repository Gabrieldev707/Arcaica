-- Activate existing conversation/message tables without copying historical rows.
ALTER TABLE messages ADD COLUMN status TEXT NOT NULL DEFAULT 'COMPLETE'
  CHECK (status IN ('PENDING','STREAMING','COMPLETE','FAILED','CANCELLED'));
ALTER TABLE messages ADD COLUMN provider_key TEXT;
ALTER TABLE messages ADD COLUMN model_key TEXT;
ALTER TABLE messages ADD COLUMN input_tokens INTEGER CHECK (input_tokens IS NULL OR input_tokens >= 0);
ALTER TABLE messages ADD COLUMN output_tokens INTEGER CHECK (output_tokens IS NULL OR output_tokens >= 0);
ALTER TABLE messages ADD COLUMN error_code TEXT CHECK (error_code IS NULL OR length(error_code) <= 64);
ALTER TABLE messages ADD COLUMN reply_to_message_id TEXT REFERENCES messages(id) ON DELETE RESTRICT;
ALTER TABLE messages ADD COLUMN attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number BETWEEN 1 AND 10);
ALTER TABLE messages ADD COLUMN updated_at TEXT;
CREATE INDEX idx_messages_pending ON messages(conversation_id,status,created_at);
CREATE UNIQUE INDEX idx_messages_reply ON messages(reply_to_message_id,attempt_number)
  WHERE role='ASSISTANT' AND reply_to_message_id IS NOT NULL;
