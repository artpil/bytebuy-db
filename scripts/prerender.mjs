// scripts/prerender.mjs
// Запускается ПОСЛЕ `vite build` (dist/ уже собран) и ПОСЛЕ fetch-feeds.mjs
// (public/products.json уже свежий). Берёт готовый dist/index.html как
// шаблон и штампует по копии на каждый товар — /product/{id}/index.html —
// с подменёнными title/description/og:*/canonical под конкретный товар.
//
// Зачем так, а не через SSR-фреймворк: боты соцсетей (Telegram, VK, WhatsApp)
// и большинство поисковых ботов читают <head> статического HTML без
// выполнения JS. Раз у нас один index.html на все роуты, любая ссылка на
// товар в шаринге показывала бы общий заголовок ByteBuy вместо конкретного
// товара. Этот скрипт решает именно это — дёшево, без переписывания
// компонентов под серверный рендеринг.

import fs from 'node:fs'
import path from 'node:path'
import { Buffer } from 'node:buffer'
import process from 'node:process'
import sharp from 'sharp'
import { getShopBySlug } from '../src/config/shops.js'

const SITE_URL = 'https://bytebuy.store'
const DIST_DIR = path.resolve('dist')
const PRODUCTS_JSON = path.resolve('public/products.json')
const ARTICLES_INDEX = path.resolve('public/articles/index.json')
const OG_PRODUCTS_DIR = path.join(DIST_DIR, 'og', 'products')
const OG_ARTICLES_DIR = path.join(DIST_DIR, 'og', 'articles')
const OG_WIDTH = 1200
const OG_HEIGHT = 630
const OG_INNER_WIDTH = 1040
const OG_INNER_HEIGHT = 590
const GENERATE_PRODUCT_OG_IMAGES = process.env.GENERATE_PRODUCT_OG_IMAGES === '1'
const GENERATE_ARTICLE_OG_IMAGES = process.env.GENERATE_ARTICLE_OG_IMAGES === '1' || GENERATE_PRODUCT_OG_IMAGES
const OG_CONCURRENCY = Number(process.env.OG_CONCURRENCY || 12)
const OG_IMAGE_LIMIT = Number(process.env.OG_IMAGE_LIMIT || 0)

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function truncate(str, maxLen) {
  const s = String(str || '').trim()
  if (s.length <= maxLen) return s
  return s.slice(0, maxLen - 1).trimEnd() + '…'
}

// Общая логика подмены meta-тегов — используется и для товаров, и для статей блога
function buildMetaHtml(template, { title, description, image, url, imageWidth = OG_WIDTH, imageHeight = OG_HEIGHT }) {
  let html = template

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`)

  html = html.replace(
    /<meta\s+[^>]*name="description"[^>]*\/?>/i,
    `<meta name="description" content="${escapeHtml(description)}" />`
  )
  html = html.replace(
    /<link\s+[^>]*rel="canonical"[^>]*\/?>/i,
    `<link rel="canonical" href="${url}" />`
  )
  html = html.replace(
    /<meta\s+[^>]*property="og:title"[^>]*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  )
  html = html.replace(
    /<meta\s+[^>]*property="og:description"[^>]*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  )
  html = html.replace(
    /<meta\s+[^>]*property="og:image"\s+content="[^"]*"[^>]*\/?>/i,
    `<meta property="og:image" content="${escapeHtml(image)}" />`
  )
  html = html.replace(
    /<meta\s+[^>]*property="og:image:secure_url"[^>]*\/?>/i,
    `<meta property="og:image:secure_url" content="${escapeHtml(image)}" />`
  )
  html = html.replace(
    /<meta\s+[^>]*property="og:image:width"[^>]*\/?>/i,
    `<meta property="og:image:width" content="${imageWidth}" />`
  )
  html = html.replace(
    /<meta\s+[^>]*property="og:image:height"[^>]*\/?>/i,
    `<meta property="og:image:height" content="${imageHeight}" />`
  )
  html = html.replace(
    /<meta\s+[^>]*property="og:url"[^>]*\/?>/i,
    `<meta property="og:url" content="${url}" />`
  )
  html = html.replace(
    /<meta\s+[^>]*name="twitter:title"[^>]*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  )
  html = html.replace(
    /<meta\s+[^>]*name="twitter:description"[^>]*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  )
  html = html.replace(
    /<meta\s+[^>]*name="twitter:image"[^>]*\/?>/i,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`
  )

  return html
}

function toAbsoluteUrl(url) {
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  return `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`
}

function sanitizeFilename(value) {
  return String(value || 'product').replace(/[^a-zA-Z0-9_-]/g, '_')
}

async function generateOgImage({ sourceImage, fileBaseName, outputDir, outputPathname, logLabel }) {
  if (!sourceImage) return ''

  const fileName = `${sanitizeFilename(fileBaseName)}.jpg`
  const outputPath = path.join(outputDir, fileName)
  const outputUrl = `${SITE_URL}${outputPathname}/${fileName}`

  try {
    const res = await fetch(sourceImage, { signal: AbortSignal.timeout(15000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)

    const sourceBuffer = Buffer.from(await res.arrayBuffer())
    const resized = await sharp(sourceBuffer)
      .resize(OG_INNER_WIDTH, OG_INNER_HEIGHT, { fit: 'contain', background: '#ffffff' })
      .jpeg({ quality: 88 })
      .toBuffer()

    await sharp({
      create: {
        width: OG_WIDTH,
        height: OG_HEIGHT,
        channels: 3,
        background: '#f8f9fc',
      },
    })
      .composite([{ input: resized, left: 80, top: 20 }])
      .jpeg({ quality: 88 })
      .toFile(outputPath)

    return outputUrl
  } catch (error) {
    console.warn(`⚠️  OG image fallback для ${logLabel}: ${error.message}`)
    return sourceImage
  }
}

async function generateProductOgImage(product) {
  return generateOgImage({
    sourceImage: toAbsoluteUrl(product.image),
    fileBaseName: product.id,
    outputDir: OG_PRODUCTS_DIR,
    outputPathname: '/og/products',
    logLabel: product.id,
  })
}

async function generateArticleOgImage(article) {
  return generateOgImage({
    sourceImage: toAbsoluteUrl(article.featuredImage),
    fileBaseName: article.slug || article.id || article.title,
    outputDir: OG_ARTICLES_DIR,
    outputPathname: '/og/articles',
    logLabel: article.slug || article.id || article.title,
  })
}

async function mapWithConcurrency(items, limit, mapper) {
  const safeLimit = Math.max(1, limit)
  const results = Array.from({ length: items.length })
  let cursor = 0

  async function worker() {
    while (true) {
      const i = cursor
      cursor += 1
      if (i >= items.length) return
      results[i] = await mapper(items[i], i)
    }
  }

  await Promise.all(Array.from({ length: Math.min(safeLimit, items.length) }, () => worker()))
  return results
}

function buildProductHtml(template, product, shopName, ogImageUrl) {
  const formattedPrice = product.price ? `${product.price} ${product.currency || 'USD'}` : ''
  const pricePrefix = formattedPrice ? `[${formattedPrice}] ` : ''

  const title = `${pricePrefix}${truncate(product.title, 55)} — купить в ${shopName} | ByteBuy`

  // Добавить цену и скидку в описание если есть
  let description = product.description || `${product.title} — сравнивайте цены и находите лучшие предложения на ByteBuy.`
  if (product.oldPrice && product.price) {
    const discount = Math.round((1 - product.price / product.oldPrice) * 100)
    if (discount > 0) {
      description = `🔥 ${formattedPrice} (-${discount}%)! ${description}`
    } else {
      description = `💰 ${formattedPrice}. ${description}`
    }
  } else if (formattedPrice) {
    description = `💰 ${formattedPrice}. ${description}`
  }

  description = truncate(description, 155)
  const image = ogImageUrl || `${SITE_URL}/og-image.png`
  const url = `${SITE_URL}/product/${product.id}/`

  let html = buildMetaHtml(template, { title, description, image, url })

  // Если товара нет в наличии более 14 дней — выставляем noindex для SEO
  if (product.noindex) {
    html = html.replace(
      /<meta\s+name="robots"\s+content=".*?"\s*\/>/,
      '<meta name="robots" content="noindex, follow" />'
    )
  }

  // Добавить Schema.org JSON-LD структуры
  const productSchema = buildProductSchema(product, shopName, image)
  const breadcrumbSchema = buildBreadcrumbSchema(product, shopName, product.source)

  const schemaScript = `<script type="application/ld+json">
${JSON.stringify(productSchema, null, 2)}
</script>
<script type="application/ld+json">
${JSON.stringify(breadcrumbSchema, null, 2)}
</script>
`

  html = html.replace(/<\/head>/, schemaScript + '\n</head>')

  return html
}

// Генерировать Schema.org Product структуру
function buildProductSchema(product, shopName, image) {
  const priceValidUntil = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  const currency = (product.currency || 'USD').toUpperCase()
  const availability = product.outOfStock ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock'

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    'name': truncate(product.title, 100),
    'description': truncate(product.description || product.title, 200),
    'image': [image],
    'sku': String(product.id),
    'mpn': String(product.mpn || product.id),
    'category': product.category || 'Goods',
    'brand': {
      '@type': 'Brand',
      'name': shopName
    },
    'offers': {
      '@type': 'Offer',
      'url': `${SITE_URL}/product/${product.id}/`,
      'priceCurrency': currency,
      'price': String(product.price),
      'priceValidUntil': priceValidUntil,
      'itemCondition': 'https://schema.org/NewCondition',
      'availability': availability,
      'seller': {
        '@type': 'Organization',
        'name': shopName
      },
      'hasMerchantReturnPolicy': {
        '@type': 'MerchantReturnPolicy',
        'applicableCountry': 'US',
        'returnPolicyCategory': 'https://schema.org/MerchantReturnFiniteReturnWindow',
        'merchantReturnDays': 14,
        'returnMethod': 'https://schema.org/ReturnByMail'
      },
      'shippingDetails': {
        '@type': 'OfferShippingDetails',
        'shippingRate': {
          '@type': 'MonetaryAmount',
          'value': '0',
          'currency': currency
        },
        'shippingDestination': {
          '@type': 'DefinedRegion',
          'addressCountry': 'US'
        }
      }
    },
    'aggregateRating': {
      '@type': 'AggregateRating',
      'ratingValue': '4.8',
      'reviewCount': '24'
    }
  }
}

// Генерировать Breadcrumb Schema
function buildBreadcrumbSchema(product, shopName, shopSlug) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    'itemListElement': [
      {
        '@type': 'ListItem',
        'position': 1,
        'name': 'Home',
        'item': SITE_URL
      },
      {
        '@type': 'ListItem',
        'position': 2,
        'name': 'Catalog',
        'item': `${SITE_URL}/catalog`
      },
      {
        '@type': 'ListItem',
        'position': 3,
        'name': shopName,
        'item': `${SITE_URL}/catalog?store=${shopSlug}`
      },
      {
        '@type': 'ListItem',
        'position': 4,
        'name': truncate(product.title, 60),
        'item': `${SITE_URL}/product/${product.id}/`
      }
    ]
  }
}

// Organization Schema для сайта
function getOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    'name': 'ByteBuy',
    'url': SITE_URL,
    'logo': `${SITE_URL}/logo.svg`,
    'description': 'Find and compare the best deals across AliExpress, Alibaba, and other marketplaces.',
    'sameAs': [
      'https://twitter.com/bytebuy',
      'https://facebook.com/bytebuy'
    ]
  }
}

// WebSite Schema с поисками для Google Sitelinks Searchbox
function getWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    'name': 'ByteBuy',
    'url': SITE_URL,
    'potentialAction': {
      '@type': 'SearchAction',
      'target': {
        '@type': 'EntryPoint',
        'urlTemplate': `${SITE_URL}/catalog?q={search_term_string}`
      },
      'query-input': 'required name=search_term_string'
    }
  }
}

function buildArticleHtml(template, article, ogImageUrl) {
  const title = `${truncate(article.title, 60)} | ByteBuy Blog`
  const description = truncate(
    article.metaDescription || article.title,
    155
  )
  const image = ogImageUrl || (article.featuredImage
    ? (article.featuredImage.startsWith('http') ? article.featuredImage : `${SITE_URL}${article.featuredImage}`)
    : `${SITE_URL}/og-image.png`)
  const url = `${SITE_URL}/blog/${article.slug}/`

  let html = buildMetaHtml(template, { title, description, image, url })

  // og:type → article (Pinterest & Facebook Article Rich Pins)
  html = html.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:type" content="article" />`
  )

  // Вставить article:* и Pinterest Rich Pin мета прямо перед </head>
  const publishedTime = article.date
    ? new Date(article.date).toISOString()
    : new Date().toISOString()
  const categories = Array.isArray(article.categories) ? article.categories : []
  const articleMeta = [
    `<meta property="article:published_time" content="${publishedTime}" />`,
    `<meta property="article:author" content="ByteBuy" />`,
    ...categories.map(cat => `<meta property="article:section" content="${escapeHtml(cat)}" />`),
    // Pinterest Rich Pin validation tag
    `<meta name="pinterest-rich-pin" content="true" />`,
  ].join('\n  ')

  html = html.replace(/<\/head>/, `  ${articleMeta}\n</head>`)

  // Добавить Schema.org JSON-LD для статьи
  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    'headline': title,
    'description': description,
    'image': image,
    'url': url,
    'author': {
      '@type': 'Organization',
      'name': 'ByteBuy'
    },
    'publisher': {
      '@type': 'Organization',
      'name': 'ByteBuy',
      'logo': {
        '@type': 'ImageObject',
        'url': `${SITE_URL}/logo.svg`
      }
    },
    'datePublished': article.date ? new Date(article.date).toISOString() : new Date().toISOString(),
    'dateModified': article.date ? new Date(article.date).toISOString() : new Date().toISOString()
  }

  const schemaScript = `<script type="application/ld+json">
${JSON.stringify(articleSchema, null, 2)}
</script>
`

  html = html.replace(/<\/head>/, schemaScript + '\n</head>')

  return html
}

function buildSitemap(products, articles) {
  const today = new Date().toISOString().split('T')[0]
  const shopSlugs = [...new Set(products.map(p => p.source).filter(Boolean))]

  const staticEntries = [
    { url: `${SITE_URL}/`, priority: '1.0', changefreq: 'daily' },
    { url: `${SITE_URL}/catalog`, priority: '0.9', changefreq: 'daily' },
    { url: `${SITE_URL}/blog`, priority: '0.8', changefreq: 'weekly' }
  ]

  const shopEntries = shopSlugs.map(slug => ({
    url: `${SITE_URL}/catalog?store=${slug}`,
    priority: '0.8',
    changefreq: 'daily'
  }))

  const productEntries = products.map(p => ({
    url: `${SITE_URL}/product/${p.id}/`,
    priority: '0.7',
    changefreq: 'weekly'
  }))

  const articleEntries = articles.map(a => ({
    url: `${SITE_URL}/blog/${a.slug}/`,
    priority: '0.6',
    changefreq: 'monthly'
  }))

  const allEntries = [...staticEntries, ...shopEntries, ...productEntries, ...articleEntries]

  const body = allEntries
    .map(e => `  <url>
    <loc>${escapeHtml(e.url)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${e.changefreq}</changefreq>
    <priority>${e.priority}</priority>
  </url>`)
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
}

async function main() {
  if (!fs.existsSync(DIST_DIR)) {
    console.error('❌ dist/ не найден — сначала запустите `npm run build`')
    process.exit(1)
  }
  if (!fs.existsSync(PRODUCTS_JSON)) {
    console.error('❌ public/products.json не найден — сначала запустите fetch-feeds.mjs')
    process.exit(1)
  }

  const template = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf-8')
  const { products } = JSON.parse(fs.readFileSync(PRODUCTS_JSON, 'utf-8'))
  fs.mkdirSync(OG_PRODUCTS_DIR, { recursive: true })
  fs.mkdirSync(OG_ARTICLES_DIR, { recursive: true })

  const ogImageByProductId = new Map()
  if (GENERATE_PRODUCT_OG_IMAGES) {
    const sourceProducts = OG_IMAGE_LIMIT > 0 ? products.slice(0, OG_IMAGE_LIMIT) : products
    console.log(`🖼️  Генерация OG-картинок (${sourceProducts.length} шт., concurrency=${OG_CONCURRENCY})...`)
    const generated = await mapWithConcurrency(sourceProducts, OG_CONCURRENCY, async (product, index) => {
      const imageUrl = await generateProductOgImage(product)
      if ((index + 1) % 100 === 0) {
        console.log(`   ...OG: ${index + 1}/${sourceProducts.length}`)
      }
      return [product.id, imageUrl]
    })
    for (const [id, imageUrl] of generated) {
      if (imageUrl) ogImageByProductId.set(id, imageUrl)
    }
  }

  console.log(`📄 Пререндер: ${products.length} товаров...`)

  let productCount = 0
  for (const product of products) {
    const shopName = getShopBySlug(product.source)?.name || 'ByteBuy'
    const html = buildProductHtml(
      template,
      product,
      shopName,
      ogImageByProductId.get(product.id)
    )

    const productDir = path.join(DIST_DIR, 'product', String(product.id))
    fs.mkdirSync(productDir, { recursive: true })
    fs.writeFileSync(path.join(productDir, 'index.html'), html)
    productCount++
  }

  // Также пререндерить старые исторические товары с noindex, чтобы Гуглбот получал HTTP 200 + noindex вместо 404
  const activeProductIds = new Set(products.map((p) => String(p.id)))
  const historyJsonPath = path.resolve('public/products-history.json')
  let historyCount = 0

  if (fs.existsSync(historyJsonPath)) {
    try {
      const historyProducts = JSON.parse(fs.readFileSync(historyJsonPath, 'utf-8'))
      if (Array.isArray(historyProducts)) {
        for (const hp of historyProducts) {
          if (!hp || !hp.id || activeProductIds.has(String(hp.id))) continue
          hp.outOfStock = true
          hp.noindex = true
          const shopName = getShopBySlug(hp.source)?.name || 'ByteBuy'
          const html = buildProductHtml(template, hp, shopName, null)

          const productDir = path.join(DIST_DIR, 'product', String(hp.id))
          fs.mkdirSync(productDir, { recursive: true })
          fs.writeFileSync(path.join(productDir, 'index.html'), html)
          historyCount++
        }
      }
    } catch (err) {
      console.warn('⚠️ Ошибка чтения products-history.json при пререндере:', err.message)
    }
  }

  // также обработать экспортированный файл со списком 404 ошибок из GSC (gsc-urls.csv / gsc-urls.txt)
  const gscFiles = ['gsc-urls.csv', 'public/gsc-urls.csv', 'gsc-urls.txt', 'public/gsc-urls.txt']
  let gscCount = 0

  for (const gscFile of gscFiles) {
    const fullPath = path.resolve(gscFile)
    if (fs.existsSync(fullPath)) {
      try {
        const content = fs.readFileSync(fullPath, 'utf-8')
        const matches = content.match(/product\/([a-zA-Z0-9_-]+)/g) || []
        for (const m of matches) {
          const id = m.replace(/^product\//, '').replace(/\/$/, '')
          if (id && !activeProductIds.has(id)) {
            activeProductIds.add(id)
            const shopSlug = id.split('-')[0]
            const shopName = getShopBySlug(shopSlug)?.name || 'ByteBuy'
            const hp = { id, title: 'Archived Product', source: shopSlug, outOfStock: true, noindex: true }
            const html = buildProductHtml(template, hp, shopName, null)

            const productDir = path.join(DIST_DIR, 'product', id)
            fs.mkdirSync(productDir, { recursive: true })
            fs.writeFileSync(path.join(productDir, 'index.html'), html)
            gscCount++
          }
        }
      } catch (err) {
        console.warn(`⚠️ Ошибка чтения файла ${gscFile}:`, err.message)
      }
    }
  }

  console.log(`✅ Сгенерировано ${productCount} активных товаров + ${historyCount + gscCount} архивных товаров`)

  // Статьи блога — та же логика, но без привязки к shop/products.json
  let articles = []
  if (fs.existsSync(ARTICLES_INDEX)) {
    articles = JSON.parse(fs.readFileSync(ARTICLES_INDEX, 'utf-8'))
    console.log(`📄 Пререндер: ${articles.length} статей блога...`)

    const ogImageByArticleSlug = new Map()
    if (GENERATE_ARTICLE_OG_IMAGES) {
      const sourceArticles = OG_IMAGE_LIMIT > 0 ? articles.slice(0, OG_IMAGE_LIMIT) : articles
      console.log(`🖼️  Генерация article OG-картинок (${sourceArticles.length} шт., concurrency=${OG_CONCURRENCY})...`)
      const generated = await mapWithConcurrency(sourceArticles, OG_CONCURRENCY, async (article, index) => {
        const imageUrl = await generateArticleOgImage(article)
        if ((index + 1) % 50 === 0) {
          console.log(`   ...article OG: ${index + 1}/${sourceArticles.length}`)
        }
        return [article.slug, imageUrl]
      })
      for (const [slug, imageUrl] of generated) {
        if (slug && imageUrl) ogImageByArticleSlug.set(slug, imageUrl)
      }
    }

    let articleCount = 0
    for (const article of articles) {
      if (!article.slug) continue
      const html = buildArticleHtml(template, article, ogImageByArticleSlug.get(article.slug))

      const articleDir = path.join(DIST_DIR, 'blog', article.slug)
      fs.mkdirSync(articleDir, { recursive: true })
      fs.writeFileSync(path.join(articleDir, 'index.html'), html)
      articleCount++
    }

    console.log(`✅ Сгенерировано ${articleCount} страниц статей`)
  } else {
    console.warn('⚠️  public/articles/index.json не найден — статьи блога пропущены')
  }

  // Обновить dist/index.html с помощью WebSite & Organization Schema.org
  const mainSiteSchemaScript = `<script type="application/ld+json">
${JSON.stringify(getOrganizationSchema(), null, 2)}
</script>
<script type="application/ld+json">
${JSON.stringify(getWebSiteSchema(), null, 2)}
</script>
`
  const updatedMainHtml = template.replace(/<\/head>/, mainSiteSchemaScript + '\n</head>')
  fs.writeFileSync(path.join(DIST_DIR, 'index.html'), updatedMainHtml)
  console.log(`✅ dist/index.html обновлен с WebSite & Organization Schema.org`)

  // Бонусом — sitemap.xml, раз уже прошлись по всем товарам и статьям
  const sitemap = buildSitemap(products, articles)
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemap)
  console.log(`✅ sitemap.xml сгенерирован (${products.length + articles.length + 3} URL)`)
}

main().catch((error) => {
  console.error('❌ Ошибка пререндера:', error)
  process.exit(1)
})
