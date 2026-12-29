import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const articlesPath = path.join(projectRoot, 'public', 'articles', 'index.json');
const distDir = path.join(projectRoot, 'dist');
const masterOutputPath = path.join(distDir, 'pinterest-blog-rss.xml');
const rssRootDir = path.join(distDir, 'pinterest-blog-rss');

const SITE_URL = 'https://bytebuy.store';
const FEED_TITLE = 'ByteBuy Blog';
const FEED_DESCRIPTION = 'ByteBuy product reviews and buying guides';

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
  if (Number.isNaN(d.getTime())) return new Date().toUTCString();
  return d.toUTCString();
}

function sanitizePathSegment(value) {
  return String(value || 'article').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function buildItem(article) {
  const title = escapeXml(article.title || 'ByteBuy article');
  const slug = String(article.slug || '').trim();
  const link = `${SITE_URL}/blog/${slug}/`;
  const description = escapeXml(article.metaDescription || article.title || '');
  const pubDate = toRfc2822(article.date);
  const imageUrl = absoluteUrl(article.featuredImage || '');

  const mediaTag = imageUrl
    ? `\n    <media:content medium="image" url="${escapeXml(imageUrl)}" />`
    : '';

  return `  <item>\n    <title>${title}</title>\n    <link>${escapeXml(link)}</link>\n    <guid isPermaLink="true">${escapeXml(link)}</guid>\n    <description>${description}</description>\n    <pubDate>${escapeXml(pubDate)}</pubDate>${mediaTag}\n  </item>`;
}

function isValidArticle(article) {
  return Boolean(article && article.slug && article.title);
}

function buildRssXml({ title, description, link, items, lastBuildDate = new Date().toUTCString() }) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">\n<channel>\n  <title>${escapeXml(title)}</title>\n  <link>${escapeXml(link)}</link>\n  <description>${escapeXml(description)}</description>\n  <language>en-US</language>\n  <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>\n${items}\n</channel>\n</rss>\n`;
}

async function main() {
  const raw = await readFile(articlesPath, 'utf8');
  const articles = JSON.parse(raw);

  if (!Array.isArray(articles) || articles.length === 0) {
    throw new Error('No articles found in public/articles/index.json');
  }

  const validArticles = articles
    .filter(isValidArticle)
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

  await mkdir(distDir, { recursive: true });
  await rm(rssRootDir, { recursive: true, force: true });
  await mkdir(rssRootDir, { recursive: true });

  const masterFeed = buildRssXml({
    title: FEED_TITLE,
    description: FEED_DESCRIPTION,
    link: `${SITE_URL}/blog/`,
    items: validArticles.map(buildItem).join('\n'),
  });
  await writeFile(masterOutputPath, masterFeed, 'utf8');

  for (const article of validArticles) {
    const articleDir = path.join(rssRootDir, sanitizePathSegment(article.slug));
    await mkdir(articleDir, { recursive: true });

    const articleFeed = buildRssXml({
      title: `${FEED_TITLE}: ${article.title}`,
      description: article.metaDescription || article.title || FEED_DESCRIPTION,
      link: `${SITE_URL}/blog/${article.slug}/`,
      items: buildItem(article),
      lastBuildDate: toRfc2822(article.date),
    });

    await writeFile(path.join(articleDir, 'pinterest-blog-rss.xml'), articleFeed, 'utf8');
  }

  console.log(`Wrote ${validArticles.length} articles to ${path.relative(projectRoot, masterOutputPath)}`);
  console.log(`Wrote ${validArticles.length} per-article RSS files to ${path.relative(projectRoot, rssRootDir)}`);
  console.log(`Master RSS URL after deploy: ${SITE_URL}/pinterest-blog-rss.xml`);
  console.log(`Per-article RSS URL pattern: ${SITE_URL}/pinterest-blog-rss/{slug}/pinterest-blog-rss.xml`);
}

main().catch((error) => {
  console.error('Failed to generate Pinterest blog RSS feed');
  console.error(error);
  process.exitCode = 1;
});
