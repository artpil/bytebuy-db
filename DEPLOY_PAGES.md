# Deploy to GitHub Pages

This project deploys `dist/` to GitHub Pages using GitHub Actions (`.github/workflows/deploy-pages.yml`).

## What the workflow does

1. Installs dependencies (`npm ci`)
2. Refreshes feed cache (`node scripts/fetch-feeds.mjs`)
3. Builds app (`npm run build`)
4. Prerenders product/blog pages (`node scripts/prerender.mjs`)
5. Exports Pinterest feed CSV (`npm run export:pinterest-feed` in the local deploy scripts)
6. Exports Pinterest blog RSS (`npm run export:pinterest-rss`)
7. Exports Facebook feed CSV (`npm run export:facebook-feed`)
8. Exports Facebook blog RSS (`npm run export:facebook-rss`)
9. Uploads `dist/` as Pages artifact
10. Deploys artifact to GitHub Pages

This artifact-based deploy avoids growing `gh-pages` commit history.

> Note: `deploy.sh` and `deploy-push.sh` also generate `pinterest-feed.CSV`, `pinterest-articles.csv`, the per-article `pinterest-articles/` folder, `facebook-feed.csv`, and blog RSS files automatically before copying the build output to the deploy repository.

Pinterest per-article CSV URL pattern after deploy:

- `https://bytebuy.store/pinterest-articles/{article-slug}.csv`

Pinterest auto-publish RSS URLs after deploy:

- `https://bytebuy.store/pinterest-blog-rss.xml`
- `https://bytebuy.store/pinterest-blog-rss/{article-slug}/pinterest-blog-rss.xml`

Facebook catalog feed URL after deploy:

- `https://bytebuy.store/facebook-feed.csv`

Facebook blog RSS URL after deploy:

- `https://bytebuy.store/facebook-blog-rss.xml`

## Local production build

```bash
npm run build:prod
```

## Required repository settings

- `Settings -> Pages -> Build and deployment -> Source: GitHub Actions`
- Keep `public/CNAME` with your custom domain (`bytebuy.store`)

## OG product images

`prerender.mjs` generates product share images at:

- `dist/og/products/{product-id}.jpg` (1200x630)

These images are used in `og:image` to avoid Facebook top/bottom cropping.

