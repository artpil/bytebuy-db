// src/services/admitadTracking.js
// Lightweight Admitad tracking pixel helper.
//
// Configure via Vite env variables:
// - VITE_ADMITAD_PIXEL_URL (required): full beacon URL provided by Admitad
// - VITE_ADMITAD_PIXEL_ID (optional): identifier appended as pixel_id
// - VITE_ADMITAD_PIXEL_ENABLED (optional): set to '1' to enable explicitly

const CONFIG = {
  enabled:
    import.meta.env.VITE_ADMITAD_PIXEL_ENABLED === '1' ||
    Boolean(import.meta.env.VITE_ADMITAD_PIXEL_URL),
  pixelUrl: (import.meta.env.VITE_ADMITAD_PIXEL_URL || '').trim(),
  pixelId: (import.meta.env.VITE_ADMITAD_PIXEL_ID || '').trim(),
}

let initialized = false

function toText(value) {
  if (value === null || value === undefined) return ''
  return String(value)
}

function buildPixelUrl(eventName, payload = {}) {
  if (!CONFIG.pixelUrl) return ''

  const url = new URL(
    CONFIG.pixelUrl,
    typeof window !== 'undefined' ? window.location.origin : 'https://bytebuy.store'
  )
  url.searchParams.set('event', eventName)
  url.searchParams.set('ts', String(Date.now()))

  if (CONFIG.pixelId) {
    url.searchParams.set('pixel_id', CONFIG.pixelId)
  }

  for (const [key, value] of Object.entries(payload)) {
    const normalized = toText(value)
    if (normalized !== '') {
      url.searchParams.set(key, normalized)
    }
  }

  return url.toString()
}

function sendPixel(eventName, payload = {}) {
  if (!CONFIG.enabled || typeof window === 'undefined' || !CONFIG.pixelUrl) {
    return false
  }

  const src = buildPixelUrl(eventName, payload)
  if (!src) return false

  const img = new Image()
  img.decoding = 'async'
  img.loading = 'eager'
  img.referrerPolicy = 'no-referrer-when-downgrade'
  img.src = src

  return true
}

export function initAdmitadTracking() {
  if (initialized) return CONFIG.enabled
  initialized = true

  if (!CONFIG.enabled) {
    return false
  }

  return true
}

export function trackAdmitadClick(product, shopSlug, extra = {}) {
  if (!product) return false

  return sendPixel('affiliate_click', {
    product_id: product.id,
    product_name: product.title || product.product_title || '',
    shop: shopSlug || product.source || '',
    price: product.price || '',
    currency: product.currency || '',
    old_price: product.oldPrice || '',
    url: extra.url || product.affiliateLink || '',
    page: typeof window !== 'undefined' ? window.location.pathname : '',
    ...extra,
  })
}

export function trackAdmitadView(product, shopSlug) {
  if (!product) return false

  return sendPixel('product_view', {
    product_id: product.id,
    product_name: product.title || product.product_title || '',
    shop: shopSlug || product.source || '',
    price: product.price || '',
    currency: product.currency || '',
    page: typeof window !== 'undefined' ? window.location.pathname : '',
  })
}

export function trackAdmitadPageView(product, shopSlug) {
  if (!product) return false

  return sendPixel('page_view', {
    product_id: product.id,
    product_name: product.title || product.product_title || '',
    shop: shopSlug || product.source || '',
    page: typeof window !== 'undefined' ? window.location.pathname : '',
    referrer: typeof document !== 'undefined' ? document.referrer : '',
  })
}
