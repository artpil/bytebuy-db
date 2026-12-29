const fs = require('fs')
const path = require('path')
const db = require('./db')

async function exportProductsToJson() {
  console.log('📦 Exporting products from PostgreSQL to public/products.json...')
  const sql = `
    SELECT
      id, title, price, old_price AS "oldPrice", currency, image,
      description, category, vendor, affiliate_link AS "affiliateLink",
      source, last_seen AS "lastSeen", out_of_stock AS "outOfStock",
      days_out_of_stock AS "daysOutOfStock", noindex
    FROM products
    ORDER BY created_at DESC
  `
  const res = await db.query(sql)
  const products = res.rows.map((p) => ({
    id: p.id,
    title: p.title,
    price: parseFloat(p.price) || 0,
    oldPrice: p.oldPrice ? parseFloat(p.oldPrice) : null,
    image: p.image,
    description: p.description,
    category: p.category,
    vendor: p.vendor,
    currency: p.currency,
    affiliateLink: p.affiliateLink,
    source: p.source,
    lastSeen: p.lastSeen,
    outOfStock: p.outOfStock,
    daysOutOfStock: p.daysOutOfStock,
    noindex: p.noindex,
  }))

  const outPath = path.resolve(__dirname, '../public/products.json')
  fs.writeFileSync(outPath, JSON.stringify({ products, errors: {}, updatedAt: new Date().toISOString() }))
  console.log(`✅ Exported ${products.length} products to public/products.json!`)
}

if (require.main === module) {
  exportProductsToJson()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

module.exports = { exportProductsToJson }
