const fs = require('fs')
const path = require('path')
const db = require('./db')

async function initSchema() {
  console.log('🚀 Initializing PostgreSQL Database Schema...')
  try {
    const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8')
    await db.query(sql)
    console.log('✅ Schema initialized successfully!')
  } catch (error) {
    console.error('❌ Error initializing schema:', error.message)
    throw error
  }
}

if (require.main === module) {
  initSchema()
    .then(() => process.exit(0))
    .catch(() => process.exit(1))
}

module.exports = { initSchema }
