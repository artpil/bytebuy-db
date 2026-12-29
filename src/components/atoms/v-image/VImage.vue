<template>
  <div
    ref="imageContainer"
    class="v-image"
    :class="{
      'v-image--circle': circle,
      'v-image--rounded': rounded,
      'v-image--cover': cover,
      'v-image--contain': contain,
      'v-image--loading': isLoading && !error,
      'v-image--error': error
    }"
    :style="containerStyle"
  >
    <img
      v-if="shouldRender && displaySrc"
      :src="displaySrc"
      :alt="alt"
      :width="numericWidth"
      :height="numericHeight"
      :loading="loadingMode"
      :decoding="decodingMode"
      :fetchpriority="fetchPriorityMode"
      @error="handleError"
      @load="handleLoad"
      class="v-image-img"
    />
    <div v-else-if="placeholder" class="v-image-placeholder">
      <span v-if="typeof placeholder === 'string'" class="placeholder-text">
        {{ placeholder }}
      </span>
      <slot v-else name="placeholder" />
    </div>
    <div v-else class="v-image-placeholder">
      <span class="placeholder-icon">🖼️</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'

// ===== ПРОПСЫ =====
const props = defineProps({
  name: { type: String, default: '' },
  src: { type: String, default: '' },
  alt: { type: String, default: 'Image' },
  width: { type: [Number, String], default: null },
  height: { type: [Number, String], default: null },
  circle: { type: Boolean, default: false },
  rounded: { type: Boolean, default: false },
  cover: { type: Boolean, default: true },
  contain: { type: Boolean, default: false },
  placeholder: { type: [String, Boolean], default: true },
  fallbackSrc: { type: String, default: '' },
  // 👇 НОВЫЕ ПРОПСЫ ДЛЯ УЛУЧШЕННОЙ ЛЕНИВОЙ ЗАГРУЗКИ
  lazy: { type: Boolean, default: true },
  threshold: { type: Number, default: 0.1 },
  rootMargin: { type: String, default: '50px 0px' },
  loading: {
    type: String,
    default: 'auto',
    validator: (v) => ['auto', 'lazy', 'eager'].includes(v)
  },
  decoding: {
    type: String,
    default: 'async',
    validator: (v) => ['auto', 'sync', 'async'].includes(v)
  },
  fetchpriority: {
    type: String,
    default: 'auto',
    validator: (v) => ['auto', 'high', 'low'].includes(v)
  }
})

// ===== СОСТОЯНИЕ =====
const isLoading = ref(true)
const error = ref(false)
const shouldRender = ref(!props.lazy)
const imageContainer = ref(null)
let observer = null

// ===== ВЫЧИСЛЯЕМЫЕ СВОЙСТВА =====
const numericWidth = computed(() => normalizeSize(props.width))
const numericHeight = computed(() => normalizeSize(props.height))
const loadingMode = computed(() => (props.loading === 'auto' ? (props.lazy ? 'lazy' : 'eager') : props.loading))
const decodingMode = computed(() => props.decoding)
const fetchPriorityMode = computed(() => props.fetchpriority)

function normalizeSize(v) {
  if (v === null || v === undefined || v === '') return null
  if (typeof v === 'number') return v
  const n = parseFloat(v)
  return Number.isNaN(n) ? null : n
}

const containerStyle = computed(() => {
  const style = {}
  if (numericWidth.value) {
    style.width = typeof numericWidth.value === 'number'
      ? `${numericWidth.value}px`
      : numericWidth.value
  }
  if (numericHeight.value) {
    style.height = typeof numericHeight.value === 'number'
      ? `${numericHeight.value}px`
      : numericHeight.value
  }
  return style
})

// ===== ОСНОВНОЙ ИСТОЧНИК ИЗОБРАЖЕНИЯ =====
const displaySrc = computed(() => {
  if (error.value && props.fallbackSrc) {
    return props.fallbackSrc
  }
  return props.src || props.name || null
})

// ===== ОБРАБОТЧИКИ =====
const handleError = () => {
  error.value = true
  isLoading.value = false
}

const handleLoad = () => {
  isLoading.value = false
}

// ===== НАСТРОЙКА INTERSECTION OBSERVER =====
const setupLazyLoading = () => {
  if (!props.lazy || typeof IntersectionObserver === 'undefined') {
    shouldRender.value = true
    return
  }

  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          shouldRender.value = true
          if (observer && imageContainer.value) {
            observer.unobserve(imageContainer.value)
          }
        }
      })
    },
    {
      threshold: props.threshold,
      rootMargin: props.rootMargin
    }
  )

  if (imageContainer.value) {
    observer.observe(imageContainer.value)
  }
}

// ===== LIFECYCLE HOOKS =====
onMounted(() => {
  setupLazyLoading()
})

onBeforeUnmount(() => {
  if (observer && imageContainer.value) {
    observer.unobserve(imageContainer.value)
    observer.disconnect()
  }
})
</script>

<style scoped>
.v-image {
  position: relative;
  display: block;
  overflow: hidden;
}

/* Размеры для разных типов */
.v-image--circle {
  border-radius: 50%;
}

.v-image--circle .v-image-img {
  aspect-ratio: 1 / 1;
  object-fit: cover;
}

.v-image--rounded {
  border-radius: 12px;
}

.v-image--cover .v-image-img {
  object-fit: cover;
  width: 100%;
  height: 100%;
}

.v-image--contain .v-image-img {
  object-fit: contain;
  width: 100%;
  height: 100%;
}

.v-image-img {
  display: block;
  width: 100%;
  height: 100%;
  transition: opacity 0.3s ease, transform 0.3s ease;
  opacity: 1;
}

/* Анимация появления */
.v-image--loading .v-image-img {
  opacity: 0;
}

.v-image:not(.v-image--loading) .v-image-img {
  animation: fadeIn 0.5s ease forwards;
}

@keyframes fadeIn {
  from { opacity: 0; transform: scale(0.98); }
  to { opacity: 1; transform: scale(1); }
}

.v-image:hover .v-image-img {
  transform: scale(1.02);
}

.v-image--circle:hover .v-image-img {
  transform: scale(1.05);
}

/* Скелетон для загрузки */
.v-image--loading::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    #f0f0f5 0%,
    #e8e8f0 50%,
    #f0f0f5 100%
  );
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  z-index: 1;
  border-radius: inherit;
}

@keyframes shimmer {
  0% {
    background-position: -200% 0;
  }
  100% {
    background-position: 200% 0;
  }
}

/* Плейсхолдер */
.v-image-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 100px;
  background: #f8f9fc;
  color: #8a8aa0;
  font-size: 14px;
  padding: 20px;
  text-align: center;
  border-radius: inherit;
}

.placeholder-icon {
  font-size: 48px;
  opacity: 0.3;
}

.placeholder-text {
  color: #8a8aa0;
}

/* Состояние ошибки */
.v-image--error .v-image-img {
  opacity: 0;
}

.v-image--error .v-image-placeholder {
  background: #fef2f2;
  color: #dc2626;
}

/* Адаптивность */
@media (max-width: 768px) {
  .v-image-placeholder {
    min-height: 80px;
  }

  .placeholder-icon {
    font-size: 36px;
  }
}

@media (max-width: 480px) {
  .v-image-placeholder {
    min-height: 60px;
    padding: 12px;
  }

  .placeholder-icon {
    font-size: 28px;
  }
}
</style>
