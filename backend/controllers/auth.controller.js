require('dotenv').config()
const pool = require('../db/db')
const { hashPassword, comparePassword } = require('../utils/hash')
const { generateToken } = require('../utils/jwt')

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const buildCookieOptions = () => {
  const isProd = process.env.NODE_ENV === 'production'
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}

// Signup
const signup = async (req, res) => {
  try {
    const { name, email, password } = req.body || {}

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'name, email, password required' })
    }
    if (!emailPattern.test(email)) return res.status(400).json({ message: 'Invalid email' })
    if (password.length < 8) return res.status(400).json({ message: 'Password must be 8+ characters' })

    const normalizedEmail = email.trim().toLowerCase()
    const existing = await pool.query('SELECT id FROM users WHERE email=$1 LIMIT 1', [normalizedEmail])
    if (existing.rows[0]) return res.status(409).json({ message: 'Email already exists' })

    const hashed = await hashPassword(password)
    const result = await pool.query(
      `INSERT INTO users (full_name,email,password_hash)
       VALUES ($1,$2,$3)
       RETURNING id,full_name,email,created_at`,
      [name.trim(), normalizedEmail, hashed]
    )
    const user = result.rows[0]
    const token = generateToken(user.id)

    // Set JWT cookie
    res.cookie('token', token, buildCookieOptions())
    return res.status(201).json({
      success: true,
      user: { id: user.id, name: user.full_name, email: user.email }
    })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Internal server error' })
  }
}

// Login
const login = async (req, res) => {
  try {
    const { email, password } = req.body || {}
    if (!email || !password) return res.status(400).json({ message: 'email and password required' })

    const normalizedEmail = email.trim().toLowerCase()
    const result = await pool.query(
      `SELECT id,full_name,email,password_hash FROM users WHERE email=$1 LIMIT 1`,
      [normalizedEmail]
    )
    const user = result.rows[0]
    if (!user) return res.status(401).json({ message: 'Invalid credentials' })

    const valid = await comparePassword(password, user.password_hash)
    if (!valid) return res.status(401).json({ message: 'Invalid credentials' })

    const token = generateToken(user.id)
    res.cookie('token', token, buildCookieOptions())
    return res.json({ success: true, user: { id: user.id, name: user.full_name, email: user.email } })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Internal server error' })
  }
}

// Logout
const logout = (_req, res) => {
  res.clearCookie('token')
  res.json({ success: true })
}

// Me
const me = async (req, res) => {
  try {
    if (!req.userId) return res.status(401).json({ success: false, message: 'Unauthorized' })

    const result = await pool.query(
      `SELECT id,full_name,email,created_at FROM users WHERE id=$1`,
      [req.userId]
    )
    const user = result.rows[0]
    if (!user) return res.status(404).json({ message: 'User not found' })

    res.json({ success: true, user: { id: user.id, name: user.full_name, email: user.email } })
  } catch (err) {
    console.error(err)
    res.status(500).json({ message: 'Internal server error' })
  }
}

module.exports = { signup, login, logout, me }