<!-- src/pages/catalog-page/index.vue -->
<template>
  <div class="catalog-page">
    <VContainer>
      <!-- Заголовок и сортировка -->
      <div class="catalog-header">
        <div class="title-wrap">
          <VTypography tag="h1" variant="h1" color="primary" class="page-title">
            {{ pageTitle }}
          </VTypography>
          <VTypography v-if="searchQuery" tag="p" variant="body1" color="secondary">
            {{ t('catalog.searchResult', { query: searchQuery }) }}
          </VTypography>
        </div>

        <!-- Сортировка и кол-во -->
        <div class="sorting-controls">
          <span class="products-count">{{ t('catalog.itemsCount', { count: filteredProducts.length }) }}</span>
          <div class="sort-select-wrapper">
            <label for="sort-select" class="sort-label">{{ t('catalog.sorting') }}</label>
            <select id="sort-select" v-model="selectedSort" class="sort-select">
              <option value="newest">{{ t('catalog.sortNewest') }}</option>
              <option value="discount">{{ t('catalog.sortDiscount') }}</option>
              <option value="price_asc">{{ t('catalog.sortPriceAsc') }}</option>
              <option value="price_desc">{{ t('catalog.sortPriceDesc') }}</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Вкладка 1: Компактная скроллируемая лента магазинов (1 строка) -->
      <div class="shops-bar-scrollable" v-if="activeShops.length > 1">
        <span class="bar-label">{{ t('catalog.shop') }}</span>
        <div class="shops-scroll-track">
          <button
            class="shop-chip"
            :class="{ active: !storeQuery }"
            @click="selectShop('')"
          >
            {{ t('catalog.allShops') }}
          </button>
          <button
            v-for="shop in activeShops"
            :key="shop.slug"
            class="shop-chip"
            :class="{ active: storeQuery === shop.slug }"
            @click="selectShop(shop.slug)"
          >
            {{ shop.name }}
          </button>
        </div>
      </div>

      <!-- Вкладка 2: Панель категорий с горизонтальным скроллом и Дропдауном -->
      <div class="category-toolbar">
        <!-- Главные макро-группы категорий (горизонтальный скролл) -->
        <div class="macro-category-scroll-track">
          <button
            v-for="group in MACRO_GROUPS"
            :key="group.id"
            class="macro-tab"
            :class="{ active: selectedMacroGroup === group.id }"
            @click="selectMacroGroup(group.id)"
          >
            {{ t(`macroGroups.${group.id}`) }}
          </button>
        </div>

        <!-- Дополнительные элементы: Дропдаун и Цена -->
        <div class="subfilters-row">
          <!-- Дропдаун точного выбора подкатегорий (150+) -->
          <div class="category-dropdown-wrapper">
            <label class="dropdown-label" for="category-dropdown">{{ t('catalog.subcategory') }}</label>
            <select
              id="category-dropdown"
              v-model="selectedCategory"
              class="category-select"
            >
              <option value="">{{ t('catalog.allSubcategories') }} ({{ allCategories.length }})</option>
              <option
                v-for="cat in visibleSubcategories"
                :key="cat"
                :value="cat"
              >
                {{ cat }}
              </option>
            </select>
          </div>

          <!-- Фильтр по диапазону цен -->
          <div class="price-filter-box">
            <span class="price-label">{{ t('catalog.price') }}</span>
            <input
              v-model.number="minPrice"
              type="number"
              :placeholder="t('catalog.priceFrom')"
              class="price-input"
              min="0"
            />
            <span class="price-dash">—</span>
            <input
              v-model.number="maxPrice"
              type="number"
              :placeholder="t('catalog.priceTo')"
              class="price-input"
              min="0"
            />
            <button
              v-if="minPrice || maxPrice || selectedCategory || selectedMacroGroup !== 'all'"
              class="reset-price-btn"
              @click="resetAllFilters"
              :title="t('catalog.resetFilters')"
            >
              ✕
            </button>
          </div>
        </div>
      </div>

      <!-- Состояние загрузки -->
      <div v-if="store.loading" class="loading-state">
        <VTypography tag="p" variant="body1" color="secondary" align="center">
          {{ t('catalog.loading') }}
        </VTypography>
      </div>

      <!-- Состояние ошибки -->
      <div v-else-if="store.error" class="error-state">
        <VTypography tag="p" variant="body1" color="danger" align="center">
          {{ store.error }}
        </VTypography>
      </div>

      <!-- Список товаров -->
      <div v-else-if="filteredProducts.length > 0" class="products-grid">
        <ProductCard
          v-for="product in filteredProducts"
          :key="product.id"
          :product="product"
        />
      </div>

      <!-- Пустое состояние -->
      <div v-else class="empty-state">
        <VTypography tag="p" variant="body1" color="secondary" align="center">
          {{ searchQuery ? t('catalog.empty') : t('catalog.empty') }}
        </VTypography>
        <VButton v-if="searchQuery || minPrice || maxPrice || selectedCategory || selectedMacroGroup !== 'all'" variant="primary" @click="resetAllFilters">
          {{ t('catalog.resetFilters') }}
        </VButton>
      </div>
    </VContainer>
  </div>
</template>

<script setup>
defineOptions({ name: 'CatalogPage' })
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useProductsStore } from '@/stores/products'
import { getShopBySlug, SHOPS } from '@/config/shops'
import { trackCatalogView, trackSearch, trackShopFilter } from '@/services/ga4Tracking'
import VContainer from '@/components/atoms/v-container/VContainer.vue'
import VTypography from '@/components/atoms/v-typography/VTypography.vue'
import VButton from '@/components/atoms/v-button/VButton.vue'
import ProductCard from '@/components/molecules/product-card/ProductCard.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const store = useProductsStore()

// ===== СОСТОЯНИЕ =====
const selectedMacroGroup = ref('all')
const selectedCategory = ref('')
const selectedSort = ref('newest')
const minPrice = ref(null)
const maxPrice = ref(null)

// ===== МАКРО-ГРУППЫ КАТЕГОРИЙ =====
const MACRO_GROUPS = [
  { id: 'all' },
  { id: 'electronics' },
  { id: 'home' },
  { id: 'beauty' },
  { id: 'sports' },
  { id: 'apparel' },
  { id: 'tools' },
  { id: 'auto_toys' },
]

// Ключевые слова для фильтрации макро-групп
const GROUP_KEYWORDS = {
  electronics: ['phone', 'tablet', 'computer', 'electronic', 'audio', 'camera', 'speaker', 'headphone', 'pc', 'laser', '3d', 'gadget', 'smart'],
  home: ['home', 'kitchen', 'dining', 'bar', 'garden', 'appliance', 'furniture', 'light', 'decor', 'household', 'bed', 'bath'],
  beauty: ['beauty', 'care', 'health', 'toothbrush', 'oral', 'pastes', 'hair', 'skin', 'massage', 'dental'],
  sports: ['sport', 'outdoor', 'bike', 'scooter', 'cycling', 'camp', 'fitness', 'exercise', 'hunting', 'fishing'],
  apparel: ['shoe', 'apparel', 'dress', 'shirt', 'men', 'women', 'wear', 'jewelry', 'bag', 'watch', 'jacket', 'pants'],
  tools: ['tool', 'hardware', 'welding', 'engraver', 'laser', '3d', 'printer', 'industrial', 'meter', 'repair'],
  auto_toys: ['car', 'motorcycle', 'auto', 'toy', 'baby', 'child', 'doll', 'game', 'rc', 'model'],
}

// ===== ПОЛУЧАЕМ ПАРАМЕТРЫ ИЗ URL =====
const searchQuery = computed(() => route.query.q || '')
const storeQuery = computed(() => {
  const s = route.query.store
  if (!s || s === 'null' || s === 'undefined') return ''
  return s
})
const categoryQuery = computed(() => route.query.category || '')

// ===== СПИСОК ВСЕХ ПОДКАТЕГОРИЙ =====
const allCategories = computed(() => {
  const cats = new Set()
  store.products.forEach(p => {
    if (p.category) cats.add(p.category)
  })
  return Array.from(cats).sort((a, b) => a.localeCompare(b))
})

// Подкатегории, видимые при выбранной макро-группе
const visibleSubcategories = computed(() => {
  if (selectedMacroGroup.value === 'all') return allCategories.value

  const keywords = GROUP_KEYWORDS[selectedMacroGroup.value] || []
  return allCategories.value.filter(cat => {
    const catLower = cat.toLowerCase()
    return keywords.some(kw => catLower.includes(kw))
  })
})

const activeShops = computed(() => SHOPS)

// ===== ВЫБОР МАКРО-ГРУППЫ =====
const selectMacroGroup = (groupId) => {
  selectedMacroGroup.value = groupId
  selectedCategory.value = ''
}

// ===== ВЫБОР МАГАЗИНА =====
const selectShop = (slug) => {
  const query = { ...route.query }
  if (slug) {
    query.store = slug
  } else {
    delete query.store
  }
  router.push({ query })
}

// ===== ЗАГОЛОВОК СТРАНИЦЫ =====
const pageTitle = computed(() => {
  if (searchQuery.value) {
    return t('catalog.searchResult', { query: searchQuery.value })
  }
  if (storeQuery.value) {
    const shop = getShopBySlug(storeQuery.value)
    return shop ? `${shop.name}` : `${storeQuery.value}`
  }
  if (categoryQuery.value || selectedCategory.value) {
    return t('catalog.categoryTitle', { category: categoryQuery.value || selectedCategory.value })
  }
  if (selectedMacroGroup.value !== 'all') {
    return t(`macroGroups.${selectedMacroGroup.value}`)
  }
  return t('catalog.title')
})

// ===== ФИЛЬТРАЦИЯ И СОРТИРОВКА =====
const filteredProducts = computed(() => {
  let products = [...store.products]

  // 1. Фильтр по магазину из URL (?store=...)
  if (storeQuery.value) {
    products = products.filter(p => p.source === storeQuery.value)
  }

  // 2. Фильтр по конкретной подкатегории
  const activeCategory = categoryQuery.value || selectedCategory.value
  if (!searchQuery.value && activeCategory) {
    products = products.filter(p => p.category === activeCategory)
  } else if (!searchQuery.value && selectedMacroGroup.value !== 'all') {
    // 3. Фильтр по макро-группе категорий
    const keywords = GROUP_KEYWORDS[selectedMacroGroup.value] || []
    products = products.filter(p => {
      if (!p.category) return false
      const catLower = p.category.toLowerCase()
      return keywords.some(kw => catLower.includes(kw))
    })
  }

  // 4. Фильтр по цене (Min / Max)
  if (minPrice.value !== null && minPrice.value !== '') {
    products = products.filter(p => (parseFloat(p.price) || 0) >= minPrice.value)
  }
  if (maxPrice.value !== null && maxPrice.value !== '') {
    products = products.filter(p => (parseFloat(p.price) || 0) <= maxPrice.value)
  }

  // 5. Поисковый запрос
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase().trim()
    products = products.filter(product => {
      const title = (product.title || '').toLowerCase()
      const category = (product.category || '').toLowerCase()
      const description = (product.description || '').toLowerCase()
      const source = (product.source || '').toLowerCase()

      return title.includes(query) ||
        category.includes(query) ||
        description.includes(query) ||
        source.includes(query)
    })
  }

  // 6. Сортировка
  if (selectedSort.value === 'price_asc') {
    products.sort((a, b) => (parseFloat(a.price) || 0) - (parseFloat(b.price) || 0))
  } else if (selectedSort.value === 'price_desc') {
    products.sort((a, b) => (parseFloat(b.price) || 0) - (parseFloat(a.price) || 0))
  } else if (selectedSort.value === 'discount') {
    products.sort((a, b) => {
      const discA = a.oldPrice ? Math.round((1 - a.price / a.oldPrice) * 100) : 0
      const discB = b.oldPrice ? Math.round((1 - b.price / b.oldPrice) * 100) : 0
      return discB - discA
    })
  }

  return products
})

const resetAllFilters = () => {
  selectedMacroGroup.value = 'all'
  selectedCategory.value = ''
  minPrice.value = null
  maxPrice.value = null
  router.push('/catalog')
}

// ===== ДИНАМИЧЕСКИЙ МЕТА-ТЕГ И TITLE (SEO) =====
const updateCatalogMeta = () => {
  if (typeof document === 'undefined') return
  const title = `${pageTitle.value} | ByteBuy`
  const desc = `ByteBuy - ${pageTitle.value}`

  document.title = title

  let descMeta = document.querySelector('meta[name="description"]')
  if (descMeta) descMeta.setAttribute('content', desc)
}

watch(pageTitle, updateCatalogMeta, { immediate: true })

// ===== ЗАГРУЗКА ТОВАРОВ =====
onMounted(() => {
  if (!store.products.length) {
    store.fetchProducts()
  }

  if (categoryQuery.value) {
    selectedCategory.value = categoryQuery.value
  }

  trackCatalogView()

  if (searchQuery.value) {
    trackSearch(searchQuery.value, filteredProducts.value.length)
  }
})

// ===== ОТСЛЕЖИВАЕМ ИЗМЕНЕНИЕ ЗАПРОСА =====
watch(() => route.query.q, (newQuery) => {
  if (newQuery) {
    selectedCategory.value = ''
    trackSearch(newQuery, filteredProducts.value.length)
  }
})

watch(() => route.query.category, (newCategory) => {
  if (newCategory) {
    selectedCategory.value = newCategory
  }
})

watch(() => selectedCategory.value, (newCategory) => {
  if (newCategory && !searchQuery.value) {
    trackShopFilter(`Category: ${newCategory}`)
  }
})
</script>

<style scoped>
.catalog-page {
  padding: 32px 0 60px;
}

.catalog-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 20px;
  flex-wrap: wrap;
  gap: 16px;
}

.page-title {
  margin-bottom: 4px;
}

.sorting-controls {
  display: flex;
  align-items: center;
  gap: 16px;
}

.products-count {
  font-weight: 600;
  color: #2C4A5E;
  font-size: 14px;
  white-space: nowrap;
}

.sort-select-wrapper {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sort-label {
  font-size: 13px;
  font-weight: 600;
  color: #2C4A5E;
  white-space: nowrap;
}

.sort-select {
  padding: 8px 12px;
  border: 1px solid #D8ECE5;
  border-radius: 12px;
  background: white;
  color: #2C4A5E;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  outline: none;
  transition: border-color 0.2s;
}

.sort-select:focus,
.sort-select:hover {
  border-color: #2ECC91;
}

/* 1. Скроллируемая лента магазинов в 1 строку */
.shops-bar-scrollable {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  background: #f8fbf9;
  padding: 10px 14px;
  border-radius: 16px;
  border: 1px solid #eef5f2;
}

.bar-label {
  font-size: 13px;
  font-weight: 700;
  color: #2C4A5E;
  white-space: nowrap;
}

.shops-scroll-track {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  white-space: nowrap;
  scrollbar-width: none; /* Firefox */
  -ms-overflow-style: none; /* IE */
  padding: 2px 0;
}

.shops-scroll-track::-webkit-scrollbar {
  display: none; /* Chrome/Safari */
}

.shop-chip {
  padding: 6px 14px;
  border: 1px solid #D8ECE5;
  border-radius: 16px;
  background: white;
  color: #2C4A5E;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  flex-shrink: 0;
}

.shop-chip:hover {
  border-color: #2ECC91;
  color: #2ECC91;
}

.shop-chip.active {
  background: #2C4A5E;
  border-color: #2C4A5E;
  color: white;
}

/* 2. Панель категорий с горизонтальным скроллом и Дропдауном */
.category-toolbar {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 28px;
  background: #ffffff;
  padding: 14px 16px;
  border-radius: 16px;
  border: 1px solid #D8ECE5;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.02);
}

/* Горизонтально скроллируемый трек макро-категорий */
.macro-category-scroll-track {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  white-space: nowrap;
  scrollbar-width: none;
  -ms-overflow-style: none;
  padding: 2px 0;
}

.macro-category-scroll-track::-webkit-scrollbar {
  display: none;
}

.macro-tab {
  padding: 7px 15px;
  border: 1px solid #E2EFEA;
  border-radius: 20px;
  background: #F8FCFA;
  color: #2C4A5E;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
  flex-shrink: 0;
}

.macro-tab:hover {
  border-color: #2ECC91;
  color: #2ECC91;
  background: #f0fbf6;
}

.macro-tab.active {
  background: #2ECC91;
  border-color: #2ECC91;
  color: white;
  box-shadow: 0 3px 8px rgba(46, 204, 145, 0.25);
}

/* Вторая строка: подкатегории и цена */
.subfilters-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 8px;
  border-top: 1px solid #f2f7f5;
}

/* Выпадающий список подкатегорий */
.category-dropdown-wrapper {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 240px;
}

.dropdown-label {
  font-size: 13px;
  font-weight: 600;
  color: #2C4A5E;
  white-space: nowrap;
}

.category-select {
  padding: 8px 12px;
  border: 1px solid #D8ECE5;
  border-radius: 12px;
  background: #ffffff;
  color: #2C4A5E;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  outline: none;
  width: 100%;
  max-width: 320px;
  text-overflow: ellipsis;
  transition: border-color 0.2s;
}

.category-select:focus,
.category-select:hover {
  border-color: #2ECC91;
}

/* Фильтр цен */
.price-filter-box {
  display: flex;
  align-items: center;
  gap: 6px;
}

.price-label {
  font-size: 13px;
  font-weight: 600;
  color: #2C4A5E;
  white-space: nowrap;
}

.price-input {
  width: 65px;
  padding: 6px 8px;
  border: 1px solid #D8ECE5;
  border-radius: 8px;
  font-size: 13px;
  color: #2C4A5E;
  outline: none;
}

.price-input:focus {
  border-color: #2ECC91;
}

.price-dash {
  color: #8a8aa0;
  font-weight: 600;
}

.reset-price-btn {
  background: #f0f4f2;
  border: none;
  color: #5a6e7f;
  cursor: pointer;
  font-weight: bold;
  padding: 4px 8px;
  border-radius: 8px;
  transition: all 0.2s;
}

.reset-price-btn:hover {
  background: #f44336;
  color: white;
}

.products-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 18px;
}

.loading-state,
.error-state,
.empty-state {
  padding: 60px 0;
  text-align: center;
}

.empty-state .v-button {
  margin-top: 16px;
}

@media (max-width: 1024px) {
  .products-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 768px) {
  .catalog-page {
    padding: 20px 0 40px;
  }
  .products-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
  }
  .catalog-header {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
  .sorting-controls {
    justify-content: space-between;
    width: 100%;
  }
  .subfilters-row {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
  .category-dropdown-wrapper {
    width: 100%;
    min-width: unset;
  }
  .category-select {
    max-width: 100%;
    flex: 1;
  }
  .price-filter-box {
    justify-content: space-between;
    width: 100%;
  }
  .price-input {
    flex: 1;
    /*width: auto;*/
  }
}

@media (max-width: 480px) {
  .products-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
  }
}
</style>
