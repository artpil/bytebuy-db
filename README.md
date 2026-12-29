# bytebuy

This template should help get you started developing with Vue 3 in Vite.

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Recommended Browser Setup

- Chromium-based browsers (Chrome, Edge, Brave, etc.):
  - [Vue.js devtools](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd)
  - [Turn on Custom Object Formatter in Chrome DevTools](http://bit.ly/object-formatters)
- Firefox:
  - [Vue.js devtools](https://addons.mozilla.org/en-US/firefox/addon/vue-js-devtools/)
  - [Turn on Custom Object Formatter in Firefox DevTools](https://fxdx.dev/firefox-devtools-custom-object-formatters/)

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Compile and Minify for Production

```sh
npm run build
```

### Export Pinterest feed CSV

```sh
npm run export:pinterest-feed
```

This generates `pinterest-feed.CSV` from `public/products.json`. It is also run automatically by `deploy.sh` and `deploy-push.sh` before the deploy copy step.

### Export Pinterest article CSV files

```sh
npm run export:pinterest-articles
```

This generates:
- `pinterest-articles.csv` — one combined file for all blog articles
- `pinterest-articles/{slug}.csv` — one CSV per article locally
- `dist/pinterest-articles/{slug}.csv` — public per-article CSV files after deploy

Example public URL after deploy:
`https://bytebuy.store/pinterest-articles/narwal-freo-z10-robot-vacuum-mop-review-2026.csv`

### Export Pinterest blog RSS (auto-publish pins)

```sh
npm run export:pinterest-rss
```

This generates:
- `dist/pinterest-blog-rss.xml` — master feed
- `dist/pinterest-blog-rss/{slug}/pinterest-blog-rss.xml` — one RSS file per article

After deploy, the master feed is available at:
`https://bytebuy.store/pinterest-blog-rss.xml`

Per-article feed URL pattern:
`https://bytebuy.store/pinterest-blog-rss/{slug}/pinterest-blog-rss.xml`

### Export Facebook catalog CSV

```sh
npm run export:facebook-feed
```

This generates `facebook-feed.csv` (project root) and `dist/facebook-feed.csv`.
After deploy, use `https://bytebuy.store/facebook-feed.csv` in Meta Commerce Manager data feed.

### Export Facebook blog RSS

```sh
npm run export:facebook-rss
```

This generates `dist/facebook-blog-rss.xml` from `public/articles/index.json`.
After deploy, new blog articles are available at `https://bytebuy.store/facebook-blog-rss.xml` for auto-publishing tools.
Ready-to-use Make scenario: `MAKE_RSS_TO_FACEBOOK.md`.

### Lint with [ESLint](https://eslint.org/)

```sh
npm run lint
```
