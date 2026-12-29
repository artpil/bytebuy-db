// services/productFeed.js
// Fetch products from backend Express API with fallback to static products.json

export async function getProductsWithCache(forceRefresh = false, params = { limit: 10000 }) {
  const apiBase = import.meta.env.VITE_API_URL || '/api'
  const bust = forceRefresh ? `&_t=${Date.now()}` : ''

  const options = { limit: 10000, ...params }

  const queryParams = new URLSearchParams()
  if (options.shop) queryParams.set('shop', options.shop)
  if (options.category) queryParams.set('category', options.category)
  if (options.search) queryParams.set('search', options.search)
  if (options.limit) queryParams.set('limit', options.limit)
  if (options.offset) queryParams.set('offset', options.offset)

  const apiUrl = `${apiBase}/products?${queryParams.toString()}${bust}`

  try {
    const response = await fetch(apiUrl)
    if (response.ok) {
      const data = await response.json()
      return {
        products: data.products || [],
        pagination: data.pagination || null,
        errors: {},
      }
    }
  } catch (err) {
    console.warn('Backend API unavailable, falling back to static products.json:', err.message)
  }

  // Fallback to static products.json if backend API call fails or during static prerender
  const fallbackUrl = `${import.meta.env.BASE_URL}products.json${forceRefresh ? `?t=${Date.now()}` : ''}`
  try {
    const response = await fetch(fallbackUrl)
    if (!response.ok) {
      throw new Error(`Fallback HTTP error: ${response.status}`)
    }
    const data = await response.json()
    return { products: data.products || [], errors: data.errors || {} }
  } catch (fallbackErr) {
    console.error('Failed to load products from fallback static JSON:', fallbackErr)
    return { products: [], errors: { api: fallbackErr.message } }
  }
}

export async function getProductByIdFromApi(id) {
  const apiBase = import.meta.env.VITE_API_URL || '/api'
  try {
    const response = await fetch(`${apiBase}/products/${encodeURIComponent(id)}`)
    if (response.ok) {
      const data = await response.json()
      return data.product || null
    }
  } catch (err) {
    console.warn(`Failed to fetch product ${id} from API:`, err.message)
  }
  return null
}

export function clearCache() {
  // No-op for API-driven client
}
