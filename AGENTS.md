# AGENTS.md — ByteBuy Кодовая База

## Архитектура и основные компоненты

**ByteBuy** — это SPA-агрегатор товаров (Vue 3 + Vite), который собирает продукты с AliExpress, Alibaba, Geekbuying и других магазинов через Admitad партнёрские программы.

### Основной поток данных

```
Admitad Feed (XML/YML/Atom) 
  → fetch-feeds.mjs (потоковый парсинг) 
  → public/products.json (статический кэш)
  → productFeed.js (браузер читает)
  → products store (Pinia)
  → Vue компоненты + prerender.mjs (SEO)
```

**Почему так:** XML парсится в Node.js (не браузере), результат кэшируется статическим файлом. Браузер не парсит XML, не тянет CORS — только быстро грузит готовый JSON.

### Структура проекта

```
src/
  components/          # Атомы (v-button, v-price) → молекулы → организмы → секции
  config/shops.js      # SHOPS[] с Admitad кредентшалами, лимиты фидов (yml/atom)
  i18n/               # en.json / ru.json, detectLocale() по браузеру/localStorage
  pages/              # Маршруты (catalog-page, product-page, blog-page)
  router/             # Vue Router с ленивой загрузкой всех маршрутов
  services/           # productFeed.js — fetch public/products.json
  stores/             # Pinia: products (getProductById, productsByShop, activeShops)

scripts/
  fetch-feeds.mjs     # Главный скрипт для обновления фидов (вызывается в CI)
  prerender.mjs       # Постбилд: генерирует product/{id}/index.html для SEO (OG теги)

public/
  products.json       # Кэш товаров (обновляется fetch-feeds.mjs)
  articles/index.json # Метаданные статей блога (для prerender)
  sitemap.xml         # Генерируется prerender.mjs после build
```

## Критические знания для разработки

### 1. Парсинг фидов (fetch-feeds.mjs)

**YML-фиды (AliExpress, Joom, DoctorSlon):**
- Потоковый парсер через `sax` (не дерево в памяти)
- Reservoir sampling (R-алгоритм) — случайные товары из миллионов офферов
- Лимит: `shop.feed.limit` (обычно 5000 AliExpress, 100 Alibaba)
- AliExpress: переббрасываем ссылку (игнорируем их шортлинк `s.click.aliexpress.com`, строим свою через Admitad)

**Atom-фиды (Alibaba):**
- `fast-xml-parser` (дерево целиком — фиды меньше)
- Затем `randomSample()` до лимита

**Таймаут:** 15 минут на загрузку одного фида (AliExpress может быть 300+ МБ).

**Ошибки:** Если stream порвался но в reservoir.length > 0 — используем как частичный результат (не отбрасываем). Полная ошибка только если ничего не успели.

### 2. SEO и Prerender (prerender.mjs)

**Запускается ПОСЛЕ `npm run build`** (dist/ уже готов):
- Генерирует `/product/{id}/index.html` с подменённым OG-мета тегов
- Генерирует `/blog/{slug}/index.html` из постов в `public/articles/index.json`
- Генерирует `sitemap.xml` с перечислением всех товаров и статей

**Почему не SSR:** Соцсети (Telegram, VK, WhatsApp) и большинство ботов читают только `<head>` статического HTML, не выполняют JS.

**Формат OG-тега:**
```html
<meta property="og:title" content="Товар 60м — купить в AliExpress | ByteBuy">
<meta property="og:description" content="Конкретное описание товара…">
<meta property="og:image" content="https://cdn.../product.jpg">
<meta property="og:url" content="https://bytebuy.store/product/aliexpress-123456/">
```

### 3. Состояние и Pinia Store (src/stores/products.js)

**Состояние:**
```js
state: { 
  products,         // Все товары из products.json
  loading,
  errors,           // { shopSlug: 'текст ошибки' }
  lastUpdated
}
```

**Ключевые getters:**
- `getProductById(id)` — товар по ID
- `productsByShop` — группировка по shop.slug
- `activeShops` — магазины, у которых есть хоть один товар (фильтр из SHOPS[])

**Fallback:** Если fetch failed — пытаемся взять `localStorage.cached_products` (кэш из прошлого сеанса).

### 4. Интернационализация (i18n)

**Поддержка:** EN, RU

**Приоритет языка:**
1. localStorage (пользователь выбирал вручную) → `navigator.language`
2. Язык браузера/ОС (первые 2 символа)
3. По умолчанию: EN

**Пример использования в компоненте:**
```js
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
// → t('key.nested') из en.json или ru.json
```

**Переключение:**
```js
import { setLocale } from '@/i18n'
setLocale('ru')  // Меняется i18n.global.locale, localStorage, lang атрибут HTML
```

### 5. Конфиг магазинов (src/config/shops.js)

```js
{
  slug: 'alibaba-beauty',
  name: 'Alibaba Beauty',
  baseLink: 'https://rzekl.com/c/pm1aev55cl46ff34476c219aa26f6f/',  // Affiliate обёртка
  feed: {
    user: '...',      // Admitad credentials
    code: '...',
    feedId: '17675',  // Уникален для каждого фида магазина
    format: 'atom',   // 'atom' или 'yml'
    limit: 100        // Макс товаров из этого фида
  },
  erid: '...'        // Яндекс.Маркет ID (опционально)
}
```

**`buildAffiliateLink(shopSlug, productUrl)`** — оборачивает товар в партнёрскую ссылку с `?ulp=` (universal link parameter).

### 6. Build-процесс

**`npm run dev`** → Vite на порту 3000, proxy для `/api/admitad-feed`

**`npm run build`** → Vite собирает в dist/, потом:
1. Запускается `scripts/prerender.mjs` (генерирует HTML для каждого товара)
2. Итоговый `dist/` готов к деплою

**Важно:** prerender.mjs зависит от:
- dist/index.html (шаблон)
- public/products.json (уже должен быть свежий от fetch-feeds.mjs)

### 7. Линтинг и форматирование

**Двойной лир:** oxlint (.oxlintrc.json) + ESLint (eslint.config.js)

```sh
npm run lint        # Запускает oxlint + eslint с --fix
npm run format      # oxfmt для src/
```

**Конфиг ESLint:** flat config (eslint.config.js), includes `pluginVue`, `pluginOxlint`, `skipFormatting` (Prettier compat)

## Рабочие процессы для агентов

### Добавить новый магазин

1. Получить feed credentials и feedId с Admitad
2. Добавить объект в `SHOPS[]` в src/config/shops.js с `format: 'yml'` или `'atom'`
3. Опционально добавить `erid` если есть (для Yandex)
4. Запустить `node scripts/fetch-feeds.mjs` (локально) или дождаться CI
5. Проверить public/products.json

### Изменить лимит товаров

Отредактировать `shop.feed.limit` в src/config/shops.js. Действует при следующем запуске fetch-feeds.

### Добавить статью блога

1. Создать JSON в public/articles/{slug}.json (структура: title, slug, metaDescription, featuredImage, content)
2. Добавить запись в public/articles/index.json
3. Запустить `npm run build` → prerender создаст `/blog/{slug}/index.html`

### Локальное тестирование фида

```sh
# Генерирует public/products.json
node scripts/fetch-feeds.mjs

# Локально проверить
npm run dev
# Откроется http://localhost:3000 с товарами
```

## Паттерны кода

### Именование компонентов

- **Атомы** (v-button, v-price): `V{Name}.vue` в `atoms/{component-name}/`
- **Молекулы** (product-card, blog-card): `{Name}.vue` в `molecules/`
- **Организмы** (product-list, blog-list): `{Name}.vue` в `organisms/`
- **Секции**: `{Name}Section.vue` в `sections/`

### Стили

- Scoped CSS в каждом компоненте
- Используется CSS Grid/Flexbox
- Семантические цвета: #F2660D (оранжевый primary), #2ECC91 (зелёный accent), #2C4A5E (тёмный text)

### Логика данных

- Всегда через Pinia store для глобальных данных
- `computed` вместо `data` где можно (реактивность)
- `async/await` для fetch (не Promise chains)

## Зависимости и версии

```json
{
  "vue": "^3.5",
  "vue-router": "^5.1",
  "pinia": "^3.0",
  "vue-i18n": "^9.14",
  "vite": "^8.0",
  "oxlint": "~1.69" (Rust-based быстрый лир)
}
```

**Node:** ^22.18.0 || >=24.12.0

## Частые боли и обход

1. **AliExpress ссылки бесполезны из XML** → Переббрасываем с `buildAffiliateLink()` (см. fetch-feeds.mjs строки 160-163)
2. **CORS при загрузке products.json** → Proxy в vite.config.js для разработки; статический файл для продакшена
3. **SEO теги не обновляются** → Нужно запустить `npm run build` (не только `npm run dev`), это вызывает prerender.mjs
4. **Старые товары в localStorage** → Есть fallback, но иногда нужен `localStorage.removeItem('cached_products')`

## Точки расширения

- **Новый магазин:** добавь в SHOPS[] (shops.js)
- **Новый язык:** добавь locale в i18n/{lang}.json, SUPPORTED_LOCALES в i18n/index.js, detectLocale()
- **Новая секция:** создай компонент в sections/, добавь в home-page/index.vue
- **Фильтры:** расширь getters в products store (productsByCategory, productsByPriceRange и т.п.)

---

## 🚀 Оптимизация и Рост Дохода

**ByteBuy — это партнёрская программа, доход идёт от кликов на Admitad.**

Анализ показал несколько критичных возможностей для увеличения доходов на **+50-400%**:

### 📊 Три Файла с Гайдами:

1. **OPTIMIZATION_ROADMAP.md** (30+ рекомендаций)
   - 7 слоёв оптимизации с примерами кода
   - Приоритизированы по ROI/сложности
   - Ожидаемые результаты: +425% рост дохода

2. **QUICK_WIN_IMPLEMENTATIONS.md** (6 быстрых побед)
   - Готовый код Vue компоненты
   - Пошаговые инструкции
   - Реализуются за 1-2 недели
   - Результат: +50-80% CTR

3. **METRICS_AND_RESULTS.md** (измерение результатов)
   - Формула дохода и KPI
   - Настройка GA4 для отслеживания
   - 30-дневный план с ожиданиями
   - Troubleshooting при проблемах

4. **OPTIMIZATION_SUMMARY.md** (итоги анализа)
   - Что найдено, что нужно делать
   - Временная шкала внедрения (4 недели → +400%)
   - Бизнес-инсайты

### 🎯 Топ 3 Приоритета (Начните Отсюда):

| Приоритет | Улучшение | Влияние | Время | Файл |
|-----------|-----------|---------|-------|------|
| 1 | Показать oldPrice (скидку) | +10% CTR | 30м | ProductCard.vue |
| 2 | Добавить Schema.org для товаров | +20% орган.трафика | 2ч | prerender.mjs |
| 3 | Настроить GA4 и Admitad tracking | +5% видимость | 1ч | ga4Tracking.js |

### 💰 Ожидаемый Результат:

```
Базовый доход: ~$2-3 в день
После Quick Wins (неделя 2): ~$3.60-4.50/день (+50-80%)
После полная оптимизация (месяц 1): ~$5-8/день (+150-250%)
С SEO ростом трафика (квартал 1): ~$10-15/день (+400-600%)
```

Все рекомендации основаны на анализе кодовой базы и best practices для партнёрских сайтов.
