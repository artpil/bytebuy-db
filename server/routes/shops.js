const express = require('express')
const router = express.Router()
const db = require('../db')

// GET /api/shops - Get list of shops with product counts
router.get('/', async (req, res) => {
  try {
    const sql = `
      SELECT
        s.id, s.slug, s.name, s.base_link AS "baseLink", s.erid,
        COUNT(p.id) AS "productCount"
      FROM shops s
      LEFT JOIN products p ON p.source = s.slug AND p.out_of_stock = FALSE
      GROUP BY s.id, s.slug, s.name, s.base_link, s.erid
      ORDER BY "productCount" DESC, s.name ASC
    `
    const result = await db.query(sql)
    res.json({ shops: result.rows })
  } catch (err) {
    console.error('Error fetching shops:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

module.exports = router
