const crypto = require('crypto')
const pool = require('../db/db')

const normalizeTitle = (value) => String(value || '').trim().slice(0, 120) || 'New chat'

const getSessionForUser = async (sessionId, userId) => {
  const result = await pool.query(
    `SELECT id, title, created_at, updated_at
     FROM chat_sessions
     WHERE id = $1 AND user_id = $2
     LIMIT 1;`,
    [sessionId, userId]
  )
  return result.rows[0] || null
}

const listSessions = async (userId) => {
  const result = await pool.query(
    `SELECT id, title, created_at, updated_at
     FROM chat_sessions
     WHERE user_id = $1
     ORDER BY updated_at DESC, created_at DESC;`,
    [userId]
  )
  return result.rows
}

const createSession = async (userId, title) => {
  const id = crypto.randomUUID()
  const normalizedTitle = normalizeTitle(title)
  const result = await pool.query(
    `INSERT INTO chat_sessions (id, user_id, title)
     VALUES ($1, $2, $3)
     RETURNING id, title, created_at, updated_at;`,
    [id, userId, normalizedTitle]
  )
  return result.rows[0]
}

const listMessages = async (sessionId, userId) => {
  const result = await pool.query(
    `SELECT m.id, m.role, m.content, m.created_at,
            f.type as feedback
     FROM chat_messages m
     LEFT JOIN chat_message_feedback f
       ON f.message_id = m.id AND f.user_id = $2
     WHERE m.session_id = $1
     ORDER BY m.id ASC;`,
    [sessionId, userId]
  )
  return result.rows
}

const createMessage = async ({ sessionId, userId, role, content }) => {
  const session = await getSessionForUser(sessionId, userId)
  if (!session) {
    return { session: null, message: null, title: null }
  }

  const messageResult = await pool.query(
    `INSERT INTO chat_messages (session_id, role, content)
     VALUES ($1, $2, $3)
     RETURNING id, role, content, created_at;`,
    [sessionId, role, content]
  )

  const shouldUpdateTitle = role === 'user' && (!session.title || session.title === 'New chat')
  const nextTitle = shouldUpdateTitle ? normalizeTitle(content.slice(0, 80)) : session.title

  await pool.query(
    `UPDATE chat_sessions
     SET title = $1, updated_at = NOW()
     WHERE id = $2;`,
    [nextTitle, sessionId]
  )

  return { session, message: messageResult.rows[0], title: nextTitle }
}

const deleteSession = async (sessionId, userId) => {
  const result = await pool.query(
    `DELETE FROM chat_sessions
     WHERE id = $1 AND user_id = $2
     RETURNING id;`,
    [sessionId, userId]
  )
  return Boolean(result.rows[0])
}

const setFeedback = async ({ messageId, userId, type }) => {
  const ownership = await pool.query(
    `SELECT cs.user_id, m.role
     FROM chat_messages m
     JOIN chat_sessions cs ON cs.id = m.session_id
     WHERE m.id = $1
     LIMIT 1;`,
    [messageId]
  )
  const target = ownership.rows[0]
  if (!target || String(target.user_id) !== String(userId)) {
    return { ok: false, reason: 'not_found' }
  }
  if (target.role !== 'assistant') {
    return { ok: false, reason: 'invalid_role' }
  }

  if (!type) {
    await pool.query(
      `DELETE FROM chat_message_feedback
       WHERE message_id = $1 AND user_id = $2;`,
      [messageId, userId]
    )
    return { ok: true, type: null }
  }

  await pool.query(
    `INSERT INTO chat_message_feedback (message_id, user_id, type)
     VALUES ($1, $2, $3)
     ON CONFLICT (message_id, user_id)
     DO UPDATE SET type = EXCLUDED.type, updated_at = NOW();`,
    [messageId, userId, type]
  )

  return { ok: true, type }
}

module.exports = {
  listSessions,
  createSession,
  listMessages,
  getSessionForUser,
  createMessage,
  deleteSession,
  setFeedback
}
