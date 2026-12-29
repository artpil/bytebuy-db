<template>
  <div class="product-page">
    <!-- JSON-LD Разметка (Schema.org) -->
    <VueJsonLd v-if="jsonLd" :script-id="'product-schema'" :script="jsonLd" />

    <VContainer>
      <!-- Состояние загрузки -->
      <div v-if="store.loading" class="loading-state">
        <VTypography tag="p" variant="body1" color="secondary" align="center">
          {{ t('product.loading') }}
        </VTypography>
      </div>

      <!-- Контент товара -->
      <div v-else-if="product" class="product-content-wrapper">
        <div class="product-content">
          <div class="product-image">
            <VImage
              :src="product.image"
              :alt="product.title"
              rounded
              :lazy="false"
            />
          </div>

          <div class="product-info">
            <div v-if="product.outOfStock" class="out-of-stock-banner">
              <span class="stock-badge">⚠️ {{ t('product.outOfStockBadge') }}</span>
              <h3 class="stock-title">{{ t('product.outOfStockTitle') }}</h3>
              <p class="stock-desc">{{ t('product.outOfStockDesc') }}</p>
            </div>

            <VTypography
              tag="h1"
              variant="h2"
              color="primary"
            >
              {{ product.title }}
            </VTypography>

            <span class="product-store">{{ shopName }}</span>

            <div class="price-section">
              <VTypography tag="p" variant="h3" color="success" class="product-price">
                <span>{{ formatPrice(product.price, product.currency) }}</span>
              </VTypography>

              <div v-if="product.oldPrice && discountPercent > 0" class="discount-info">
                <span class="old-price">{{ formatPrice(product.oldPrice, product.currency) }}</span>
                <span class="discount-badge">-{{ discountPercent }}% {{ t('product.discount') }}</span>
              </div>
            </div>

            <VTypography
              v-if="product.description"
              tag="p"
              variant="body1"
              color="secondary"
              class="product-description"
            >
              {{ product.description }}
            </VTypography>

            <div class="product-actions">
              <div class="partner-buttons">
                <VButton
                  :variant="product.outOfStock ? 'secondary' : 'primary'"
                  size="large"
                  tag="a"
                  :href="buyLink"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="partner-btn"
                  @click="handleBuyClick"
                >
                  {{ t('product.buyAt', { store: shopName }) }}
                </VButton>

                <ShareButton
                  :url="shareUrl"
                  :title="shareTitle"
                  :description="shareDescription"
                  :image="shareImage"
                  label="Поделиться"
                  class="share-btn-wrapper"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- Блок похожих товаров -->
        <div v-if="similarProducts.length > 0" class="similar-products-section">
          <VTypography tag="h2" variant="h2" color="primary" class="similar-title">
            {{ t('product.similarProducts') }}
          </VTypography>
          <div class="similar-grid">
            <ProductCard
              v-for="simProduct in similarProducts"
              :key="simProduct.id"
              :product="simProduct"
            />
          </div>
        </div>
      </div>

      <!-- Товар не найден -->
      <div v-else class="error-state">
        <VTypography tag="p" variant="body1" color="danger" align="center">
          {{ t('product.notFound') }}
        </VTypography>
      </div>
    </VContainer>
  </div>
</template>

<script setup>
defineOptions({ name: 'ProductPage' })
import { computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useProductsStore } from '@/stores/products'
import { getShopBySlug, buildAffiliateLink } from '@/config/shops'
import { trackProductView, trackAffiliateClick } from '@/services/ga4Tracking'
import { trackAdmitadClick, trackAdmitadPageView } from '@/services/admitadTracking'
import VContainer from '@/components/atoms/v-container/VContainer.vue'
import VTypography from '@/components/atoms/v-typography/VTypography.vue'
import VButton from '@/components/atoms/v-button/VButton.vue'
import VImage from '@/components/atoms/v-image/VImage.vue'
import ShareButton from '@/components/atoms/share-button/ShareButton.vue'
import ProductCard from '@/components/molecules/product-card/ProductCard.vue'

const { t } = useI18n()
const route = useRoute()
const store = useProductsStore()

// Константа домена (критично для SSR pre-rendering)
const SITE_DOMAIN = 'https://bytebuy.store'

// ===== ОСНОВНЫЕ ДАННЫЕ =====
const product = computed(() => {
  const id = String(route.params.id)
  return store.getProductById(id)
})

// ===== ПОХОЖИЕ ТОВАРЫ =====
const similarProducts = computed(() => {
  if (!product.value) return []
  const currentCategory = product.value.category
  const currentSource = product.value.source
  const currentId = String(product.value.id)

  return store.products
    .filter((p) => String(p.id) !== currentId && !p.outOfStock && (p.category === currentCategory || p.source === currentSource))
    .slice(0, 8)
})

const shopName = computed(() => {
  if (!product.value) return 'ByteBuy'
  return getShopBySlug(product.value.source)?.name || 'ByteBuy'
})

const buyLink = computed(() => {
  if (!product.value) return '#'
  if (product.value.affiliateLink) return product.value.affiliateLink
  return buildAffiliateLink(product.value.source, product.value.productUrl)
})
// Вычислить процент скидки
const discountPercent = computed(() => {
  if (!product.value?.oldPrice || !product.value?.price) return 0
  const discount = Math.round((1 - product.value.price / product.value.oldPrice) * 100)
  return Math.max(0, Math.min(100, discount))
})

// Обработать клик на кнопку "Купить"
const handleBuyClick = () => {
  if (product.value) {
    trackAffiliateClick(product.value, product.value.source)
    trackAdmitadClick(product.value, product.value.source, { url: buyLink.value })
  }
}

// ===== ФОРМАТИРОВАНИЕ =====
const formatPrice = (price, currency = 'USD') => {
  if (!price) return ''

  const code = (currency || 'USD').toUpperCase()
  const locale = code === 'RUB' ? 'ru-RU' : 'en-US'

  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 0,
    }).format(price)
  } catch {
    return `${price} ${code}`
  }
}

// ===== ДАННЫЕ ДЛЯ ШАРИНГА =====
const shareUrl = computed(() => `${SITE_DOMAIN}${route.fullPath}`)

const formattedPriceStr = computed(() => {
  if (!product.value?.price) return ''
  return formatPrice(product.value.price, product.value.currency)
})

const shareTitle = computed(() => {
  if (!product.value?.title) return 'Товар на ByteBuy'
  if (formattedPriceStr.value) {
    return `[${formattedPriceStr.value}] ${product.value.title}`
  }
  return product.value.title
})

const shareDescription = computed(() => {
  let desc = product.value?.description || ''
  if (formattedPriceStr.value) {
    if (discountPercent.value > 0) {
      desc = `🔥 Цена: ${formattedPriceStr.value} (Скидка -${discountPercent.value}%)! ${desc}`
    } else {
      desc = `💰 Цена: ${formattedPriceStr.value}. ${desc}`
    }
  }
  return desc
})
const shareImage = computed(() => product.value?.image || '')

// =====  SCHEMA.ORG JSON-LD (GRAPH STRUCTURE) =====
const jsonLd = computed(() => {
  if (!product.value) return null

  const currentUrl = `${SITE_DOMAIN}${route.fullPath}`
  const rawImage = product.value.image || ''
  const imageUrl = rawImage.startsWith('http') ? rawImage : `${SITE_DOMAIN}${rawImage}`

  const productId = `${currentUrl}#product`
  const webpageId = `${currentUrl}#webpage`

  const currency = (product.value.currency || 'USD').toUpperCase()

  // 1. Offer Schema
  const offer = {
    '@type': 'Offer',
    'price': product.value.price,
    'priceCurrency': currency,
    'priceValidUntil': new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    'availability': product.value.outOfStock ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
    'url': buyLink.value !== '#' ? buyLink.value : currentUrl,
    'seller': {
      '@type': 'Organization',
      'name': shopName.value
    },
    'itemCondition': 'https://schema.org/NewCondition',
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
  }

  // 2. Base Product Entity
  const productEntity = {
    '@type': 'Product',
    '@id': productId,
    'name': product.value.title,
    'description': product.value.description || product.value.title,
    'image': imageUrl ? [imageUrl] : [],
    'sku': String(product.value.id || ''),
    'mpn': String(product.value.mpn || product.value.id || ''),
    'brand': {
      '@type': 'Brand',
      'name': shopName.value
    },
    'category': product.value.category || 'Товары',
    'offers': offer
  }

  // Rating (если есть)
  if (product.value.rating) {
    productEntity.aggregateRating = {
      '@type': 'AggregateRating',
      'ratingValue': product.value.rating,
      'reviewCount': product.value.reviewCount || 1,
      'bestRating': '5',
      'worstRating': '1'
    }
  }

  // Reviews (если есть)
  if (product.value.reviews && Array.isArray(product.value.reviews) && product.value.reviews.length) {
    productEntity.review = product.value.reviews.map((review) => ({
      '@type': 'Review',
      'reviewRating': {
        '@type': 'Rating',
        'ratingValue': review.rating || 5,
        'bestRating': '5',
        'worstRating': '1'
      },
      'author': {
        '@type': 'Person',
        'name': review.author || 'Покупатель'
      },
      'datePublished': review.date || new Date().toISOString().split('T')[0],
      'reviewBody': review.text || ''
    }))
  }

  // 3. Complete Graph Structure
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': webpageId,
        'url': currentUrl,
        'name': `${product.value.title} | ByteBuy`,
        'description': product.value.description || product.value.title,
        'isPartOf': {
          '@type': 'WebSite',
          '@id': `${SITE_DOMAIN}/#website`,
          'name': 'ByteBuy',
          'url': SITE_DOMAIN
        },
        'breadcrumb': {
          '@type': 'BreadcrumbList',
          'itemListElement': [
            {
              '@type': 'ListItem',
              'position': 1,
              'name': 'Главная',
              'item': `${SITE_DOMAIN}/`
            },
            {
              '@type': 'ListItem',
              'position': 2,
              'name': product.value.category || 'Каталог',
              'item': `${SITE_DOMAIN}/catalog`
            },
            {
              '@type': 'ListItem',
              'position': 3,
              'name': product.value.title,
              'item': currentUrl
            }
          ]
        },
        'mainEntity': {
          '@id': productId
        },
        'inLanguage': 'ru-RU'
      },
      productEntity
    ]
  }
})

// ===== РЕГУЛИРОВКА МЕТА-ТЕГОВ ТОВАРA (SEO) =====
const updatePageMeta = () => {
  if (typeof document === 'undefined') return
  let meta = document.querySelector('meta[name="robots"]')
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute('name', 'robots')
    document.head.appendChild(meta)
  }

  if (!product.value || product.value.noindex) {
    meta.setAttribute('content', 'noindex, follow')
  } else {
    meta.setAttribute('content', 'index, follow')
  }

  if (product.value) {
    const title = `${product.value.title} — купить в ${shopName.value} | ByteBuy`
    const desc = product.value.description || product.value.title

    document.title = title

    let descMeta = document.querySelector('meta[name="description"]')
    if (descMeta) descMeta.setAttribute('content', desc)

    let ogTitle = document.querySelector('meta[property="og:title"]')
    if (ogTitle) ogTitle.setAttribute('content', title)

    let ogDesc = document.querySelector('meta[property="og:description"]')
    if (ogDesc) ogDesc.setAttribute('content', desc)
  }
}

watch(product, updatePageMeta, { immediate: true })

// ===== ЗАГРУЗКА ДАННЫХ =====
onMounted(() => {
  if (!store.products.length) {
    store.fetchProducts()
  }

  updatePageMeta()

  // Отследить просмотр товара на странице
  setTimeout(() => {
    if (product.value) {
      trackAdmitadPageView(product.value, product.value.source)
      trackProductView(product.value, product.value.source)
    }
  }, 100)
})
</script>

<style scoped>
.product-page {
  padding: 40px 0;
  flex-grow: 1;
}

.product-content {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 40px;
}

.product-image {
  background: #f8f9fc;
  border-radius: 16px;
  padding: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.product-image :deep(.v-image) {
  max-width: 400px;
  max-height: 400px;
}

.product-image :deep(.v-image img) {
  object-fit: contain;
}

.product-store {
  display: inline-block;
  background: #EAF7F2;
  color: #17A9B0;
  padding: 4px 12px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
  margin: 8px 0 16px;
  text-transform: capitalize;
}

.price-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 16px 0;
}

.product-price {
  margin: 0;
}

.discount-info {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.old-price {
  color: #8a8aa0;
  text-decoration: line-through;
  font-weight: 500;
}

.discount-badge {
  background: #f44336;
  color: white;
  font-size: 13px;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 6px;
  white-space: nowrap;
}

.product-description {
  line-height: 1.8;
  margin-bottom: 24px;
}

.product-actions {
  margin-top: 24px;
}

.partner-buttons {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.partner-btn {
  width: 100%;
  justify-content: center;
}

.share-btn-wrapper {
  align-self: center;
  margin-top: 4px;
}

.loading-state,
.error-state {
  padding: 60px 0;
}

/* Баннер распроданного товара */
.out-of-stock-banner {
  background: #FFF8E1;
  border: 1px solid #FFE082;
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 20px;
}

.stock-badge {
  display: inline-block;
  background: #FFA000;
  color: white;
  font-size: 12px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
  margin-bottom: 8px;
}

.stock-title {
  margin: 4px 0;
  font-size: 16px;
  font-weight: 700;
  color: #5D4037;
}

.stock-desc {
  margin: 0;
  font-size: 14px;
  color: #795548;
}

/* Блок похожих товаров */
.similar-products-section {
  margin-top: 60px;
  padding-top: 40px;
  border-top: 1px solid #e8e8ee;
}

.similar-title {
  margin-bottom: 24px;
}

.similar-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 18px;
}

@media (max-width: 1024px) {
  .similar-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 768px) {
  .product-content {
    grid-template-columns: 1fr;
  }

  .product-image {
    padding: 20px;
  }

  .product-image :deep(.v-image) {
    max-width: 250px;
    max-height: 250px;
  }

  .similar-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
  }
}
</style>
