const { verifyToken } = require('../utils/jwt')

const authMiddleware = (req, res, next) => {
  const token = req.cookies?.token
  if (!token) {
    return res.status(401).json({ success: false, message: 'Unauthorized' })
  }

  try {
    const payload = verifyToken(token)
    req.userId = payload.userId
    return next()
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' })
  }
}

module.exports = authMiddleware
