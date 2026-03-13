require('dotenv').config()

const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const cookieParser = require('cookie-parser')
const rateLimit = require('express-rate-limit')

const authRoutes = require('./routes/auth.routes')
const chatRoutes = require('./routes/chat.routes')
const aiRoutes = require('./routes/ai.routes')

const app = express()
const PORT = Number(process.env.PORT) || 8000

// Allowed origins
const allowedOrigins = [
  'http://localhost:4173',
  'http://localhost:5173',
    'http://localhost:3000',
  'https://ai-preoject.onrender.com',
  'https://ai-preoject.vercel.app',
  ...(process.env.CORS_ORIGINS || '').split(',').map(o => o.trim()).filter(Boolean)
]
console.log('CORS allowed origins:', allowedOrigins)

// CORS middleware
const corsOptions = {
  origin: allowedOrigins,
  methods: ['GET','POST','PUT','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization'],
  credentials: true
}
app.use(cors(corsOptions))
app.options(/.*/, cors(corsOptions))

// Security & parsing
app.use(helmet())
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

// Rate limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false
})
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.AI_RATE_LIMIT_MAX) || 60,
  standardHeaders: true,
  legacyHeaders: false
})

// Health check
app.get('/health', (_req,res) => res.json({ status: 'ok' }))

// Routes
app.use('/api/auth', authLimiter, authRoutes)
app.use('/chat', chatRoutes)
app.use('/ai', aiLimiter, aiRoutes)

// 404 handler
app.use((_req,res) => res.status(404).json({ success:false, message:'Route not found' }))

// Error handler
app.use((err,_req,res,next) => {
  if (!err) return next()
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success:false, message:'Invalid JSON body' })
  }
  console.error('Unhandled server error:', err)
  res.status(500).json({ success:false, message:'Internal server error' })
})

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})