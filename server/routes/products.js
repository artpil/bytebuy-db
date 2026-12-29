const express = require('express')
const router = express.Router()
const db = require('../db')

// GET /api/products - Get list of products with filtering, search, pagination
router.get('/', async (req, res) => {
  try {
    const {
      shop,
      category,
      search,
      minPrice,
      maxPrice,
      sort = 'newest',
      limit = 10000,
      offset = 0,
      includeOutOfStock = 'false',
    } = req.query

    const conditions = []
    const params = []

    if (includeOutOfStock !== 'true') {
      conditions.push(`out_of_stock = FALSE`)
    }

    if (shop) {
      params.push(shop)
      conditions.push(`source = $${params.length}`)
    }

    if (category) {
      params.push(`%${category}%`)
      conditions.push(`category ILIKE $${params.length}`)
    }

    if (search) {
      params.push(`%${search}%`)
      conditions.push(`(title ILIKE $${params.length} OR description ILIKE $${params.length})`)
    }

    if (minPrice) {
      params.push(parseFloat(minPrice))
      conditions.push(`price >= $${params.length}`)
    }

    if (maxPrice) {
      params.push(parseFloat(maxPrice))
      conditions.push(`price <= $${params.length}`)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    // Ordering
    let orderBy = 'created_at DESC'
    if (sort === 'price_asc') orderBy = 'price ASC'
    if (sort === 'price_desc') orderBy = 'price DESC'
    if (sort === 'discount') orderBy = '(old_price - price) DESC NULLS LAST'

    // Count query
    const countSql = `SELECT COUNT(*) FROM products ${whereClause}`
    const countRes = await db.query(countSql, params)
    const totalCount = parseInt(countRes.rows[0].count, 10)

    // Data query
    const limitNum = parseInt(limit, 10) || 100
    const offsetNum = parseInt(offset, 10) || 0

    params.push(limitNum)
    const limitParamIndex = params.length
    params.push(offsetNum)
    const offsetParamIndex = params.length

    const dataSql = `
      SELECT
        id, title, price, old_price AS "oldPrice", currency, image,
        description, category, vendor, affiliate_link AS "affiliateLink",
        source, last_seen AS "lastSeen", out_of_stock AS "outOfStock",
        days_out_of_stock AS "daysOutOfStock", noindex
      FROM products
      ${whereClause}
      ORDER BY ${orderBy}
      LIMIT $${limitParamIndex} OFFSET $${offsetParamIndex}
    `

    const dataRes = await db.query(dataSql, params)

    res.json({
      products: dataRes.rows,
      pagination: {
        total: totalCount,
        limit: limitNum,
        offset: offsetNum,
        hasMore: offsetNum + dataRes.rows.length < totalCount,
      },
    })
  } catch (err) {
    console.error('Error fetching products:', err)
    res.status(500).json({ error: 'Internal server error', message: err.message })
  }
})

// GET /api/products/categories - List unique categories
router.get('/categories', async (req, res) => {
  try {
    const sql = `
      SELECT category, COUNT(*) as count
      FROM products
      WHERE category IS NOT NULL AND category != '' AND out_of_stock = FALSE
      GROUP BY category
      ORDER BY count DESC
    `
    const result = await db.query(sql)
    res.json({ categories: result.rows })
  } catch (err) {
    console.error('Error fetching categories:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// GET /api/products/:id - Single product details
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const sql = `
      SELECT
        id, title, price, old_price AS "oldPrice", currency, image,
        description, category, vendor, affiliate_link AS "affiliateLink",
        source, last_seen AS "lastSeen", out_of_stock AS "outOfStock",
        days_out_of_stock AS "daysOutOfStock", noindex
      FROM products
      WHERE id = $1
    `
    const result = await db.query(sql, [id])
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' })
    }
    res.json({ product: result.rows[0] })
  } catch (err) {
    console.error('Error fetching product by ID:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

module.exports = router
