const jwt = require('jsonwebtoken')
const pool = require('../utils/pgClient')

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d'
const DEV_FALLBACK_JWT_SECRET = 'dev_jwt_secret_change_me'

const getJwtSecret = () => {
    if (process.env.JWT_SECRET) {
        return process.env.JWT_SECRET
    }

    if (process.env.NODE_ENV !== 'production') {
        return DEV_FALLBACK_JWT_SECRET
    }
b
    throw new Error('JWT_SECRET is required')
}

const signToken = (user) => {
    return jwt.sign(
        {
            id: user.id,
            email: user.email,
            role: user.role
        },
        getJwtSecret(),
        { expiresIn: JWT_EXPIRES_IN }
    )
}

const extractToken = (req) => {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return null
    }
    return authHeader.slice(7)
}

const optionalAuth = async (req, _res, next) => {
    try {
        const token = extractToken(req)
        if (!token) {
            return next()
        }

        const payload = jwt.verify(token, getJwtSecret())
        const result = await pool.query(
            `SELECT id, email, role, is_active
             FROM users
             WHERE id = $1
             LIMIT 1;`,
            [payload.id]
        )
        const user = result.rows[0]
        if (!user || !user.is_active) {
            return next()
        }

        req.user = {
            id: user.id,
            email: user.email,
            role: user.role
        }
        return next()
    } catch {
        return next()
    }
}

const requireAuth = async (req, res, next) => {
    try {
        const token = extractToken(req)
        if (!token) {
            return res.status(401).json({ message: 'Authentication required' })
        }

        const payload = jwt.verify(token, getJwtSecret())
        const result = await pool.query(
            `SELECT id, email, role, is_active
             FROM users
             WHERE id = $1
             LIMIT 1;`,
            [payload.id]
        )
        const user = result.rows[0]
        if (!user || !user.is_active) {
            return res.status(401).json({ message: 'Account not found or inactive. Please sign in again.' })
        }

        req.user = {
            id: user.id,
            email: user.email,
            role: user.role
        }
        return next()
    } catch {
        return res.status(401).json({ message: 'Invalid or expired token' })
    }
}

const requireRoles = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Authentication required' })
        }
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ message: 'Forbidden' })
        }
        return next()
    }
}

module.exports = {
    signToken,
    optionalAuth,
    requireAuth,
    requireRoles
}
