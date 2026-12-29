# Google Analytics 4 Tracking Setup — ByteBuy

Дата: 27 Августа 2026  
Статус: ✅ Настроено и интегрировано

---

## 📊 Что Было Сделано

### 1. Создан GA4 Tracking Сервис
**Файл:** `src/services/ga4Tracking.js`

Функции для отслеживания:
- `initGA4()` — инициализация GA4 при загрузке приложения
- `trackProductView(product, shop)` — просмотр товара
- `trackAffiliateClick(product, shop)` — клик на партнёрскую ссылку ⭐ **ГЛАВНАЯ МЕТРИКА**
- `trackCatalogView()` — просмотр каталога
- `trackSearch(query, results)` — поиск товара
- `trackShopFilter(shop)` — фильтрация по магазину
- `trackLanguageChange(locale)` — смена языка
- `trackFeedError(shop, error)` — ошибки загрузки фидов
- `setUserID(userId)` — установить пользовательский ID

### 2. Интегрирован GA4 Скрипт в index.html
**Файл:** `index.html`

```html
<!-- Google Analytics 4 -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-XXXXXXXXXX', {...});
</script>
```

⚠️ **ВАЖНО:** Замените `G-XXXXXXXXXX` на ваш реальный GA4 ID!

### 3. Отслеживание в Компонентах

#### ProductCard.vue
```javascript
import { trackProductView, trackAffiliateClick } from '@/services/ga4Tracking'

onMounted(() => {
  trackProductView(product, shop)  // При открытии карточки
})

const handleBuyClick = () => {
  trackAffiliateClick(product, shop)  // При клике на "Купить"
}
```

#### product-page/index.vue
```javascript
onMounted(() => {
  trackProductView(product, source)  // При открытии страницы товара
})

const handleBuyClick = () => {
  trackAffiliateClick(product, source)  // При клике "Купить"
}
```

#### catalog-page/index.vue
```javascript
onMounted(() => {
  trackCatalogView()  // При открытии каталога
  if (searchQuery) {
    trackSearch(query, results)
  }
})

watch(() => selectedCategory, (cat) => {
  trackShopFilter(`Category: ${cat}`)  // При фильтре
})
```

#### i18n/index.js
```javascript
export function setLocale(locale) {
  // ...
  trackLanguageChange(locale)  // При смене языка
}
```

### 4. Инициализация в main.js
```javascript
import { initGA4 } from './services/ga4Tracking'

initGA4()  // При загрузке приложения
```

---

## 🔧 Как Настроить GA4 ID

### Шаг 1: Получить GA4 ID
1. Перейти в Google Analytics (analytics.google.com)
2. Создать или выбрать Property для вашего сайта
3. В левом меню: **Admin** → **Data Streams** → выбрать Web
4. Скопировать **Measurement ID** (формат: G-XXXXXXXXXX)

### Шаг 2: Добавить ID в index.html
```html
<!-- Найти строку: -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>

<!-- Заменить G-XXXXXXXXXX на ваш ID, например: -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ"></script>

<!-- И вторая строка: -->
gtag('config', 'G-XXXXXXXXXX', {

<!-- Заменить на: -->
gtag('config', 'G-ABC123XYZ', {
```

### Шаг 3: Проверить подключение
1. Открыть DevTools (F12)
2. На вкладке Network найти запросы к `google-analytics.com`
3. В консоли должно быть: `✅ Google Analytics 4 initialized`

---

## 📈 Какие Метрики Отслеживаются

### Custom Event: `affiliate_click` ⭐ **САМЫЙ ВАЖНЫЙ**
```
Отправляется когда пользователь кликает на "Купить"

Параметры отправляются:
- product_id: ID товара
- product_name: название товара
- product_price: цена
- shop: магазин (aliexpress, alibaba и т.д.)
- discount_percent: процент скидки если есть
- currency: валюта
```

### Стандартные Events
- `view_item` — просмотр товара
- `view_item_list` — просмотр каталога
- `search` — поиск товара
- `filter` — фильтрация
- `locale_change` — смена языка
- `exception` — ошибки

---

## 📊 Где Смотреть Результаты

### Real-time Dashboard
1. GA4 → **Reports** → **Real-time**
2. Динамический счётчик активных пользователей
3. Видеть кто сейчас на сайте

### Conversions Dashboard
1. GA4 → **Reports** → **Engagement** → **Events**
2. Найти `affiliate_click`
3. Смотреть количество кликов, города, браузеры

### Эффективность по Магазинам
1. GA4 → **Report Builder** → **(создать Custom Report)**
2. Dimensions: **Event custom parameter: shop**
3. Metrics: **Event count**
4. Видеть какие магазины конвертят лучше

---

## 💰 Как Использовать Данные для Оптимизации

### 1. Находить "горячие" товары
```
GA4 → Reports → Engagement → Pages and screens
Найти /product/{id} с максимальным Event count (affiliate_click)
→ Эти товары приносят деньги, дублировать в других магазинах
```

### 2. Видеть где сидят пользователи
```
GA4 → Audience → Demographics
Смотреть страны, браузеры, devices
→ Оптимизировать под них (скорость мобилки и т.д.)
```

### 3. Отслеживать CTR по источникам
```
GA4 → Acquisition → All traffic → Source/medium
Сравнивать Google, Direct, Social
→ Инвестировать в лучшие источники
```

### 4. Видеть поведение на сайте
```
GA4 → Engagement → User journey (Funnel)
Catalog view → Product view → Affiliate click
Смотреть % конверсии на каждом шаге
```

---

## 📚 Примеры Custom Reports

### Report #1: Affiliate Performance
```
Dimensions: Product name, Shop, Date
Metrics: Event count (affiliate_click), Users
Фильтр: Only affiliate_click events
Результат: Видеть ТОП товары и магазины
```

### Report #2: CTR by Shop
```
Dimensions: Shop, Device category
Metrics: Event count (view_item), Event count (affiliate_click), CTR
Вычисляемая метрика: affiliate_click / view_item × 100%
Результат: Какие магазины кликают лучше
```

### Report #3: Traffic Quality
```
Dimensions: Source/medium, Country
Metrics: Users, Affiliate clicks, Revenue (если интегрировать)
Результат: Откуда приходит качественный трафик
```

---

## ⚠️ Важные Моменты

### GA4 ID нужно обновлять в 2 местах:
1. `index.html` — для основного сайта
2. Проверить что он же используется при prerender

### Данные в GA4 появляются с задержкой 24-48 часов
- Real-time видно сразу
- Reports обновляются с задержкой

### Убедитесь что отключили блокировку рекламы:
- AdBlock может блокировать Google Analytics
- Тестировать в Incognito режиме (без расширений)

---

## 🚀 Следующие Шаги

### Сейчас (сегодня)
- [ ] Получить GA4 ID
- [ ] Добавить ID в index.html (2 места)
- [ ] npm run build
- [ ] Проверить что GA инициализируется (Console: ✅ GA4 init)

### Через 24 часа
- [ ] В GA4 появятся первые данные
- [ ] Создать Custom Report для affiliate_click
- [ ] Начать анализировать какие товары конвертят

### Через неделю
- [ ] Выявить ТОП товары и магазины
- [ ] Оптимизировать выбор товаров в фидах
- [ ] Увеличить CTR через UX улучшения

---

## 📞 Troubleshooting

**Q: GA4 не инициализируется**
A: Проверить что GA4 ID правильный, перезагрузить страницу 2-3 раза

**Q: affiliate_click event не появляется в Reports**
A: Ждать 24-48 часов, проверить что кроме первого клика трудно увидеть в Real-time

**Q: Где я вижу доход?**
A: GA4 не показывает доход сам — нужна интеграция с Admitad API для импорта доходов

**Q: Как сравнить CTR на разных страницах?**
A: Custom Report → metric: affiliate_click / view_item, dimension: page path

---

✅ **GA4 Tracking Setup готова к использованию!**

Начните отслеживать affiliate clicks и оптимизируйте доход на основе данных. 🚀

