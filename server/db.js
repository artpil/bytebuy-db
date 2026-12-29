const { Pool } = require('pg')
require('dotenv').config()

const connectionString =
  process.env.DATABASE_URL ||
  `postgresql://${process.env.POSTGRES_USER || 'bytebuy'}:${process.env.POSTGRES_PASSWORD || 'bytebuy_secret_password'}@${process.env.POSTGRES_HOST || 'localhost'}:${process.env.POSTGRES_PORT || 5432}/${process.env.POSTGRES_DB || 'bytebuy_db'}`

const pool = new Pool({
  connectionString,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
})

pool.on('error', (err) => {
  console.error('Unexpected database client error:', err)
})

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
}
