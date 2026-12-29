const express = require('express')
const cors = require('cors')
require('dotenv').config()

const { initSchema } = require('./initDb')
const { runSeed } = require('./seed')
const productsRouter = require('./routes/products')
const shopsRouter = require('./routes/shops')
const articlesRouter = require('./routes/articles')
const sitemapRouter = require('./routes/sitemap')
const { startCronScheduler, runScheduledSync, getSyncStatus } = require('./cron')

const app = express()
const PORT = process.env.PORT || 5000

app.use(cors())
app.use(express.json())

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Mount API routes
app.use('/api/products', productsRouter)
app.use('/api/shops', shopsRouter)
app.use('/api/articles', articlesRouter)
app.use('/sitemap.xml', sitemapRouter)
app.use('/api/sitemap.xml', sitemapRouter)

// GET /api/sync-status - Check feed sync status
app.get('/api/sync-status', (req, res) => {
  res.json(getSyncStatus())
})

// POST /api/sync-feeds - Trigger feed sync on demand
app.post('/api/sync-feeds', async (req, res) => {
  try {
    const syncResult = await runScheduledSync()
    res.json({ success: true, result: syncResult })
  } catch (err) {
    console.error('Error during feed sync:', err)
    res.status(500).json({ success: false, error: err.message })
  }
})

// Start server
async function startServer() {
  try {
    await initSchema()
    await runSeed()

    // Start automated background feed sync (runs every 24 hours)
    startCronScheduler(24)

    app.listen(PORT, () => {
      console.log(`🚀 ByteBuy Express Server running on port ${PORT}`)
    })
  } catch (err) {
    console.error('❌ Failed to start server:', err)
    process.exit(1)
  }
}

startServer()
