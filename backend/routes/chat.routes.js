const express = require('express')
const authMiddleware = require('../middleware/auth.middleware')
const chatController = require('../controllers/chat.controller')

const router = express.Router()

// لیست همه session های کاربر
router.get('/sessions', authMiddleware, chatController.listSessions)

// ساخت session جدید
router.post('/sessions', authMiddleware, chatController.createSession)

// گرفتن یک session
router.get('/sessions/:sessionId', authMiddleware, chatController.getSession)

// گرفتن پیام های یک session
router.get('/sessions/:sessionId/messages', authMiddleware, chatController.listMessages)

// افزودن پیام به session
router.post('/sessions/:sessionId/messages', authMiddleware, chatController.addMessage)

// حذف session
router.delete('/sessions/:sessionId', authMiddleware, chatController.deleteSession)

// feedback برای پیام
router.post('/messages/:messageId/feedback', authMiddleware, chatController.setFeedback)

module.exports = router