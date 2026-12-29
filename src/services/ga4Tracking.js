// Helper для безопасного вызова gtag
function safeGtag(...args) {
  if (typeof window === 'undefined' || !window.gtag) return
  try {
    window.gtag(...args)
  } catch (err) {
    // Вызов блокируется AdBlocker — ничего страшного, глушим ошибку
    console.debug('GA4 blocked or failed:', err.message)
  }
}

/**
 * Инициализировать GA4 tracking
 * GA4 ID должен быть в window.gtag (загружается из index.html)
 */
export function initGA4() {
  if (typeof window === 'undefined' || !window.gtag) {
    console.warn('⚠️ Google Analytics не загружен')
    return false
  }
  console.log('✅ Google Analytics 4 initialized')
  return true
}

/**
 * Отследить просмотр товара
 * @param {Object} product - объект товара
 * @param {string} shop - slug магазина (aliexpress, alibaba и т.д.)
 */
export function trackProductView(product, shop) {
  const discount = product.oldPrice && product.price
    ? Math.round((1 - product.price / product.oldPrice) * 100)
    : 0

  safeGtag('event', 'view_item', {
    currency: product.currency || 'USD',
    value: product.price || 0,
    items: [{
      item_id: product.id,
      item_name: product.title,
      item_category: product.category || 'uncategorized',
      affiliation: shop,
      price: product.price || 0,
      quantity: 1,
      discount: discount > 0 ? discount : undefined
    }]
  })

  console.log('📊 GA4: Product viewed', product.id)
}

/**
 * Отследить клик на партнёрскую ссылку (Affiliate Click)
 * @param {Object} product - объект товара
 * @param {string} shop - slug магазина
 */
export function trackAffiliateClick(product, shop) {
  const discount = product.oldPrice && product.price
    ? Math.round((1 - product.price / product.oldPrice) * 100)
    : 0

  safeGtag('event', 'view_item', {
    currency: product.currency || 'USD',
    value: product.price || 0,
    content_type: 'product',
    medium: 'affiliate',
    source: 'bytebuy',
    items: [{
      item_id: product.id,
      item_name: product.title,
      item_category: product.category || 'uncategorized',
      affiliation: shop,
      price: product.price || 0,
      discount: discount > 0 ? discount : undefined
    }]
  })

  // Дополнительный custom event для точного отслеживания affiliate clicks
  safeGtag('event', 'affiliate_click', {
    currency: product.currency || 'USD',
    value: product.price || 0,
    event_category: 'engagement',
    event_label: `${shop}-${product.id}`,
    product_id: product.id,
    product_name: product.title,
    product_price: product.price || 0,
    shop: shop,
    discount_percent: discount || 0
  })

  console.log('🔗 GA4: Affiliate link clicked', product.id, shop)
}

/**
 * Отследить просмотр каталога
 * @param {string} shop - фильтр по магазину (опционально)
 */
export function trackCatalogView(shop = null) {
  safeGtag('event', 'view_item_list', {
    items: [],
    item_list_name: shop ? `Catalog - ${shop}` : 'Catalog'
  })

  console.log('📋 GA4: Catalog viewed')
}

/**
 * Отследить поиск товара
 * @param {string} searchQuery - строка поиска
 * @param {number} results - количество результатов
 */
export function trackSearch(searchQuery, results = 0) {
  safeGtag('event', 'search', {
    search_term: searchQuery,
    results_count: results
  })

  console.log('🔍 GA4: Search performed', searchQuery)
}

/**
 * Отследить фильтрацию по магазину
 * @param {string} shop - название магазина
 */
export function trackShopFilter(shop) {
  safeGtag('event', 'filter', {
    filter_type: 'shop',
    filter_value: shop
  })

  console.log('🏪 GA4: Shop filter applied', shop)
}

/**
 * Отследить смену языка
 * @param {string} locale - локаль (en, ru)
 */
export function trackLanguageChange(locale) {
  safeGtag('event', 'locale_change', {
    locale: locale
  })

  console.log('🌐 GA4: Language changed to', locale)
}

/**
 * Отследить ошибку загрузки фида
 * @param {string} shop - магазин где произошла ошибка
 * @param {string} errorMsg - сообщение об ошибке
 */
export function trackFeedError(shop, errorMsg) {
  safeGtag('event', 'exception', {
    description: `Feed error: ${shop} - ${errorMsg}`
  })

  console.log('❌ GA4: Feed error tracked', shop, errorMsg)
}

/**
 * Установить пользовательский ID для лучшего отслеживания
 * @param {string} userId - ID пользователя (может быть анонимный ID)
 */
export function setUserID(userId) {
  safeGtag('config', {
    'user_id': userId
  })

  console.log('👤 GA4: User ID set', userId)
}

