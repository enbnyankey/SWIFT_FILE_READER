-- Password reset tokens for self-service "Forgot password".
-- The server also creates this automatically on first use (CREATE TABLE IF NOT EXISTS).
CREATE TABLE IF NOT EXISTS tb_password_resets (
  id SERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,   -- SHA-256 of the emailed token; the raw token is never stored
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
