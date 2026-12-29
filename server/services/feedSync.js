const { XMLParser } = require('fast-xml-parser')
const sax = require('sax')
const { Readable } = require('node:stream')
const db = require('../db')

const atomParser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' })
const FETCH_TIMEOUT_MS = 15 * 60 * 1000

function buildFeedUrl({ user, code, feedId }) {
  const params = new URLSearchParams({
    user, code, format: 'xml', currency: '', only_sale: 'true', feed_id: feedId,
  })
  return `https://export.admitad.com/en/webmaster/websites/2965579/products/export_adv_products/?${params}`
}

function buildAffiliateLink(shop, productUrl) {
  if (!shop || !shop.base_link || !productUrl) return '#'
  try {
    const link = new URL(shop.base_link)
    link.searchParams.set('ulp', productUrl)
    if (shop.erid) link.searchParams.set('erid', shop.erid)
    return link.toString()
  } catch (err) {
    return productUrl
  }
}

function stableHash(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

class TopKByHash {
  constructor(limit) {
    this.limit = limit
    this.heap = []
  }

  get size() {
    return this.heap.length
  }

  accepts(hash) {
    return this.heap.length < this.limit || hash < this.heap[0].hash
  }

  push(hash, item) {
    const heap = this.heap
    if (heap.length < this.limit) {
      heap.push({ hash, item })
      let i = heap.length - 1
      while (i > 0) {
        const parent = (i - 1) >> 1
        if (heap[parent].hash >= heap[i].hash) break
        ;[heap[parent], heap[i]] = [heap[i], heap[parent]]
        i = parent
      }
      return
    }
    if (hash >= heap[0].hash) return
    heap[0] = { hash, item }
    let i = 0
    const n = heap.length
    while (true) {
      const left = 2 * i + 1
      const right = 2 * i + 2
      let largest = i
      if (left < n && heap[left].hash > heap[largest].hash) largest = left
      if (right < n && heap[right].hash > heap[largest].hash) largest = right
      if (largest === i) break
      ;[heap[largest], heap[i]] = [heap[i], heap[largest]]
      i = largest
    }
  }

  toArray() {
    return this.heap.map((x) => x.item)
  }
}

function parseAtomFeed(xmlText, shop) {
  const data = atomParser.parse(xmlText)
  const entries = Array.isArray(data.feed?.entry) ? data.feed.entry : data.feed?.entry ? [data.feed.entry] : []
  const products = []

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]
    const id = e['g:id'] ?? `${shop.slug}-${i}`
    const title = e['g:title'] ?? `Товар ${i + 1}`
    const description = e['g:description'] ?? ''
    const affiliateLink = e['g:link']
    const image = e['g:image_link'] ?? null
    const availability = e['g:availability']
    const priceRaw = String(e['g:price'] ?? '')
    const [priceStr, currency] = priceRaw.split(' ')
    const category = e['g:product_type'] ?? ''

    if (!affiliateLink || availability !== 'in stock') continue

    products.push({
      id: `${shop.slug}-${id}`,
      title,
      description,
      price: parseFloat(priceStr) || 0,
      oldPrice: null,
      currency: currency || 'USD',
      image,
      category,
      vendor: '',
      affiliateLink,
      source: shop.slug,
    })
  }

  return products
}

function parseYmlStream(readableStream, shop, limit = 5000) {
  return new Promise((resolve, reject) => {
    const parser = sax.createStream(true, { trim: true })
    const topK = new TopKByHash(limit)
    const categories = {}

    let currentTag = null
    let inCategories = false
    let currentCategoryId = null
    let currentOffer = null
    let offerCount = 0
    let settled = false

    const finish = () => {
      if (settled) return
      settled = true
      readableStream.destroy()
      resolve(topK.toArray())
    }

    parser.on('opentag', (node) => {
      currentTag = node.name
      if (node.name === 'categories') inCategories = true
      if (inCategories && node.name === 'category') {
        currentCategoryId = node.attributes.id
        categories[currentCategoryId] = ''
      }
      if (node.name === 'offer') {
        currentOffer = { id: node.attributes.id, picture: null }
      }
    })

    parser.on('text', (text) => {
      if (inCategories && currentTag === 'category' && currentCategoryId) {
        categories[currentCategoryId] += text
        return
      }
      if (!currentOffer || !currentTag) return

      switch (currentTag) {
        case 'name': currentOffer.title = (currentOffer.title || '') + text; break
        case 'price': currentOffer.price = text; break
        case 'oldprice': currentOffer.oldPrice = text; break
        case 'currencyId': currentOffer.currency = text; break
        case 'picture': if (!currentOffer.picture) currentOffer.picture = text; break
        case 'url': currentOffer.affiliateLink = text; break
        case 'categoryId': currentOffer.categoryId = text; break
        case 'vendor': currentOffer.vendor = text; break
        case 'description':
          if ((currentOffer.description || '').length < 300) {
            currentOffer.description = (currentOffer.description || '') + text
          }
          break
      }
    })

    parser.on('closetag', (name) => {
      if (settled) return
      if (name === 'categories') inCategories = false

      if (name === 'offer' && currentOffer) {
        offerCount++
        if (currentOffer.affiliateLink) {
          const fullId = `${shop.slug}-${currentOffer.id}`
          const hash = stableHash(fullId)

          if (topK.accepts(hash)) {
            const affiliateLink = shop.slug.startsWith('aliexpress')
              ? buildAffiliateLink(shop, `https://aliexpress.com/item/${currentOffer.id}.html`)
              : currentOffer.affiliateLink

            topK.push(hash, {
              id: fullId,
              title: currentOffer.title || `Товар ${offerCount}`,
              price: parseFloat(currentOffer.price) || 0,
              oldPrice: currentOffer.oldPrice ? parseFloat(currentOffer.oldPrice) : null,
              image: currentOffer.picture || null,
              description: (currentOffer.description || '').slice(0, 300),
              category: categories[currentOffer.categoryId] || currentOffer.categoryId || '',
              vendor: currentOffer.vendor || '',
              currency: currentOffer.currency || 'USD',
              affiliateLink,
              source: shop.slug,
            })
          }
        }
        currentOffer = null
      }
      currentTag = null
    })

    const handleStreamError = (err) => {
      if (settled) return
      if (topK.size > 0) {
        console.warn(`⚠️ ${shop.slug}: stream interrupted (${err.message}), using ${topK.size} parsed items.`)
        finish()
      } else {
        settled = true
        readableStream.destroy()
        reject(err)
      }
    }

    parser.on('error', handleStreamError)
    parser.on('end', () => finish())
    readableStream.on('error', handleStreamError)
    readableStream.pipe(parser)
  })
}

async function fetchShopProducts(shop) {
  if (!shop.feed_user || !shop.feed_code || !shop.feed_id) {
    throw new Error(`Incomplete feed config for shop ${shop.slug}`)
  }

  const url = buildFeedUrl({
    user: shop.feed_user,
    code: shop.feed_code,
    feedId: shop.feed_id,
  })

  console.log(`📥 Fetching feed for ${shop.slug} (${shop.feed_format})...`)
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)

  try {
    const res = await fetch(url, { signal: controller.signal })
    clearTimeout(timeoutId)
    if (!res.ok) throw new Error(`HTTP status ${res.status}`)

    const limit = shop.feed_limit || 5000

    if (shop.feed_format === 'atom') {
      const xmlText = await res.text()
      const parsed = parseAtomFeed(xmlText, shop)
      return parsed.slice(0, limit)
    }

    if (shop.feed_format === 'yml') {
      const nodeStream = Readable.fromWeb(res.body)
      return await parseYmlStream(nodeStream, shop, limit)
    }

    throw new Error(`Unsupported format: ${shop.feed_format}`)
  } catch (err) {
    clearTimeout(timeoutId)
    throw err
  }
}

async function upsertProductsToDb(products) {
  if (!products || products.length === 0) return 0

  const todayIso = new Date().toISOString().split('T')[0]
  let count = 0

  // Bulk upsert in batches of 200
  const batchSize = 200
  for (let i = 0; i < products.length; i += batchSize) {
    const batch = products.slice(i, i + batchSize)
    const client = await db.pool.connect()

    try {
      await client.query('BEGIN')
      for (const p of batch) {
        const query = `
          INSERT INTO products (
            id, title, price, old_price, currency, image, description,
            category, vendor, affiliate_link, source, last_seen,
            out_of_stock, days_out_of_stock, noindex, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, FALSE, 0, FALSE, CURRENT_TIMESTAMP)
          ON CONFLICT (id) DO UPDATE SET
            title = EXCLUDED.title,
            price = EXCLUDED.price,
            old_price = EXCLUDED.old_price,
            currency = EXCLUDED.currency,
            image = EXCLUDED.image,
            description = EXCLUDED.description,
            category = EXCLUDED.category,
            vendor = EXCLUDED.vendor,
            affiliate_link = EXCLUDED.affiliate_link,
            last_seen = EXCLUDED.last_seen,
            out_of_stock = FALSE,
            days_out_of_stock = 0,
            noindex = FALSE,
            updated_at = CURRENT_TIMESTAMP;
        `
        const values = [
          p.id,
          p.title,
          p.price,
          p.oldPrice || null,
          p.currency || 'USD',
          p.image || null,
          p.description || null,
          p.category || null,
          p.vendor || null,
          p.affiliateLink,
          p.source,
          todayIso,
        ]
        await client.query(query, values)
        count++
      }
      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK')
      console.error('Error inserting batch:', err.message)
    } finally {
      client.release()
    }
  }

  return count
}

async function syncAllFeeds() {
  console.log('🔄 Starting full feed sync to PostgreSQL...')
  const result = await db.query('SELECT * FROM shops WHERE feed_user IS NOT NULL')
  const shops = result.rows

  if (shops.length === 0) {
    console.warn('⚠️ No active shops with feeds found in database!')
    return { syncedShops: 0, totalProducts: 0, errors: {} }
  }

  let totalSynced = 0
  const errors = {}

  for (const shop of shops) {
    try {
      const products = await fetchShopProducts(shop)
      const inserted = await upsertProductsToDb(products)
      totalSynced += inserted
      console.log(`✅ ${shop.slug}: synced ${inserted} products to DB`)
    } catch (err) {
      errors[shop.slug] = err.message
      console.error(`❌ ${shop.slug} sync failed:`, err.message)
    }
  }

  console.log(`🎉 Feed sync complete! Total products in DB updated: ${totalSynced}`)
  return { syncedShops: shops.length, totalProducts: totalSynced, errors }
}

module.exports = {
  syncAllFeeds,
  fetchShopProducts,
  upsertProductsToDb,
}
