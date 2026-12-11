ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id) WHERE google_id IS NOT NULL;

UPDATE theories SET order_index = 0 WHERE order_index IS NULL;
UPDATE theories SET is_published = TRUE WHERE is_published IS NULL;
ALTER TABLE theories
    ALTER COLUMN order_index SET NOT NULL,
    ALTER COLUMN is_published SET NOT NULL;

DROP INDEX IF EXISTS idx_problems_slug;
DROP INDEX IF EXISTS idx_theories_slug;
