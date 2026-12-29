import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const articlesPath = path.join(projectRoot, 'public', 'articles', 'index.json');
const distDir = path.join(projectRoot, 'dist');
const outputPath = path.join(distDir, 'facebook-blog-rss.xml');

const SITE_URL = 'https://bytebuy.store';
const FEED_TITLE = 'ByteBuy Blog (Facebook)';
const FEED_DESCRIPTION = 'ByteBuy reviews and buying guides for social publishing';

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function absoluteUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

function toRfc2822(dateStr) {
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
}

function buildItem(article) {
  const slug = String(article.slug || '').trim();
  const link = `${SITE_URL}/blog/${slug}/`;
  const title = escapeXml(article.title || 'ByteBuy article');
  const description = escapeXml(article.metaDescription || article.title || '');
  const pubDate = escapeXml(toRfc2822(article.date));
  const image = absoluteUrl(article.featuredImage || '');

  const media = image
    ? `\n    <media:content medium="image" url="${escapeXml(image)}" />`
    : '';

  return `  <item>
    <title>${title}</title>
    <link>${escapeXml(link)}</link>
    <guid isPermaLink="true">${escapeXml(link)}</guid>
    <description>${description}</description>
    <pubDate>${pubDate}</pubDate>${media}
  </item>`;
}

function isValidArticle(article) {
  return Boolean(article?.slug && article?.title);
}

async function main() {
  const raw = await readFile(articlesPath, 'utf8');
  const articles = JSON.parse(raw);

  if (!Array.isArray(articles) || articles.length === 0) {
    throw new Error('No articles found in public/articles/index.json');
  }

  const valid = articles
    .filter(isValidArticle)
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

  const items = valid.map(buildItem).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
<channel>
  <title>${escapeXml(FEED_TITLE)}</title>
  <link>${SITE_URL}/blog/</link>
  <description>${escapeXml(FEED_DESCRIPTION)}</description>
  <language>en-US</language>
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
</channel>
</rss>
`;

  await mkdir(distDir, { recursive: true });
  await writeFile(outputPath, xml, 'utf8');

  console.log(`Wrote ${valid.length} articles to ${path.relative(projectRoot, outputPath)}`);
  console.log(`Facebook RSS URL after deploy: ${SITE_URL}/facebook-blog-rss.xml`);
}

main().catch((error) => {
  console.error('Failed to generate Facebook blog RSS feed');
  console.error(error);
  process.exitCode = 1;
});

