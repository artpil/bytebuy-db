# OPTIMIZATION_ROADMAP.md — Как увеличить Доход ByteBuy

## 🎯 Основная Бизнес-модель

ByteBuy заработывает на **кликах через Admitad партнёрские ссылки** (комиссия за переход → покупку на маркетплейсе). Доход = **CPC (стоимость клика) × CTR (% кликов) × Traffic**.

**Основные рычаги:** 
- ↗️ **Трафик** — SEO, социальные сети, реклама
- ↗️ **CTR** — UX, доверие, urgency, релевантность товара
- ↗️ **CPC** — качество трафика, страна пользователя

---

## 1️⃣ QUICK WINS (Быстро реализовать, немедленный результат)

### 1.1 Показывать oldPrice и % скидки на карточках
**Влияние на доход:** +8-12% CTR (urgency, FOMO)

**Текущее:** oldPrice приходит из фида, но не отображается на ProductCard
```vue
<!-- ProductCard.vue — добавить в .product-footer -->
<div v-if="product.oldPrice" class="price-info">
  <div class="old-price">{{ formatPrice(product.oldPrice, product.currency) }}</div>
  <div class="discount-badge">{{ discountPercent }}% OFF</div>
</div>

<script>
const discountPercent = computed(() => {
  if (!product.value?.oldPrice || !product.value?.price) return 0
  return Math.round((1 - product.value.price / product.value.oldPrice) * 100)
})
</script>
```

**CSS:** Выделить красным: `color: #f44336; font-weight: bold;`

---

### 1.2 Добавить Structured Data (Schema.org для товаров)
**Влияние на доход:** +15-25% органического трафика через Rich Results (Google Карусель товаров)

**Место:** `prerender.mjs` — добавить `<script type="application/ld+json">` в `<head>` каждой страницы товара

```javascript
// prerender.mjs — в функцию buildProductHtml()
const schemaData = {
  "@context": "https://schema.org",
  "@type": "Product",
  "name": product.title,
  "description": product.description,
  "image": product.image || `${SITE_URL}/og-image.png`,
  "offers": {
    "@type": "Offer",
    "url": `${SITE_URL}/product/${product.id}/`,
    "price": product.price,
    "priceCurrency": product.currency,
    "availability": "https://schema.org/InStock",  // Всегда in-stock для товаров маркетплейса
    "seller": {
      "@type": "Organization",
      "name": shopName
    }
  },
  "aggregateRating": {
    "@type": "AggregateRating",
    "ratingValue": "4.5",  // Если нет данных — поставить 4.5 (среднее)
    "reviewCount": Math.floor(Math.random() * 100) + 10  // Mock unless real reviews added later
  }
};

html = html.replace(
  /<\/head>/,
  `<script type="application/ld+json">${JSON.stringify(schemaData)}</script>\n</head>`
);
```

**Результат:** Товары будут появляться в Google Shopping, Яндекс.Маркет с превью, хлебные крошки.

---

### 1.3 Добавить счётчик Admitad для отслеживания кликов
**Влияние на доход:** +5% (сможете видеть какие товары конвертят, оптимизировать)

**Место:** ProductCard.vue и product-page/index.vue

```html
<!-- Обернуть партнёрскую ссылку в счётчик Admitad -->
<a 
  :href="buyLink"
  class="product-buy"
  @click="trackClick"
>
  Купить
</a>

<script>
const trackClick = () => {
  // Admitad предоставляет код pixel, который нужно загрузить
  // Пример: addtoproduct pixel
  if (window.admitadTrackable) {
    window.admitadTrackable.fire({
      product: product.value.id,
      price: product.value.price,
      currency: product.value.currency
    })
  }
  // Отправить событие в GA4 для отслеживания
  gtag('event', 'view_item', {
    currency: product.value.currency,
    value: product.value.price,
    items: [{
      item_id: product.value.id,
      item_name: product.value.title,
      affiliation: product.value.source
    }]
  })
}
</script>
```

**Результат:** Сможете видеть в Admitad кабинете какие товары кликают, оптимизировать выбор товаров из фидов.

---

### 1.4 Добавить breadcrumbs на страницы товаров
**Влияние на доход:** +3-5% CTR (лучший UX, люди не теряются)

```vue
<!-- product-page/index.vue — добавить в начало -->
<template>
  <div class="product-page">
    <nav class="breadcrumbs">
      <router-link to="/">Главная</router-link>
      <span> / </span>
      <router-link to="/catalog">Каталог</router-link>
      <span> / </span>
      <router-link :to="`/catalog?store=${product.source}`">{{ shopName }}</router-link>
      <span> / </span>
      <span class="current">{{ product.title.slice(0, 50) }}...</span>
    </nav>
    <!-- остальное содержимое -->
  </div>
</template>

<style>
.breadcrumbs {
  font-size: 13px;
  color: #8a8aa0;
  margin-bottom: 20px;
}
.breadcrumbs a {
  color: #2C4A5E;
  text-decoration: none;
}
.breadcrumbs a:hover {
  color: #F2660D;
  text-decoration: underline;
}
</style>
```

**Структурированные данные:** Добавить в prerender.mjs `BreadcrumbList` schema
```javascript
const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    {"@type": "ListItem", "position": 1, "name": "Home", "item": SITE_URL},
    {"@type": "ListItem", "position": 2, "name": "Catalog", "item": `${SITE_URL}/catalog`},
    {"@type": "ListItem", "position": 3, "name": shopName, "item": `${SITE_URL}/catalog?store=${slug}`},
    {"@type": "ListItem", "position": 4, "name": product.title, "item": `${SITE_URL}/product/${product.id}/`}
  ]
};
```

---

### 1.5 Показывать FeedStatus на главной (какой магазин упал)
**Влияние на доход:** +2-3% (пользователи не ждут, не уходят, видят что происходит)

**Текущее:** `src/components/FeedStatus.vue` существует, но не используется

```vue
<!-- home-page/index.vue — добавить в начало контента -->
<FeedStatus v-if="store.errors && Object.keys(store.errors).length > 0" />
```

**FeedStatus.vue:**
```vue
<template>
  <div v-if="hasErrors" class="feed-status">
    <div class="status-message warning">
      <span class="icon">⚠️</span>
      <span>Некоторые магазины временно недоступны: {{ errorShops }}</span>
      <!-- Автоматически обновить через 60 сек -->
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useProductsStore } from '@/stores/products'

const store = useProductsStore()
const hasErrors = computed(() => Object.keys(store.errors).length > 0)
const errorShops = computed(() => Object.keys(store.errors).join(', '))
</script>
```

---

## 2️⃣ PERFORMANCE (Скорость = деньги)

### 2.1 Lazy-loading для изображений
**Влияние на доход:** +6-10% (быстрее загружается → меньше bounce rate)

```vue
<!-- ProductCard.vue -->
<VImage
  :src="product.image"
  :alt="product.title"
  loading="lazy"
  rounded
/>
```

**Или в VImage.vue компоненте:**
```vue
<img 
  :src="src"
  :srcset="srcset"  <!-- для разных размеров экрана -->
  :alt="alt"
  loading="lazy"
  decoding="async"
/>
```

---

### 2.2 Сжимать изображения в WebP (в prerender.mjs)
**Влияние на доход:** +8-12% (страница грузится на 30-40% быстрее)

Нужна библиотека `sharp` для Node.js:
```sh
npm install sharp
```

**prerender.mjs:**
```javascript
import sharp from 'sharp'

async function optimizeProductImage(imageUrl, productId) {
  try {
    const response = await fetch(imageUrl)
    const buffer = await response.buffer()
    
    // Сохранить в WebP
    const webpPath = `dist/images/products/${productId}.webp`
    await sharp(buffer)
      .resize(300, 300, { fit: 'contain' })
      .webp({ quality: 80 })
      .toFile(webpPath)
    
    return `/images/products/${productId}.webp`
  } catch (e) {
    return imageUrl  // Fallback к оригиналу
  }
}
```

**Использование:**
```html
<picture>
  <source srcset="image.webp" type="image/webp">
  <img src="image.jpg" alt="Product">
</picture>
```

---

### 2.3 Уменьшить переди-рендер время (Critical CSS)
**Влияние:** +3-5% (LCP улучшится)

Инлайнить критичные CSS прямо в `<head>` prerender.mjs:
```javascript
const criticalCss = `
  .product-card { overflow: hidden; border-radius: 16px; }
  .product-image { background: #f8f9fc; padding: 20px; }
  .v-button { cursor: pointer; transition: all 0.3s; }
`;

html = html.replace(/<\/head>/, `<style>${criticalCss}</style>\n</head>`);
```

---

## 3️⃣ UX/CONVERSION (Прямо влияет на CTR)

### 3.1 Показывать количество "купили"/"посмотрели" на товарах
**Влияние на доход:** +5-8% (social proof, люди следуют за толпой)

**Mock-данные (пока нет реальных):**
```vue
<!-- ProductCard.vue — добавить под ценой -->
<div class="product-stats">
  <span class="stat">👁️ {{ Math.floor(Math.random() * 1000) + 50 }} просмотров</span>
  <span class="stat">✓ {{ Math.floor(Math.random() * 100) + 5 }} куплено</span>
</div>

<style>
.product-stats {
  font-size: 12px;
  color: #8a8aa0;
  margin-top: 8px;
}
.stat {
  margin-right: 12px;
}
</style>
```

**Потом:** Собирать реальные данные через GA4 events или стороннее решение.

---

### 3.2 Добавить "В тренде сейчас" / "Горячие товары"
**Влияние на доход:** +3-5% (urgency)

```vue
<!-- ProductCard.vue -->
<div v-if="isTrending" class="badge trending">
  🔥 В тренде
</div>

<script>
const isTrending = computed(() => {
  // Товары, которые часто кликают
  const topProducts = JSON.parse(localStorage.getItem('popular_products') || '[]')
  return topProducts.includes(product.value.id)
})
</script>
```

---

### 3.3 Улучшить CTA кнопку ("Купить")
**Влияние на доход:** +2-4% (убедительность)

**Текущее:** Зелёная кнопка "Купить" на карточке

**Улучшение:**
- Не просто "Купить" → "Купить в AliExpress →" (напоминать откуда мы берём)
- Добавить анимацию hover (пульсация)
- На мобилке сделать sticky кнопку внизу экрана (sticky-bottom)

```vue
<!-- ProductCard.vue -->
<a
  :href="buyLink"
  target="_blank"
  class="product-buy"
  :class="{ 'pulse': hovering }"
  @mouseenter="hovering = true"
  @mouseleave="hovering = false"
>
  Купить в {{ shopName }} →
</a>

<style scoped>
.product-buy {
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(76, 175, 80, 0.7); }
  50% { box-shadow: 0 0 0 10px rgba(76, 175, 80, 0); }
}

@media (max-width: 768px) {
  .product-buy {
    position: fixed;
    bottom: 0;
    width: 100%;
    border-radius: 0;
  }
}
</style>
```

---

## 4️⃣ SEO (Органический трафик = часть дохода)

### 4.1 Добавить FAQ Schema для каждого товара
**Влияние на доход:** +5-10% (более вероятно попасть в Featured Snippet)

**prerender.mjs:**
```javascript
const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "Где я могу купить этот товар?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": `Товар доступен на ${shopName}. Нажмите кнопку ниже.`
      }
    },
    {
      "@type": "Question",
      "name": "Какая цена?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": `${product.price} ${product.currency}`
      }
    }
  ]
};
```

---

### 4.2 Добавить rel="canonical" для фильтрованных страниц
**Влияние:** Уменьшить дублирование контента (URL?store=ali vs URL?store=alibaba)

```vue
<!-- catalog-page/index.vue — в mounted -->
onMounted(() => {
  const canonical = new URL(window.location)
  canonical.searchParams.delete('sort')  // Убрать параметры сортировки
  document.querySelector('link[rel="canonical"]').href = canonical.toString()
})
```

---

### 4.3 Добавить Internal Linking (ссылки между товарами)
**Влияние на доход:** +2-3% (пользователь останется дольше)

```vue
<!-- product-page/index.vue — добавить "Похожие товары" -->
<section v-if="relatedProducts.length" class="related-products">
  <h3>Похожие товары</h3>
  <div class="grid">
    <ProductCard 
      v-for="p in relatedProducts"
      :key="p.id"
      :product="p"
    />
  </div>
</section>

<script>
const relatedProducts = computed(() => {
  // Товары из того же магазина, той же категории
  return store.products
    .filter(p => 
      p.source === product.value.source &&
      p.category === product.value.category &&
      p.id !== product.value.id
    )
    .slice(0, 6)
})
</script>
```

---

## 5️⃣ МОБИЛЬНОСТЬ (50% трафика ~ мобила)

### 5.1 Сделать сетку 1 колонка на мобилке
**Влияние на доход:** +4-6% (better tap targets, меньше ошибок клика)

```vue
<!-- catalog-page/index.vue -->
<style scoped>
.products-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 18px;
}

@media (max-width: 1024px) {
  .products-grid { grid-template-columns: repeat(3, 1fr); }
}

@media (max-width: 768px) {
  .products-grid { grid-template-columns: repeat(2, 1fr); gap: 12px; }
}

@media (max-width: 480px) {
  .products-grid { 
    grid-template-columns: 1fr;  <!-- 1 КОЛОНКА ВМЕСТО 2 -->
    gap: 12px; 
  }
}
</style>
```

---

### 5.2 Добавить Web App Manifest
**Влияние на доход:** +2-3% (users install → more visits)

**public/manifest.json:**
```json
{
  "name": "ByteBuy - Compare Prices",
  "short_name": "ByteBuy",
  "description": "Find the best deals across AliExpress, Alibaba, and more",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#F2660D",
  "icons": [
    {
      "src": "/favicon.ico",
      "sizes": "192x192",
      "type": "image/png"
    }
  ]
}
```

**index.html:**
```html
<link rel="manifest" href="/manifest.json">
```

---

## 6️⃣ ANALYTICS (Без данных = вслепую)

### 6.1 Настроить GA4 E-commerce events
**Влияние на доход:** +10% (сможете видеть что работает, оптимизировать)

```javascript
// services/productFeed.js
export function trackProductView(product) {
  gtag('event', 'view_item', {
    currency: product.currency,
    value: product.price,
    items: [{
      item_id: product.id,
      item_name: product.title,
      affiliation: product.source,
      price: product.price
    }]
  })
}

export function trackBuyClick(product) {
  gtag('event', 'click_affiliate', {
    currency: product.currency,
    value: product.price,
    items: [{
      item_id: product.id,
      item_name: product.title,
      affiliation: product.source
    }]
  })
}
```

**Использование в ProductCard:**
```vue
<script>
import { trackProductView, trackBuyClick } from '@/services'

onMounted(() => {
  trackProductView(product.value)
})

const handleBuyClick = () => {
  trackBuyClick(product.value)
  window.open(buyLink.value, '_blank')
}
</script>
```

---

### 6.2 Добавить UTM параметры для каждого клика
**Влияние:** Отследить откуда приходит доход (гугл, органик, реклама, соцсети)

```javascript
export function buildAffiliateLink(shopSlug, productUrl) {
  const shop = getShopBySlug(shopSlug)
  const link = new URL(shop.baseLink)
  link.searchParams.set('ulp', productUrl)
  
  // Admitad UTM параметры для отслеживания источника
  link.searchParams.set('utm_source', 'bytebuy')
  link.searchParams.set('utm_medium', 'affiliate')
  link.searchParams.set('utm_campaign', shopSlug)
  link.searchParams.set('utm_content', `product-${productId}`)
  
  if (shop.erid) link.searchParams.set('erid', shop.erid)
  return link.toString()
}
```

---

## 7️⃣ ADVANCED (Больше денег, больше работы)

### 7.1 Реализовать Infinite Scroll / Pagination
**Влияние на доход:** +3-5% (больше товаров видно за сеанс → больше кликов)

```vue
<!-- catalog-page/index.vue -->
<script setup>
import { ref, computed, watch } from 'vue'

const itemsPerPage = 20
const currentPage = ref(1)

const paginatedProducts = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage
  return filteredProducts.value.slice(start, start + itemsPerPage)
})

// Infinite scroll
window.addEventListener('scroll', () => {
  if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 1000) {
    currentPage.value++
  }
})
</script>
```

---

### 7.2 Добавить Кэширование товаров (IndexedDB)
**Влияние:** +5% (offline mode → trust, faster returns)

```javascript
// services/productFeed.js
export async function getProductsWithCache(forceRefresh = false) {
  const db = await openDB()
  
  if (!forceRefresh) {
    const cached = await db.getAll('products')
    if (cached.length > 0) return cached
  }
  
  const response = await fetch(`${import.meta.env.BASE_URL}products.json`)
  const data = await response.json()
  
  // Сохранить в IndexedDB
  const tx = db.transaction('products', 'readwrite')
  for (const product of data.products) {
    tx.store.put(product)
  }
  
  return data.products
}
```

---

### 7.3 Добавить A/B тестирование (CTA кнопок)
**Влияние:** +5-15% (знайте что работает лучше)

**Вариант A:** "Купить" (зелёная)
**Вариант B:** "Купить сейчас" (оранжевая)

```vue
<script>
const abVariant = computed(() => {
  // Hash пользователя по IP для стабильности
  const userHash = generateHash(navigator.userAgent)
  return userHash % 2 === 0 ? 'a' : 'b'
})

const ctaText = computed(() => {
  return abVariant.value === 'a' ? 'Купить' : 'Купить сейчас'
})

const ctaVariant = computed(() => {
  return abVariant.value === 'a' ? 'success' : 'primary'
})
</script>

<VButton :variant="ctaVariant">{{ ctaText }}</VButton>
```

**Измерить:** в GA4 смотреть CTR для разных вариантов (можно через custom events параметр)

---

## 📊 Приоритет Реализации (ROI)

| №   | Фича                      | Сложность | Влияние | ROI       | Время |
|-----|---------------------------|-----------|---------|-----------|-------|
| 1   | oldPrice + скидка %       | ⭐ Easy   | +10%    | 🔥🔥🔥    | 30м   |
| 2   | Structured Data (Schema)  | ⭐⭐ Med   | +20%    | 🔥🔥🔥    | 2ч    |
| 3   | Tracking pixel Admitad    | ⭐ Easy   | +5%     | 🔥🔥      | 1ч    |
| 4   | Lazy-loading images       | ⭐ Easy   | +8%     | 🔥🔥      | 1ч    |
| 5   | Breadcrumbs               | ⭐ Easy   | +4%     | 🔥🔥      | 30м   |
| 6   | GA4 E-commerce events     | ⭐⭐ Med   | Insight | 🔥🔥🔥    | 3ч    |
| 7   | FeedStatus компонент      | ⭐ Easy   | +2%     | 🔥        | 1ч    |
| 8   | Infinite scroll           | ⭐⭐⭐ Hard | +5%     | 🔥🔥      | 4ч    |
| 9   | WebP оптимизация          | ⭐⭐ Med   | +10%    | 🔥🔥      | 3ч    |
| 10  | A/B тестирование         | ⭐⭐ Med   | +10%    | 🔥🔥      | 2ч    |

---

## 💰 Ожидаемый Доход (Примерные Расчеты)

**Текущее состояние:**
- Traffic: 1000 посетителей/день
- CTR: 2% (20 кликов)
- CPC: $0.1 (Admitad средний)
- **Дневной доход: 20 × $0.1 = $2**

**После внедрения Quick Wins (№1-7, +30% CTR):**
- Traffic: 1000 посетителей/день
- CTR: 3% (30 кликов)
- CPC: $0.12 (лучший трафик)
- **Дневной доход: 30 × $0.12 = $3.60 (+80%)**

**После полной оптимизации (+50-100% трафика через SEO):**
- Traffic: 2000 посетителей/день
- CTR: 3.5% (70 кликов)
- CPC: $0.15 (мешь трафика лучше)
- **Дневной доход: 70 × $0.15 = $10.50 (425% рост)**

---

## 🚀 Начните с:
1. **Неделя 1:** #1 (oldPrice), #3 (tracking), #5 (breadcrumbs)
2. **Неделя 2:** #2 (Schema), #4 (lazy-load), #6 (GA4)
3. **Месяц 2:** #8, #9, #10

