const express = require('express')
const router = express.Router()
const db = require('../db')

const SITE_URL = process.env.SITE_URL || 'https://bytebuy.store'

function escapeXml(unsafe) {
  return String(unsafe || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

// GET /sitemap.xml - Dynamic XML Sitemap generated directly from PostgreSQL
router.get('/', async (req, res) => {
  try {
    const todayIso = new Date().toISOString().split('T')[0]

    // Fetch active products
    const productsSql = `
      SELECT id, source, updated_at
      FROM products
      WHERE out_of_stock = FALSE AND noindex = FALSE
      ORDER BY updated_at DESC
    `
    const productsRes = await db.query(productsSql)

    // Fetch articles
    const articlesSql = `
      SELECT slug, updated_at
      FROM articles
      ORDER BY updated_at DESC
    `
    const articlesRes = await db.query(articlesSql)

    // Fetch active shops
    const shopsSql = `
      SELECT slug
      FROM shops
    `
    const shopsRes = await db.query(shopsSql)

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`

    // Static main pages
    xml += `  <url>\n    <loc>${SITE_URL}/</loc>\n    <lastmod>${todayIso}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n`
    xml += `  <url>\n    <loc>${SITE_URL}/catalog</loc>\n    <lastmod>${todayIso}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.9</priority>\n  </url>\n`
    xml += `  <url>\n    <loc>${SITE_URL}/blog</loc>\n    <lastmod>${todayIso}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>\n`

    // Store filter catalog pages
    for (const s of shopsRes.rows) {
      xml += `  <url>\n    <loc>${SITE_URL}/catalog?store=${escapeXml(s.slug)}</loc>\n    <lastmod>${todayIso}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>\n`
    }

    // Article pages
    for (const a of articlesRes.rows) {
      const lastmod = a.updated_at ? new Date(a.updated_at).toISOString().split('T')[0] : todayIso
      xml += `  <url>\n    <loc>${SITE_URL}/blog/${escapeXml(a.slug)}/</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`
    }

    // Product pages
    for (const p of productsRes.rows) {
      const lastmod = p.updated_at ? new Date(p.updated_at).toISOString().split('T')[0] : todayIso
      xml += `  <url>\n    <loc>${SITE_URL}/product/${escapeXml(p.id)}/</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n`
    }

    xml += `</urlset>`

    res.header('Content-Type', 'text/xml')
    res.send(xml)
  } catch (err) {
    console.error('Error generating dynamic sitemap:', err)
    res.status(500).send('Error generating sitemap')
  }
})

module.exports = router
