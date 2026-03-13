require('dotenv').config()

const path = require('path')
const { spawnSync } = require('child_process')

const migrateFile = path.join(__dirname, '..', 'db', 'migrate.sql')

const databaseUrl = process.env.DATABASE_URL
const host = process.env.DATABASE_HOST
const port = process.env.DATABASE_PORT
const database = process.env.DATABASE_NAME
const user = process.env.DATABASE_USER
const password = process.env.DATABASE_PASSWORD

const run = (command, args, env) => {
  const result = spawnSync(command, args, { stdio: 'inherit', env })
  if (result.error) {
    console.error('Failed to run psql:', result.error.message)
    process.exit(1)
  }
  process.exit(result.status || 0)
}

if (databaseUrl) {
  run('psql', [databaseUrl, '-f', migrateFile], process.env)
}

if (!host || !port || !database || !user) {
  console.error('DATABASE_URL or DATABASE_HOST/DATABASE_PORT/DATABASE_NAME/DATABASE_USER is required.')
  process.exit(1)
}

run(
  'psql',
  ['-f', migrateFile],
  {
    ...process.env,
    PGHOST: host,
    PGPORT: String(port),
    PGDATABASE: database,
    PGUSER: user,
    PGPASSWORD: password || ''
  }
)
