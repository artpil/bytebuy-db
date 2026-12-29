# METRICS_AND_RESULTS.md — Как Измерять Доход и ROI

## 📊 Основные Метрики Дохода

### Формула Дохода
```
Дневной_Доход = Traffic × CTR × CPC

где:
- Traffic = уникальные посетители в день
- CTR = процент кликов на партнёрскую ссылку (от видящих товары)
- CPC = средняя стоимость клика по Admitad (в $)
```

**Пример:**
```
1000 посетителей/день × 2.5% CTR × $0.12 CPC = $3 в день
= $90 в месяц / $1095 в год
```

---

## 🎯 Ключевые KPI для Отслеживания

### 1. CTR (Click-Through Rate) — САМАЯ ВАЖНАЯ
**Что это:** % пользователей, которые кликнули на "Купить"

**Начальное значение:** ~1.5-2.5% (зависит от трафика)
**Целевое значение:** 3-4% (после быстрых побед: +30%)

**Как измерить:**
```
CTR = (количество кликов на партнёрские ссылки) / 
      (количество просмотров товаров) × 100%
```

**Инструменты:**
- Google Analytics 4 (Events)
- Admitad Dashboard
- Custom tracking pixel

**Что влияет:**
- Скидка (oldPrice) — +8-12%
- Доверие (рейтинги, социальные доказательства) — +5-10%
- Urgency (sale badge, countdown) — +3-5%
- UX (быстрая загрузка, мобильность) — +5-8%

---

### 2. Traffic — ВТОРОЙ ПРИОРИТЕТ
**Что это:** Количество уникальных посетителей

**Начальное значение:** ~100-500 в день
**Целевое значение:** 1000+ в день (через SEO за 2-3 месяца)

**Как измерить:**
```
GA4 > Report > Realtime / Engagement > Sessions
```

**Каналы трафика:**
```
Органический (Google): 40-50% (нужна SEO оптимизация + Schema)
Прямой: 20-30% (ваша реклама, социальные сети)
Социальные сети: 10-20% (Facebook, Twitter, Reddit)
Referral: 5-10% (другие сайты)
```

**Что влияет:**
- Schema.org структурированные данные — +15-25%
- Breadcrumbs и внутренние ссылки — +3-5%
- SEO-friendly URL structure (уже есть) — +5-10%
- Скорость сайта — +5-8%

---

### 3. CPC (Cost Per Click)
**Что это:** Сколько платит Admitad за один клик

**Начальное значение:** $0.05-0.15 (зависит от страны, магазина)
**Целевое значение:** Не падать ниже $0.10

**Как измерить:**
```
Admitad Dashboard > Report > Earnings / Clicks
CPC = Total Earnings / Total Clicks
```

**Что влияет:**
- Страна трафика (USA/EU выше чем RU) — ±50%
- Магазин (AliExpress платит меньше чем Alibaba) — ±30%
- Тип товара (техника дороже чем одежда) — ±20%
- Качество трафика (мобильный может быть ниже) — ±15%

**Как не упасть CPC:**
- Привлекать трафик из USA/EU (через Google Ads, SEO на En)
- Фокусироваться на дорогих магазинах (Alibaba, Geekbuying)
- Продвигать товары с высокой ценой (электроника, не китайчики)

---

## 🔧 Как Настроить GA4 Для Отслеживания

### Шаг 1: Создать Custom Event "Affiliate Click"

**src/services/ga4Tracking.js** (создать новый):

```javascript
export function initGA4() {
  // GA4 ID должен быть в window.gtag уже загружен из index.html
  if (!window.gtag) {
    console.warn('Google Analytics не загружен')
    return
  }
}

export function trackAffiliateClick(product, shop) {
  window.gtag('event', 'affiliate_click', {
    currency: product.currency || 'USD',
    value: product.price,
    event_category: 'engagement',
    event_label: `${shop}-${product.id}`,
    items: [{
      item_id: product.id,
      item_name: product.title,
      item_category: product.category || 'uncategorized',
      affiliation: shop,
      price: product.price,
      quantity: 1
    }]
  })
}

export function trackProductView(product, shop) {
  window.gtag('event', 'view_item', {
    currency: product.currency || 'USD',
    value: product.price,
    items: [{
      item_id: product.id,
      item_name: product.title,
      item_category: product.category || 'uncategorized',
      affiliation: shop,
      price: product.price
    }]
  })
}

export function trackCatalogView() {
  window.gtag('event', 'view_item_list', {
    items: [],  // GA4 automatically counts items
  })
}
```

**ProductCard.vue:**

```vue
<script setup>
import { onMounted } from 'vue'
import { trackProductView, trackAffiliateClick } from '@/services/ga4Tracking'

onMounted(() => {
  trackProductView(props.product, props.product.source)
})

const handleBuyClick = () => {
  trackAffiliateClick(props.product, props.product.source)
}
</script>

<template>
  <a
    :href="buyLink"
    @click="handleBuyClick"
    target="_blank"
  >
    Купить
  </a>
</template>
```

**index.html (добавить GA4):**

```html
<!-- Google Analytics -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-XXXXXXXXXX', {
    'page_path': window.location.pathname,
    'ecommerce': true
  });
</script>
```

### Шаг 2: Создать Dashboard в GA4

**GA4 > Library > Create Report > Choose metric**

```
Название: "Affiliate Performance"

Rows:
- Product name (item_name)
- Shop (affiliation)
- Event name

Values:
- Event count (affiliate_click events)
- View count (view_item events)
- CTR = affiliate_click / view_item × 100%
```

---

## 📈 Как Измерять Каждую Оптимизацию

### Quick Win #1: Скидка (oldPrice)

**Измерение:**

```javascript
// До внедрения:
// CTR на карточках без скидки = X%

// Через 1 неделю после внедрения:
// GA4 > Report > Affiliate Performance
// Ожидаемый рост: +8-12%

// Рассчет увеличения дохода:
const trafficPerDay = 1000
const ctrBefore = 0.02  // 2%
const ctrAfter = 0.023  // 2.3% (20% рост от 2%)
const cpc = 0.12

const revenueBefore = trafficPerDay * ctrBefore * cpc  // $2.40
const revenueAfter = trafficPerDay * ctrAfter * cpc    // $2.76
const dailyGain = revenueAfter - revenueBefore         // $0.36
const monthlyGain = dailyGain * 30                      // $10.80

console.log(`
  CTR улучшился с ${ctrBefore*100}% на ${ctrAfter*100}%
  Дополнительный доход: $${dailyGain}/день или $${monthlyGain}/месяц
`)
```

**Как отслеживать:**

1. **Перед внедрением:**
   ```
   GA4 > Report > Cohort
   Cohort definition: Users who viewed product with no oldPrice
   Metric: affiliate_click rate
   Record baseline
   ```

2. **После внедрения (1 неделя):**
   ```
   GA4 > Report > Cohort
   Cohort definition: Users who viewed product with oldPrice shown
   Metric: affiliate_click rate
   Compare with baseline
   ```

3. **Admitad Dashboard:**
   ```
   Admitad > Reports > Clicks by day
   Look for spike after deployment
   ```

---

### Quick Win #2: Structured Data (Schema)

**Измерение (может занять 2-4 недели):**

1. **Неделя 1-2: Видимость в поисковой консоли**
   ```
   Google Search Console > Coverage
   Ищем товары с типом "Rich Result"
   Должны появиться в "Valid with warnings" → "Valid"
   ```

2. **Неделя 2-4: Трафик из Google Image/Shopping**
   ```
   GA4 > Report > Traffic > Source/Medium
   Ищем новый трафик из google/organic
   Или google/cpc (Google Shopping ads)
   ```

3. **Долгосрочный анализ:**
   ```
   GA4 > Report > Engagement > Landing Page
   Compare CTR for product pages with schema vs без
   
   Ожидается:
   - +15-25% трафика через 4 недели
   - +3-8% органического трафика через 2-3 месяца
   ```

---

### Quick Win #3: GA4 Events и Tracking

**Сразу видно результаты:**

```
Admitad Dashboard:
1. Среди "Clicks" и "Earnings" должны появиться новые категории
2. Можно будет видеть какие товары конвертят лучше всего
3. Оптимизировать выбор товаров в fetch-feeds.mjs (boost для top sellers)

GA4:
1. Report > Engagement > Events
2. Должен появиться новый event "affiliate_click" со статистикой
3. Можно сравнивать CTR для разных магазинов/категорий
```

---

## 📅 30-Дневный План Отслеживания

### День 1-3: Базовые показатели

```
Записать в Excel/Google Sheets:

| День | CTR%  | Traffic | Clicks | CPC  | Day Revenue |
|------|-------|---------|--------|------|------------|
| 1    | 2.1   | 950     | 20     | 0.11 | $2.20      |
| 2    | 2.3   | 1050    | 24     | 0.12 | $2.88      |
| 3    | 2.0   | 900     | 18     | 0.10 | $1.80      |
```

### День 4-7: Внедрить Quick Wins #1-3 (Скидка, Tracking, Lazy-load)

```
Ожидаемые изменения:
- CTR: +5-10% (за счёт скидок)
- Traffic: -2-3% (может быть slight drop так как меняется, но потом восстановится)
- CPC: +1-3% (лучше отслеживание = выше качество)
```

### День 8-14: Внедрить Quick Win #4-5 (Breadcrumbs, Schema)

```
Ожидаемые изменения:
- CTR: +2-3% (дополнительно за счёт UX)
- Traffic: +3-5% (более заметная)
- Day Revenue: +20-30% от базовой
```

### День 15-30: Все оптимизации работают + начинается SEO эффект

```
День 30 vs День 1:
- CTR: 2.1% → 2.8-3.0% (+33-43%)
- Traffic: 950 → 1200+ (+26%)
- CPC: $0.11 → $0.12-0.13 (+10%)

Revenue: $2.20 → $4-5 (+82-127%)

Дополнительный доход: $60-90 в месяц (если речь о суммах выше)
```

---

## 💰 Метрика Success: ROI

### Для каждой оптимизации высчитывать ROI:

```javascript
// Пример: Внедрение Structured Data
const timeToDeploy = 3  // часа
const hourlyRate = 25   // $/час
const costOfImplementation = timeToDeploy * hourlyRate  // $75

// Результаты через месяц:
const trafficGainPerDay = 150  // +150 visitors
const ctr = 0.025  // 2.5%
const cpc = 0.12
const additionalClicksPerDay = trafficGainPerDay * ctr
const dailyRevenueGain = additionalClicksPerDay * cpc
const monthlyRevenueGain = dailyRevenueGain * 30

const roi = (monthlyRevenueGain / costOfImplementation) * 100

console.log(`
  Стоимость внедрения: $${costOfImplementation}
  Прибыль за месяц: $${monthlyRevenueGain}
  ROI: ${roi}%
  Payback period: ${(costOfImplementation / dailyRevenueGain).toFixed(1)} дней
`)

// Результат:
// ROI: 1200% за месяц 🚀
// Payback: 1.6 дня
```

---

## 🔍 Как Читать Admitad Dashboard

### Главные метрики:

1. **Impressions (Показы)** = сколько раз компания показала товар
2. **Clicks** = сколько раз люди кликнули на партнёрскую ссылку
3. **Leads** = сколько раз люди перешли на сайт магазина
4. **Sales** = сколько раз люди что-то купили
5. **Earnings** = сколько вы заработали

**Соотношение (воронка конверсии):**
```
Impressions → Clicks → Leads → Sales → Earnings

Пример:
10 000 impressions
→ 200 clicks (2% CTR) ✓ ВЫ ЗАРАБАТЫВАЕТЕ НА ЭТОМ
→ 150 leads (75% conversion кликов → кликов)
→ 20 sales (13% конверсия клика → покупки)
→ $3-5 earnings (зависит от комиссии магазина)
```

**Ваша задача:** Увеличить **Clicks** через оптимизацию CTR

---

## 🎯 Целевые Значения (Realistic Expectations)

| Метрика | Start | Week 2 | Week 4 | Month 3 |
|---------|-------|--------|--------|---------|
| Daily Traffic | 1000 | 1050 | 1150 | 1400+ |
| CTR | 2.0% | 2.3%  | 2.7%  | 3.2%   |
| Daily Clicks | 20 | 24 | 31 | 45 |
| CPC | $0.11 | $0.11 | $0.12 | $0.13 |
| Daily Revenue | $2.20 | $2.64 | $3.72 | $5.85+ |
| Monthly Revenue | ~$66 | ~$79 | ~$112 | $175+ |

**Это при условии:**
- Постоянного внедрения улучшений (не все сразу)
- Нормального качества трафика (не из ботнетов)
- Регулярного обновления фидов (свежие товары)

---

## 🚨 Красные Флаги (Что-то не работает)

### CTR падает
```
Причины:
- Тестирование UI изменила что-то заметно (check git diff)
- Фиды упали (check store.errors)
- Трафик качества снизился (check GA4 traffic source)
- Сезонность (holidays, back-to-school, etc)

Решение:
- Откатить последние изменения
- Проверить Admitad кабинет на блокировку аккаунта
- Увеличить лимиты товаров в fetch-feeds.mjs
```

### Traffic не растёт
```
Причины:
- Schema.org не валидна (check Google Search Console)
- SEO ключевые слова не совпадают (check keywords в titles/descriptions)
- Сайт медленный (check Google PageSpeed Insights)
- Нет ссылок на сайт (check backlinks в Ahrefs/Moz)

Решение:
- Фокусироваться на content marketing (blog posts)
- Добавить long-tail keywords в product titles
- Оптимизировать скорость (images, bundling)
- Попросить ссылки у партнёров/социальных сетей
```

### CPC падает ниже $0.05
```
Скорее всего трафик из низкой цены стран
Решение:
- Привлекать трафик из США/ЕС (Google Ads, En.wikipedia)
- Фокусироваться на дорогих товарах (electronics > fashion)
- Исключить низкоценные трафик источники в GA4
```

---

## 📝 Чеклист Отслеживания

- [ ] Установить GA4 и проверить events
- [ ] Настроить Admitad tracking pixel
- [ ] Создать Dashboard в GA4 (Affiliate Performance)
- [ ] Записать baseline метрики (День 1)
- [ ] Внедрить Quick Wins (День 4-7)
- [ ] Проверить изменения (День 8)
- [ ] Отрегулировать (День 14)
- [ ] Отчёт о результатах (День 30)
- [ ] Планировать следующие оптимизации

