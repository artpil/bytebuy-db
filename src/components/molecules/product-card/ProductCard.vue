<template>
  <div v-if="product" class="product-card">
    <router-link :to="`/product/${product.id}`" class="product-link">
      <div class="product-image">
        <!-- Плавающий бейдж скидки -->
        <div v-if="product.oldPrice && discountPercent > 0" class="floating-discount-tag">
          -{{ discountPercent }}%
        </div>
        <VImage
          :src="product.image || product.product_main_image_url"
          :alt="product.title || product.product_title"
          rounded
          contain
          :lazy="true"
          :threshold="0.1"
          :rootMargin="'100px 0px'"
        />
      </div>

      <div class="product-info">
        <VTypography
          tag="h3"
          variant="h6"
          color="primary"
          class="product-title"
        >
          {{ product.title || product.product_title }}
        </VTypography>

        <span class="product-store">{{ product.source || 'Shop' }}</span>

        <div class="product-footer">
          <div class="price-section">
            <VTypography
              tag="span"
              variant="h5"
              color="success"
              class="product-price"
            >
              {{ formatPrice(product.price, product.currency) }}
            </VTypography>

            <!-- НОВОЕ: Показать скидку если есть -->
            <div v-if="product.oldPrice && discountPercent > 0" class="discount-info">
              <span class="old-price">{{ formatPrice(product.oldPrice, product.currency) }}</span>
              <span class="discount-badge">-{{ discountPercent }}%</span>
            </div>
          </div>

          <a
            :href="buyLink"
            target="_blank"
            rel="noopener noreferrer"
            class="product-buy"
            @click="handleBuyClick"
          >
            {{ t('product.buy') }}
          </a>
        </div>

        <!--  КНОПКА "ПОДЕЛИТЬСЯ" (НОВЫЙ КОМПОНЕНТ) -->
        <div class="product-share">
          <ShareButton
            :url="shareUrl"
            :title="shareTitle"
            :description="shareDescription"
            :image="shareImage"
            label="Share"
          />
        </div>
      </div>
    </router-link>
  </div>

  <div v-else class="product-card-placeholder">
    <p>{{ t('product.notFound') }}</p>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import VTypography from '@/components/atoms/v-typography/VTypography.vue'
import VImage from '@/components/atoms/v-image/VImage.vue'
import ShareButton from '@/components/atoms/share-button/ShareButton.vue'
import { trackAffiliateClick } from '@/services/ga4Tracking'
import { trackAdmitadClick } from '@/services/admitadTracking'

const { t } = useI18n()

const props = defineProps({
  product: {
    type: Object,
    required: true,
    default: () => ({})
  }
})


// ===== ФОРМАТИРОВАНИЕ ЦЕНЫ =====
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

// ===== ССЫЛКА ДЛЯ ПОКУПКИ =====
const buyLink = computed(() => {
  if (!props.product) return '#'
  return props.product.affiliateLink || '#'
})

// ===== ДАННЫЕ ДЛЯ ШАРИНГА =====
const shareUrl = computed(() => {
  return window.location.origin + `/product/${props.product.id}`
})

const formattedPriceStr = computed(() => {
  if (!props.product?.price) return ''
  return formatPrice(props.product.price, props.product.currency)
})

const shareTitle = computed(() => {
  if (!props.product?.title) return 'Товар на ByteBuy'
  if (formattedPriceStr.value) {
    return `[${formattedPriceStr.value}] ${props.product.title}`
  }
  return props.product.title
})

const shareDescription = computed(() => {
  let desc = props.product.description || props.product.product_description || ''
  if (formattedPriceStr.value) {
    if (discountPercent.value > 0) {
      desc = `🔥 Цена: ${formattedPriceStr.value} (Скидка -${discountPercent.value}%)! ${desc}`
    } else {
      desc = `💰 Цена: ${formattedPriceStr.value}. ${desc}`
    }
  }
  return desc
})

const shareImage = computed(() => {
  return props.product.image || props.product.product_main_image_url || ''
})
// Вычислить процент скидки
const discountPercent = computed(() => {
  if (!props.product?.oldPrice || !props.product?.price) return 0
  const discount = Math.round((1 - props.product.price / props.product.oldPrice) * 100)
  return Math.max(0, Math.min(100, discount)) // Убедиться что между 0-100
})

// Обработать клик на ссылку "Купить"
const handleBuyClick = () => {
  if (props.product && props.product.id) {
    trackAffiliateClick(props.product, props.product.source)
    trackAdmitadClick(props.product, props.product.source, { url: buyLink.value })
  }
}
</script>

<style scoped>
.product-card {
  background: white;
  border-radius: 16px;
  border: 1px solid #D8ECE5;
  overflow: hidden;
  transition: all 0.3s ease;
}

.product-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
}

.product-link {
  text-decoration: none;
  display: block;
}

.product-image {
  position: relative;
  background: #ffffff;
  padding: 0px;
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.floating-discount-tag {
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 2;
  background: linear-gradient(135deg, #FF416C 0%, #FF4B2B 100%);
  color: #ffffff;
  font-weight: 800;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 20px;
  box-shadow: 0 4px 12px rgba(255, 65, 108, 0.35);
  letter-spacing: 0.5px;
  line-height: 1;
  transform: scale(1);
  transition: transform 0.2s ease;
}

.product-card:hover .floating-discount-tag {
  transform: scale(1.08);
}

.product-image .v-image {
  width: 100%;
  height: 180px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: #fff;
}

.product-info {
  padding: 16px 18px 20px;
}

.product-title {
  margin: 0 0 4px 0;
  font-size: 14px;
  line-height: 1.3;
  height: 37px;
  display: -webkit-box;
  -webkit-line-clamp: 2; /*  Количество строк */
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
  word-break: break-word;
}

.product-store {
  font-size: 13px;
  color: #8a8aa0;
  text-transform: uppercase;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.product-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  gap: 8px;
}

.price-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}

.product-price {
  font-weight: 700;
  color: #F2660D;
}

.discount-info {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}

.old-price {
  color: #8a8aa0;
  text-decoration: line-through;
}

.discount-badge {
  background: #f44336;
  color: white;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  white-space: nowrap;
}

.product-buy {
  background: #4CAF50;
  color: white;
  padding: 6px 16px;
  border-radius: 8px;
  text-decoration: none;
  font-size: 14px;
  font-weight: 500;
  transition: background 0.2s;
  white-space: nowrap;
  flex-shrink: 0;
  margin-top: 0;
}

.product-buy:hover {
  background: #45a049;
}

.product-share {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #f0f0f5;
}

.product-card-placeholder {
  padding: 20px;
  text-align: center;
  color: #8a8aa0;
}
.product-footer {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-top: 12px;
  gap: 8px;
}

.price-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}

.product-price {
  font-weight: 700;
  color: #F2660D;
}

.discount-info {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}

.old-price {
  color: #8a8aa0;
  text-decoration: line-through;
}

.discount-badge {
  background: #f44336;
  color: white;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  white-space: nowrap;
}

.product-buy {
  background: #4CAF50;
  color: white;
  padding: 6px 16px;
  border-radius: 8px;
  text-decoration: none;
  font-size: 14px;
  font-weight: 500;
  transition: background 0.2s;
  white-space: nowrap;
  flex-shrink: 0;
  margin-top: 0;
}

.product-buy:hover {
  background: #45a049;
}

@media (max-width: 768px){
  .product-info{
    padding: 8px 8px 10px;
  }
  .product-image {
    padding: 8px;
  }

}
</style>
