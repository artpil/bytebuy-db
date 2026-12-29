#!/usr/bin/env bash
set -e

# ===== НАСТРОЙКИ =====
SOURCE_DIR="$(pwd)"             # папка 1 — D:\wamp\www\ecnal\myprj\bytebuy (запускать скрипт отсюда)
DEPLOY_DIR="../bytebuy.git"     # папка 2 — D:\wamp\www\ecnal\myprj\bytebuy.git (соседняя папка)

# Тот же deploy.sh, но БЕЗ шага fetch-feeds.mjs — используется, когда
# products.json уже свежий (например, недавно гоняли полный deploy.sh)
# и нужно просто задеплоить изменения в коде/дизайне без похода к Admitad.

echo "🏗️  1/6 — Собираю проект (vite build)..."
npm run build

echo ""
echo "🛍️  2/6 — Генерирую Pinterest и Facebook feed-файлы..."
npm run export:pinterest-feed
npm run export:pinterest-articles
npm run export:facebook-feed

echo ""
echo "📄 3/6 — Пререндер страниц товаров (SEO/OG-теги)..."
GENERATE_PRODUCT_OG_IMAGES=1 OG_CONCURRENCY=12 node scripts/prerender.mjs

echo ""
echo "📰 4/6 — Генерирую Pinterest RSS для автопостинга блога..."
npm run export:pinterest-rss
npm run export:facebook-rss

echo ""
echo "📦 5/6 — Копирую dist и Pinterest feed-файлы в $DEPLOY_DIR..."
if command -v rsync >/dev/null 2>&1; then
  rsync -a --delete --exclude='.git' "$SOURCE_DIR/dist/" "$DEPLOY_DIR/"
elif command -v robocopy >/dev/null 2>&1; then
  set +e
  MSYS_NO_PATHCONV=1 robocopy "$(cygpath -w "$SOURCE_DIR/dist")" "$(cygpath -w "$DEPLOY_DIR")" /MIR /XD .git /NFL /NDL /NJH /NJS
  rc=$?
  set -e

  if [ $rc -ge 8 ]; then
    echo "❌ robocopy завершился с ошибкой (код $rc)"
    exit 1
  fi
else
  echo "❌ Не найден ни rsync, ни robocopy. Установите rsync через 'pacman -S rsync' (Git Bash/MSYS2) или скопируйте dist вручную."
  exit 1
fi

cp "pinterest-feed.CSV" "$DEPLOY_DIR/"
cp "pinterest-articles.csv" "$DEPLOY_DIR/"
cp "facebook-feed.csv" "$DEPLOY_DIR/"
rm -rf "$DEPLOY_DIR/pinterest-articles"
cp -R "pinterest-articles" "$DEPLOY_DIR/"

echo ""
echo "🚀 6/6 — Коммичу и пушу..."
cd "$DEPLOY_DIR"
git add -A
git commit -m "deploy: $(date '+%Y-%m-%d %H:%M') [no feed update]" || { echo "Нечего коммитить, изменений нет"; exit 0; }
git push

echo ""
echo "✅ Готово! Сайт обновлён (products.json не трогали)."
