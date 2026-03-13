const chatService = require('../services/chat.service')
const errorHandler = require('../utils/errorHandler')

const allowedRoles = ['user', 'assistant', 'system']
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const isUuid = (value) => uuidPattern.test(String(value || '').trim())
const normalizeTitle = (value) => String(value || '').trim().slice(0, 120) || 'New chat'

const mapSessionSummary = (row) => ({
  id: row.id,
  title: row.title,
  createdAt: row.created_at,
  updatedAt: row.updated_at
})

const mapMessages = (messages) =>
  messages.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    createdAt: m.created_at,
    feedback: m.feedback || null
  }))

const mapSessionWithMessages = (session, messages) => ({
  id: session.id,
  title: session.title,
  createdAt: session.created_at,
  updatedAt: session.updated_at,
  messages: mapMessages(messages)
})

const listSessions = async (req, res) => {
  try {
    const sessions = await chatService.listSessions(req.userId)
    return res.status(200).json({ sessions: sessions.map(mapSessionSummary) })
  } catch (err) {
    return errorHandler(err, res)
  }
}

const createSession = async (req, res) => {
  try {
    const title = normalizeTitle(req.body?.title)
    const session = await chatService.createSession(req.userId, title)
    return res.status(201).json({ session: mapSessionSummary(session) })
  } catch (err) {
    return errorHandler(err, res)
  }
}

const getSession = async (req, res) => {
  try {
    const sessionId = req.params.sessionId
    if (!isUuid(sessionId)) {
      return res.status(400).json({ message: 'Invalid session id' })
    }

    const session = await chatService.getSessionForUser(sessionId, req.userId)
    if (!session) {
      return res.status(404).json({ message: 'Session not found' })
    }

    const messages = await chatService.listMessages(sessionId, req.userId)

    return res.status(200).json({
      session: mapSessionWithMessages(session, messages)
    })
  } catch (err) {
    return errorHandler(err, res)
  }
}

/* NEW ENDPOINT */
const listMessages = async (req, res) => {
  try {
    const sessionId = req.params.sessionId

    if (!isUuid(sessionId)) {
      return res.status(400).json({ message: 'Invalid session id' })
    }

    const session = await chatService.getSessionForUser(sessionId, req.userId)
    if (!session) {
      return res.status(404).json({ message: 'Session not found' })
    }

    const messages = await chatService.listMessages(sessionId, req.userId)

    return res.status(200).json({
      messages: mapMessages(messages)
    })
  } catch (err) {
    return errorHandler(err, res)
  }
}

const addMessage = async (req, res) => {
  try {
    const sessionId = req.params.sessionId
    if (!isUuid(sessionId)) {
      return res.status(400).json({ message: 'Invalid session id' })
    }

    const role = String(req.body?.role || '').trim().toLowerCase()
    const content = String(req.body?.content || '')

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ message: 'Invalid message role' })
    }

    if (!content.trim()) {
      return res.status(400).json({ message: 'Message content is required' })
    }

    if (content.length > 20000) {
      return res.status(400).json({
        message: 'Message content is too long (max 20000 chars)'
      })
    }

    const result = await chatService.createMessage({
      sessionId,
      userId: req.userId,
      role,
      content
    })

    if (!result.session) {
      return res.status(404).json({ message: 'Session not found' })
    }

    return res.status(201).json({
      message: {
        id: result.message.id,
        role: result.message.role,
        content: result.message.content,
        createdAt: result.message.created_at,
        feedback: null
      },
      title: result.title
    })
  } catch (err) {
    return errorHandler(err, res)
  }
}

const deleteSession = async (req, res) => {
  try {
    const sessionId = req.params.sessionId

    if (!isUuid(sessionId)) {
      return res.status(400).json({ message: 'Invalid session id' })
    }

    const deleted = await chatService.deleteSession(sessionId, req.userId)

    if (!deleted) {
      return res.status(404).json({ message: 'Session not found' })
    }

    return res.status(200).json({ message: 'Session deleted' })
  } catch (err) {
    return errorHandler(err, res)
  }
}

const setFeedback = async (req, res) => {
  try {
    const messageId = Number(req.params.messageId)

    if (!Number.isInteger(messageId)) {
      return res.status(400).json({ message: 'Invalid message id' })
    }

    const rawType = String(req.body?.type || '').trim().toLowerCase()
    const type = rawType === '' ? null : rawType

    if (type && !['like', 'dislike'].includes(type)) {
      return res.status(400).json({ message: 'Invalid feedback type' })
    }

    const result = await chatService.setFeedback({
      messageId,
      userId: req.userId,
      type
    })

    if (!result.ok && result.reason === 'not_found') {
      return res.status(404).json({ message: 'Message not found' })
    }

    if (!result.ok && result.reason === 'invalid_role') {
      return res.status(400).json({
        message: 'Feedback allowed only for assistant messages'
      })
    }

    return res.status(200).json({
      messageId,
      feedback: result.type || null
    })
  } catch (err) {
    return errorHandler(err, res)
  }
}

module.exports = {
  listSessions,
  createSession,
  getSession,
  listMessages,
  addMessage,
  deleteSession,
  setFeedback
}