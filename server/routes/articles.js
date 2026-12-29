const express = require('express')
const router = express.Router()
const db = require('../db')

// GET /api/articles - List all articles
router.get('/', async (req, res) => {
  try {
    const sql = `
      SELECT id, slug, title, meta_description AS "metaDescription", featured_image AS "featuredImage", created_at AS "createdAt"
      FROM articles
      ORDER BY created_at DESC
    `
    const result = await db.query(sql)
    res.json({ articles: result.rows })
  } catch (err) {
    console.error('Error fetching articles:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// GET /api/articles/:slug - Single article details
router.get('/:slug', async (req, res) => {
  try {
    const { slug } = req.params
    const sql = `
      SELECT id, slug, title, meta_description AS "metaDescription", featured_image AS "featuredImage", content, created_at AS "createdAt"
      FROM articles
      WHERE slug = $1
    `
    const result = await db.query(sql, [slug])
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Article not found' })
    }
    res.json({ article: result.rows[0] })
  } catch (err) {
    console.error('Error fetching article:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

module.exports = router
