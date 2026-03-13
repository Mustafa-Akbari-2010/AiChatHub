const bcrypt = require('bcryptjs')

const SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS) || 10

const hashPassword = async (password) => {
  return bcrypt.hash(password, SALT_ROUNDS)
}

const comparePassword = async (password, hashedPassword) => {
  return bcrypt.compare(password, hashedPassword)
}

module.exports = { hashPassword, comparePassword }
