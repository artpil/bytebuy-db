# Admitad Tracking Pixel Setup

## Что добавлено

ByteBuy теперь поддерживает легковесный Admitad pixel helper в `src/services/admitadTracking.js`.

Он отправляет image-beacon запрос при клике на партнёрскую кнопку и не блокирует рендер страницы.

## Как включить

Добавьте в `.env.local` или в CI secrets:

```bash
VITE_ADMITAD_PIXEL_ENABLED=1
VITE_ADMITAD_PIXEL_URL=https://YOUR-ADMITAD-PIXEL-ENDPOINT.example/pixel
VITE_ADMITAD_PIXEL_ID=YOUR_PIXEL_ID
```

### Что важно

- `VITE_ADMITAD_PIXEL_URL` — обязательный URL пикселя, который выдаёт Admitad.
- `VITE_ADMITAD_PIXEL_ID` — опционально, добавляется в query string как `pixel_id`.
- Если переменные не заданы, пиксель просто не отправляется.

## Где срабатывает

- `src/components/molecules/product-card/ProductCard.vue` — клик по кнопке "Купить"
- `src/pages/product-page/index.vue` — клик по кнопке покупки на странице товара

## Как проверить

1. Откройте DevTools → Network.
2. Нажмите кнопку покупки.
3. Проверьте, что появился запрос к `VITE_ADMITAD_PIXEL_URL`.

## Локальная проверка

```bash
npm run build
```

Если пиксель не настроен, сборка всё равно пройдёт — сервис просто не будет отправлять запросы.

