const pool = require('./pgClient')

const bootstrapDb = async () => {
    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS verification_token TEXT,
        ADD COLUMN IF NOT EXISTS verification_code VARCHAR(6),
        ADD COLUMN IF NOT EXISTS verification_token_expires_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;
    `)

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_users_verification_token
        ON users(verification_token);
    `)

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_users_email_verification_code
        ON users(email, verification_code);
    `)

    await pool.query(`
        CREATE TABLE IF NOT EXISTS chat_sessions (
            id UUID PRIMARY KEY,
            user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title VARCHAR(160) NOT NULL DEFAULT 'New chat',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `)

    await pool.query(`
        CREATE TABLE IF NOT EXISTS chat_messages (
            id BIGSERIAL PRIMARY KEY,
            session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
            role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
            content TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `)

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_updated_at
        ON chat_sessions(user_id, updated_at DESC);
    `)

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_chat_messages_session_id
        ON chat_messages(session_id, id ASC);
    `)
}

module.exports = {
    bootstrapDb
}
