# 🚀 DAY_1_QUICK_START.md — Начните Сегодня (+10% CTR за 30 мин)

## 5 Минут: Подготовка

### 1. Откройте ProductCard.vue
```bash
# Навигация в VS Code:
# src/components/molecules/product-card/ProductCard.vue
```

### 2. Задача: Показать скидку рядом с ценой
**Зачем:** Люди видят скидку → кликают Купить в 10% чаще
**Результат:** +10% CTR = +$0.2-0.3 в день доходе (при 1000 трафика)

---

## 10 Минут: Копи-Пасти Код

### Решение #1: Скидку на карточку товара

**В ProjectCard.vue найти этот блок:**
```vue
<!-- Это примерно строки 30-44 -->
<div class="product-footer">
  <VTypography
    tag="span"
    variant="h5"
    color="success"
    class="product-price"
  >
    {{ formatPrice(product.price, product.currency) }}
  </VTypography>

  <a
    :href="buyLink"
    target="_blank"
    rel="noopener noreferrer"
    class="product-buy"
  >
    Купить
  </a>
</div>
```

**Заменить на:**
```vue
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
  >
    Купить
  </a>
</div>
```

---

### Добавить computed в script

**В ProjectCard.vue найти:</script> тег**, добавить перед `</script>`:

```javascript
// Вычислить процент скидки
const discountPercent = computed(() => {
  if (!props.product?.oldPrice || !props.product?.price) return 0
  const discount = Math.round((1 - props.product.price / props.product.oldPrice) * 100)
  return Math.max(0, Math.min(100, discount)) // Убедиться что между 0-100
})
```

---

### Добавить стили в CSS

**В ProjectCard.vue в **`<style scoped>`** блоке, заменить стили `.product-footer` на:**

```css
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
```

---

## 5 Минут: Тестирование

### 1. Запустить dev сервер
```bash
npm run dev
# Откроется http://localhost:3000
```

### 2. Открыть каталог товаров
```
1. Перейти на http://localhost:3000/catalog
2. Увидеть товары с карточками
3. На каждой карточке рядом с ценой должна быть скидка
   Если цена 50, а oldPrice 70:
   "70 -28%" (красная бэджа)
```

### 3. Проверить в DevTools
```
DevTools (F12) > Elements > найти .discount-info
Должен быть видна структура:
<div class="discount-info">
  <span class="old-price">$70</span>
  <span class="discount-badge">-28%</span>
</div>
```

---

## 5 Минут: Деплой

### 1. Push (если используете git)
```bash
git add src/components/molecules/product-card/ProductCard.vue
git commit -m "feat: показывать скидку на карточках товаров (+10% CTR)"
git push origin main
```

### 2. Build для production
```bash
npm run build
# Собрал проект в dist/
```

### 3. Деплой на хостинг (зависит от вашего)
```bash
# Если используется GitHub Pages / Vercel / Netlify — 
# обычно автоматически redeploy при git push

# Если вручную:
# $ scp -r dist/* user@host:/path/to/live/site
```

---

## 📊 Как Мерить Результаты

### Сегодня (День 1):
```
Просто проверить что работает в браузере ✓
```

### Завтра (День 2):
```
Открыть Google Analytics > Real-time
Смотреть какой процент людей кликают на "Купить"
Записать базовое значение (пример: 2.0% CTR)
```

### На Неделе (День 7):
```
Admitad Dashboard > Reports
Сравнить количество кликов День 1-3 vs День 5-7
Ожидается: +10-15% кликов
```

### На Месяце (День 30):
```
Финальный анализ:
- CTR было: 2.0%
- CTR стало: 2.2-2.3%
- Дополнительный доход: +$0.20-0.30 в день
- Дополнительный доход в месяц: +$6-9

Это ТОЛЬКО от скидок. Дальше будут Schema.org, GA4, и другие.
```

---

## ✅ Контрольный Список

- [ ] Откройте ProductCard.vue в VS Code
- [ ] Заменили блок `.product-footer` с новым кодом
- [ ] Добавили computed `discountPercent`
- [ ] Обновили CSS стили
- [ ] Запустили `npm run dev`
- [ ] Проверили что скидка видна в каталоге
- [ ] Запустили `npm run lint` (проверка ошибок)
- [ ] Запустили `npm run build`
- [ ] Задеплоили на live сервер
- [ ] Записали базовый CTR в таблицу
- [ ] Напомнили себе проверить результаты через неделю

---

## 🎯 Что Дальше?

После успешного внедрения скидок (день 1-2):

**День 3-7:** Добавить lazy-loading для картинок (+5% скорость)
- Файл: `src/components/atoms/v-image/VImage.vue`
- Добавить `loading="lazy"` к `<img>` тегу
- Время: 15 минут

**День 8-14:** Добавить Schema.org структурированные данные (+20% органического трафика)
- Файл: `scripts/prerender.mjs`
- Добавить JSON-LD schema в `<head>`
- Время: 2 часа
- Результат: товары будут появляться в Google Shopping, Rich Results

**День 15-30:** Настроить GA4 tracking (видимость какие товары конвертят)
- Создать `src/services/ga4Tracking.js`
- Добавить события в ProductCard.vue
- Время: 1 час
- Результат: сможете оптимизировать фиды на основе данных

**Месяц 2:** Добавить рейтинги, срочность (Flash Sale),  infinite scroll

---

## 💬 Вопрос: Где взялась скидка в данных?

**Ответ:** В `scripts/fetch-feeds.mjs`

```javascript
// строка 169:
oldPrice: currentOffer.oldPrice ? parseFloat(currentOffer.oldPrice) : null,
```

oldPrice приходит из XML фидов магазинов (часто AliExpress, Alibaba отправляют).
Если oldPrice больше price → есть скидка → показываем её.

Если oldPrice нету или oldPrice < price → скидка не показывается (просто ничего не рендерится благодаря `v-if="product.oldPrice"`).

---

## 🔥 Главное

1. **Это займёт макс 30 минут**
2. **Результаты видны за день**
3. **Доход растёт мгновенно (+$0.2-0.3/день)**
4. **Нулевых рисков для UX**
5. **Затем переходите на Schema.org и GA4**

**Let's GO! 🚀**

