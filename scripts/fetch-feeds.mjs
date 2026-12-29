// scripts/fetch-feeds.mjs
// Atom-фиды (небольшие, Alibaba) парсим через fast-xml-parser (в память целиком).
// YML-фиды (могут быть очень большими, AliExpress — сотни тысяч offer) парсим
// потоково через sax, чтобы не держать весь XML-дерево в памяти одновременно.

import { XMLParser } from 'fast-xml-parser'
import sax from 'sax'
import { Readable } from 'node:stream'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { SHOPS, buildAffiliateLink } from '../src/config/shops.js'

const atomParser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' })

const FETCH_TIMEOUT_MS = 15 * 60 * 1000 // 15 минут — фид AliExpress может быть 300+ МБ на скорости ~1 МБ/с

function buildFeedUrl({ user, code, feedId }) {
  const params = new URLSearchParams({
    user, code, format: 'xml', currency: '', only_sale: 'true', feed_id: feedId,
  })
  return `https://export.admitad.com/en/webmaster/websites/2965579/products/export_adv_products/?${params}`
}

function toArray(x) {
  return Array.isArray(x) ? x : x != null ? [x] : []
}

// ===== Atom / Google Merchant формат (небольшие фиды, строим дерево целиком) =====
function parseAtomFeed(xmlText, slug) {
  const data = atomParser.parse(xmlText)
  const entries = toArray(data.feed?.entry)
  const products = []

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]
    const id = e['g:id'] ?? `${slug}-${i}`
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
      id: `${slug}-${id}`, title, description,
      price: parseFloat(priceStr) || 0, currency: currency || 'USD',
      image, category, affiliateLink, source: slug,
    })
  }

  return products
}

// Простой быстрый детерминированный хэш (FNV-1a, 32 бита): для одной и той
// же строки на любом запуске скрипта всегда даёт одно и то же число. Это
// то, что заменяет Math.random() в выборке ниже — товар либо всегда входит
// в отобранные "лучшие по хэшу" limit штук (пока существует в фиде), либо
// всегда нет, вместо того чтобы каждый раз выпадать случайно.
function stableHash(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

// Ограниченная по размеру (limit) max-heap, хранящая элементы с НАИМЕНЬШИМ
// хэшем. Та же цель, что у reservoir sampling — потоково отобрать limit
// элементов из потока произвольной длины без хранения всего потока в
// памяти, — но детерминированно: при повторном запуске с тем же фидом
// получаем тот же набор id, а не новую случайную выборку. Корень кучи —
// наибольший хэш среди уже отобранных; новый элемент занимает его место,
// если его хэш меньше, чем у корня.
class TopKByHash {
  constructor(limit) {
    this.limit = limit
    this.heap = [] // [{ hash, item }]
  }

  get size() {
    return this.heap.length
  }

  // true, если элемент (с таким hash) попадает в отбор — стоит строить
  // полный объект товара и передать его в push(). Проверяется ДО построения
  // объекта, чтобы не тратить работу на заведомо отбрасываемые офферы.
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

// ===== YML-формат — ПОТОКОВЫЙ парсер (для больших каталогов) =====
// limit — сколько товаров максимум оставляем в итоге. Раньше здесь было
// reservoir sampling на Math.random(): при каждом запуске скрипта (то есть
// при каждом деплое) выбирались СЛУЧАЙНЫЕ limit офферов из всего фида. Для
// фида на сотни тысяч офферов при limit=5000 у конкретного товара шанс
// попасть в выборку повторно — считанные проценты, то есть почти все уже
// проиндексированные товарные страницы на каждом деплое пропадали из
// dist/ и удалялись с сайта (rsync --delete/robocopy /MIR), даже если
// товар прекрасно в наличии. Теперь вместо случайного отбора — top-K по
// стабильному хэшу id (см. TopKByHash выше): один и тот же товар либо
// всегда входит в отбор, либо всегда нет, пока он существует в фиде.
function parseYmlStream(readableStream, slug, limit = 5000) {
  return new Promise((resolve, reject) => {
    const parser = sax.createStream(true, { trim: true })

    const topK = new TopKByHash(limit)
    let _seenCount = 0 // счётчик ТОЛЬКО среди офферов, прошедших фильтр (есть affiliateLink)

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
        currentOffer = {
          id: node.attributes.id,
          picture: null,
        }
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

        // Единственный надёжный признак настоящего товара — партнёрская
        // ссылка. available у некоторых магазинов (GeekBuying) оказался
        // бесполезным полем, поэтому по нему больше не фильтруем.
        if (currentOffer.affiliateLink) {
          // Сначала решаем по хэшу id, попадёт ли оффер в выборку — и
          // ТОЛЬКО если попадёт, строим полный объект товара. При лимите
          // 100 из 1.4 млн офферов это экономит построение объекта в
          // ~99.99% случаев, когда результат всё равно был бы отброшен.
          const fullId = `${slug}-${currentOffer.id}`
          const hash = stableHash(fullId)

          if (topK.accepts(hash)) {
            // AliExpress отдаёт в <url> ссылку, обёрнутую ЕЩЁ и через
            // собственный шортлинк AliExpress (s.click.aliexpress.com/
            // deep_link.htm?aff_short_key=...&dl_target_url=...). На практике
            // этот aff_short_key оказался одинаковым для всех товаров и,
            // похоже, ведёт на главную вместо конкретного товара — сам
            // AliExpress игнорирует dl_target_url при переходе. Поэтому для
            // AliExpress строим ссылку сами: обёртка Admitad (rzekl.com) +
            // прямая ссылка на товар, без вложенного шортлинка AliExpress.
            const affiliateLink =
              slug.startsWith('aliexpress')
                ? buildAffiliateLink(slug, `https://aliexpress.com/item/${currentOffer.id}.html`)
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
              source: slug,
            })
          }

          _seenCount++
        }

        currentOffer = null

        if (offerCount % 50000 === 0) {
          console.log(`   ...${slug}: просмотрено ${offerCount} офферов, в выборке ${topK.size}/${limit}`)
        }
      }

      currentTag = null
    })

    // Если поток оборвался (например, Admitad не докрыл XML на таком
    // объёме — "Unclosed root tag") — не выбрасываем всё насобранное.
    // Если в reservoir уже есть хоть что-то, используем это как частичный,
    // но валидный результат. Полной ошибкой считаем только случай, когда
    // вообще ничего не успели набрать.
    const handleStreamError = (err) => {
      if (settled) return
      if (topK.size > 0) {
        console.warn(`   ⚠️  ${slug}: поток оборвался (${err.message}), но в выборке уже есть ${topK.size}/${limit} — использую как есть`)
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

// Та же идея top-K по хэшу, что и в parseYmlStream выше, только для
// Atom-фидов, где массив и так целиком в памяти (fast-xml-parser не
// потоковый) — тут можно просто отсортировать по хэшу id и взять первые
// limit. Детерминированно: один и тот же товар либо всегда в выборке,
// либо всегда нет, пока существует в фиде — не как раньше со случайной
// пересборкой выборки на каждом запуске.
function stableSample(array, limit) {
  if (array.length <= limit) return array

  return array
    .map((item) => ({ hash: stableHash(item.id), item }))
    .sort((a, b) => a.hash - b.hash)
    .slice(0, limit)
    .map((x) => x.item)
}

async function fetchShopFeed(shop) {
  const url = buildFeedUrl(shop.feed)
  console.log(`📥 ${shop.slug} (${shop.feed.format}): начинаю загрузку...`)

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)

  try {
    const res = await fetch(url, { signal: controller.signal })
    clearTimeout(timeoutId)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)

    const contentLength = res.headers.get('content-length')
    console.log(`   ${shop.slug}: ответ получен, размер: ${contentLength ? `${(contentLength / 1024 / 1024).toFixed(1)} МБ` : 'неизвестен'}`)

    if (shop.feed.format === 'atom') {
      const xmlText = await res.text()
      const parsed = parseAtomFeed(xmlText, shop.slug)
      const limit = shop.feed.limit || 5000
      return stableSample(parsed, limit)
    }

    if (shop.feed.format === 'yml') {
      const nodeStream = Readable.fromWeb(res.body)
      const limit = shop.feed.limit || 5000
      return await parseYmlStream(nodeStream, shop.slug, limit)
    }

    throw new Error(`Не указан shop.feed.format ('yml' или 'atom') для ${shop.slug}`)
  } catch (error) {
    clearTimeout(timeoutId)
    if (error.name === 'AbortError') {
      throw new Error(`Таймаут ${FETCH_TIMEOUT_MS / 1000}с при загрузке фида ${shop.slug}`, { cause: error })
    }
    throw error
  }
}

async function main() {
  const shopsWithFeed = SHOPS.filter((s) => s.feed)

  if (shopsWithFeed.length === 0) {
    console.warn('⚠️ Ни у одного магазина не заполнен shop.feed — нечего качать')
    return
  }

  const todayIso = new Date().toISOString().split('T')[0]
  const RETENTION_DAYS = 60 // Хранить товары до 60 дней после выпадения из фида
  const NOINDEX_DAYS = 14   // Через 14 дней отсутствия помечать для noindex

  // 1. Прочитать существующий public/products.json для накопления истории
  const outDir = path.resolve('public')
  const productsJsonPath = path.join(outDir, 'products.json')
  const existingProductsMap = new Map()

  if (fs.existsSync(productsJsonPath)) {
    try {
      const oldData = JSON.parse(fs.readFileSync(productsJsonPath, 'utf-8'))
      if (Array.isArray(oldData.products)) {
        for (const p of oldData.products) {
          if (p && p.id) existingProductsMap.set(String(p.id), p)
        }
        console.log(`📂 Загружен существующий кэш: ${existingProductsMap.size} товаров`)
      }
    } catch (err) {
      console.warn('⚠️  Не удалось прочитать старый products.json:', err.message)
    }
  }

  // 2. Скачать свежие товары от всех магазинов
  const fetchedProducts = []
  const errors = {}

  for (const shop of shopsWithFeed) {
    const startedAt = Date.now()
    try {
      let shopProducts
      try {
        shopProducts = await fetchShopFeed(shop)
      } catch (firstError) {
        console.warn(`   ⚠️  ${shop.slug}: первая попытка не удалась (${firstError.message}), пробую ещё раз...`)
        shopProducts = await fetchShopFeed(shop)
      }

      fetchedProducts.push(...shopProducts)
      const seconds = ((Date.now() - startedAt) / 1000).toFixed(1)
      console.log(`✅ ${shop.slug}: ${shopProducts.length} товаров за ${seconds}с\n`)
    } catch (error) {
      errors[shop.slug] = error.message
      console.error(`❌ ${shop.slug}:`, error.message, '\n')
    }
  }

  // 3. Объединить новые и ранее сохранённые проиндексированные товары
  const fetchedProductIds = new Set()
  const finalProducts = []

  for (const p of fetchedProducts) {
    p.lastSeen = todayIso
    p.outOfStock = false
    p.daysOutOfStock = 0
    p.noindex = false
    fetchedProductIds.add(String(p.id))
    finalProducts.push(p)
  }

  let retainedCount = 0
  let expiredCount = 0

  for (const [id, oldProduct] of existingProductsMap.entries()) {
    if (!fetchedProductIds.has(id)) {
      const lastSeenDate = oldProduct.lastSeen
        ? new Date(oldProduct.lastSeen)
        : new Date(Date.now() - 24 * 60 * 60 * 1000)
      const diffMs = Date.now() - lastSeenDate.getTime()
      const daysSinceLastSeen = Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)))

      if (daysSinceLastSeen <= RETENTION_DAYS) {
        oldProduct.outOfStock = true
        oldProduct.daysOutOfStock = daysSinceLastSeen
        oldProduct.noindex = daysSinceLastSeen >= NOINDEX_DAYS
        finalProducts.push(oldProduct)
        retainedCount++
      } else {
        expiredCount++
      }
    }
  }

  // 4. Обновить накопительный файл истории всех когда-либо существовавших товаров
  const historyJsonPath = path.join(outDir, 'products-history.json')
  const historyMap = new Map()

  if (fs.existsSync(historyJsonPath)) {
    try {
      const historyData = JSON.parse(fs.readFileSync(historyJsonPath, 'utf-8'))
      if (Array.isArray(historyData)) {
        for (const item of historyData) {
          if (item && item.id) historyMap.set(String(item.id), item)
        }
      }
    } catch (err) {
      console.warn('History note:', err.message)
    }
  }

  for (const p of finalProducts) {
    historyMap.set(String(p.id), {
      id: p.id,
      title: p.title,
      price: p.price,
      currency: p.currency,
      image: p.image,
      source: p.source,
      category: p.category,
      lastSeen: p.lastSeen || todayIso
    })
  }

  fs.mkdirSync(outDir, { recursive: true })
  fs.writeFileSync(
    path.join(outDir, 'products.json'),
    JSON.stringify({ products: finalProducts, errors, updatedAt: new Date().toISOString() })
  )
  fs.writeFileSync(
    historyJsonPath,
    JSON.stringify(Array.from(historyMap.values()))
  )

  console.log(`📦 Итого сохранено в products.json: ${finalProducts.length} товаров (свежих: ${fetchedProductIds.size}, из архива: ${retainedCount}, истёкших: ${expiredCount})`)
  console.log(`📜 Всего в истории продуктов: ${historyMap.size} шт.`)

  if (finalProducts.length === 0) {
    console.error('❌ Все фиды упали и архив пуст, products.json не обновлён')
    process.exit(1)
  }
}

main()
