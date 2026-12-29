const fs = require('fs')
const path = require('path')
const db = require('./db')
const { initSchema } = require('./initDb')
const { upsertProductsToDb } = require('./services/feedSync')

function getPublicPath(relativePath) {
  const candidates = [
    path.resolve(process.cwd(), 'public', relativePath),
    path.resolve(__dirname, '../public', relativePath),
    path.resolve(__dirname, 'public', relativePath),
  ]
  for (const p of candidates) {
    if (fs.existsSync(p)) return p
  }
  return candidates[0]
}

// SHOPS configuration
const SHOPS = [
  {
    slug: 'geekbuying', name: 'Geekbuying WW',
    baseLink: 'https://bywiola.com/c/78tuvzaw8k46ff34476c0267b86f6e/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '15502', format: 'yml', limit: 400 },
  },
  {
    slug: 'alibaba-beauty', name: 'Alibaba Beauty',
    baseLink: 'https://rzekl.com/c/pm1aev55cl46ff34476c219aa26f6f/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '17675', format: 'atom', limit: 100 },
  },
  {
    slug: 'alibaba-jewelry', name: 'Alibaba Jewelry',
    baseLink: 'https://rzekl.com/c/pm1aev55cl46ff34476c219aa26f6f/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '17676', format: 'atom', limit: 100 },
  },
  {
    slug: 'alibaba-electronics', name: 'Alibaba Electronics',
    baseLink: 'https://rzekl.com/c/pm1aev55cl46ff34476c219aa26f6f/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '17677', format: 'atom', limit: 100 },
  },
  {
    slug: 'alibaba-apparel', name: 'Alibaba Apparel',
    baseLink: 'https://rzekl.com/c/pm1aev55cl46ff34476c219aa26f6f/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '17678', format: 'atom', limit: 100 },
  },
  {
    slug: 'alibaba-home-garden', name: 'Alibaba Home & Garden',
    baseLink: 'https://rzekl.com/c/pm1aev55cl46ff34476c219aa26f6f/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '17679', format: 'atom', limit: 100 },
  },
  {
    slug: 'alibaba-sports', name: 'Alibaba Sports',
    baseLink: 'https://rzekl.com/c/pm1aev55cl46ff34476c219aa26f6f/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '17680', format: 'atom', limit: 100 },
  },
  {
    slug: 'aliexpress', name: 'AliExpress WW',
    baseLink: 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '15830', format: 'yml', limit: 100 },
  },
  {
    slug: 'aliexpress-under10', name: 'AliExpress до $10',
    baseLink: 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '14107', format: 'yml', limit: 100 },
  },
  {
    slug: 'aliexpress-10-25', name: 'AliExpress $10-25',
    baseLink: 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '14267', format: 'yml', limit: 100 },
  },
  {
    slug: 'aliexpress-25-40', name: 'AliExpress $25-40',
    baseLink: 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '14280', format: 'yml', limit: 100 },
  },
  {
    slug: 'aliexpress-40-55', name: 'AliExpress $40-55',
    baseLink: 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '14281', format: 'yml', limit: 100 },
  },
  {
    slug: 'aliexpress-55-70', name: 'AliExpress $55-70',
    baseLink: 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '14282', format: 'yml', limit: 100 },
  },
  {
    slug: 'aliexpress-70-85', name: 'AliExpress $70-85',
    baseLink: 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '14283', format: 'yml', limit: 100 },
  },
  {
    slug: 'aliexpress-85-100', name: 'AliExpress $85-100',
    baseLink: 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '14284', format: 'yml', limit: 100 },
  },
  {
    slug: 'aliexpress-100+', name: 'AliExpress $100+',
    baseLink: 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '14285', format: 'yml', limit: 100 },
  },
  {
    slug: 'joom', name: 'Joom RU',
    baseLink: 'https://aflink.ru/c/18vhi6r5cv46ff34476c79deb39b46/',
    erid: '5jtCeReNwxHpfQTFuc3CS5J',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '26249', format: 'yml', limit: 100 },
  },
  {
    slug: 'doctorslon', name: 'DoctorSlon',
    baseLink: 'https://yjfca.com/c/v2823rwv7o46ff34476c3d0c9a2446/',
    erid: '2bL9aMPo2e49hMef4pfz6VfpGb',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '24097', format: 'yml', limit: 200 },
  },
  {
    slug: 'noracora', name: 'Noracora',
    baseLink: 'https://qwpeg.com/c/of8pqgktr246ff34476cc8dbeb8f0d/',
    feed: { user: 'artyom_pilosyane1eab', code: 'omnqg95dlj', feedId: '24535', format: 'yml', limit: 200 },
  }
]

async function seedShops() {
  console.log('🌱 Seeding shops...')
  for (const shop of SHOPS) {
    const query = `
      INSERT INTO shops (slug, name, base_link, feed_user, feed_code, feed_id, feed_format, feed_limit, erid)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (slug) DO UPDATE SET
        name = EXCLUDED.name,
        base_link = EXCLUDED.base_link,
        feed_user = EXCLUDED.feed_user,
        feed_code = EXCLUDED.feed_code,
        feed_id = EXCLUDED.feed_id,
        feed_format = EXCLUDED.feed_format,
        feed_limit = EXCLUDED.feed_limit,
        erid = EXCLUDED.erid,
        updated_at = CURRENT_TIMESTAMP;
    `
    await db.query(query, [
      shop.slug,
      shop.name,
      shop.baseLink,
      shop.feed?.user || null,
      shop.feed?.code || null,
      shop.feed?.feedId || null,
      shop.feed?.format || null,
      shop.feed?.limit || 5000,
      shop.erid || null,
    ])
  }
  console.log('✅ Shops seeded!')
}

async function seedArticles() {
  console.log('🌱 Seeding articles...')
  const articlesIndexFile = getPublicPath('articles/index.json')
  if (!fs.existsSync(articlesIndexFile)) {
    console.log('ℹ️ No articles index found, skipping articles seed.')
    return
  }

  try {
    const indexData = JSON.parse(fs.readFileSync(articlesIndexFile, 'utf-8'))
    const articles = Array.isArray(indexData) ? indexData : indexData.articles || []

    for (const artMeta of articles) {
      let content = ''
      const articleFile = getPublicPath(`articles/${artMeta.slug}.json`)
      if (fs.existsSync(articleFile)) {
        try {
          const fullArt = JSON.parse(fs.readFileSync(articleFile, 'utf-8'))
          content = fullArt.content || ''
        } catch (e) {
          console.warn(`Could not read article file for ${artMeta.slug}`)
        }
      }

      const query = `
        INSERT INTO articles (slug, title, meta_description, featured_image, content)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (slug) DO UPDATE SET
          title = EXCLUDED.title,
          meta_description = EXCLUDED.meta_description,
          featured_image = EXCLUDED.featured_image,
          content = EXCLUDED.content,
          updated_at = CURRENT_TIMESTAMP;
      `
      await db.query(query, [
        artMeta.slug,
        artMeta.title,
        artMeta.metaDescription || artMeta.description || null,
        artMeta.featuredImage || artMeta.image || null,
        content,
      ])
    }
    console.log(`✅ Seeded ${articles.length} articles!`)
  } catch (err) {
    console.error('Error seeding articles:', err.message)
  }
}

async function seedProductsFromStaticFile() {
  console.log('🌱 Seeding products from public/products.json...')
  const productsJsonFile = getPublicPath('products.json')
  if (!fs.existsSync(productsJsonFile)) {
    console.log('ℹ️ No static public/products.json found at path:', productsJsonFile)
    return
  }

  try {
    const data = JSON.parse(fs.readFileSync(productsJsonFile, 'utf-8'))
    const rawProducts = data.products || []
    const mappedProducts = rawProducts.map((p) => ({
      id: p.id,
      title: p.title,
      price: p.price,
      oldPrice: p.oldPrice || null,
      currency: p.currency || 'USD',
      image: p.image,
      description: p.description,
      category: p.category,
      vendor: p.vendor,
      affiliateLink: p.affiliateLink || p.url || '#',
      source: p.source,
    }))

    const inserted = await upsertProductsToDb(mappedProducts)
    console.log(`✅ Seeded ${inserted} products from static JSON into database!`)
  } catch (err) {
    console.error('Error seeding products:', err.message)
  }
}

async function runSeed() {
  await initSchema()
  await seedShops()
  await seedArticles()
  await seedProductsFromStaticFile()
  console.log('🎉 Database seeding completed successfully!')
}

if (require.main === module) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err)
      process.exit(1)
    })
}

module.exports = { runSeed }
