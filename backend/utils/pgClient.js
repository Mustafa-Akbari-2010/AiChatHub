const { Pool } = require('pg')

const pool = process.env.DATABASE_URL
    ? new Pool({ connectionString: process.env.DATABASE_URL })
    : new Pool({
          host: process.env.DATABASE_HOST || 'localhost',
          port: Number(process.env.DATABASE_PORT) || 5432,
          database: process.env.DATABASE_NAME,
          user: process.env.DATABASE_USER,
          password: process.env.DATABASE_PASSWORD
      })

module.exports = pool
