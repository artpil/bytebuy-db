/**
 * scripts/export-pinterest-articles.mjs
 *
 * Generates pinterest-articles.csv for bulk pin creation in Pinterest Business.
 *
 * Column order matches the official Pinterest bulk-upload template:
 *   Title, Media URL, Pinterest board, Description, Link, Publish date
 *
 * Template source: https://pinsmachine.com/pinterest-bulk-upload-template.csv
 *
 * Usage:
 *   node scripts/export-pinterest-articles.mjs
 *   PINTEREST_BOARD="My Board" node scripts/export-pinterest-articles.mjs
 *   npm run export:pinterest-articles
 *
 * Output: pinterest-articles.csv
 */

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname  = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const inputPath  = path.join(projectRoot, 'public', 'articles', 'index.json');
const outputPath = path.join(projectRoot, 'pinterest-articles.csv');
const perArticleRootDir = path.join(projectRoot, 'pinterest-articles');
const perArticleDistDir = path.join(projectRoot, 'dist', 'pinterest-articles');

const SITE_URL = 'https://bytebuy.store';

// Name of an EXISTING board in your Pinterest account (case-sensitive, exact match)
// Override: PINTEREST_BOARD="My Board Name" npm run export:pinterest-articles
const BOARD_NAME = process.env.PINTEREST_BOARD || 'ByteBuy Blog';

// Exact column names from Pinterest template
const CSV_HEADERS = [
  'Title',
  'Media URL',
  'Pinterest board',
  'Description',
  'Link',
  'Publish date',
];

function normalizeText(value) {
  return String(value ?? '')
    .replace(/\r?\n|\r/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// All values are quoted — matching the template style
function csvQuote(value) {
  const text = normalizeText(value);
  return `"${text.replaceAll('"', '""')}"`;
}

/** Format date as "YYYY-MM-DD HH:MM:SS" (Pinterest Publish date format) */
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} 10:00:00`;
}

function sanitizeFilename(value) {
  return String(value || 'article').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function buildRow(article) {
  const title      = normalizeText(article.title).slice(0, 100);
  const hasFeaturedImage = Boolean(article.featuredImage)
  const mediaUrl = !hasFeaturedImage
    ? ''
    : article.featuredImage.startsWith('http')
      ? article.featuredImage
      : `${SITE_URL}${article.featuredImage}`;
  const board      = BOARD_NAME;
  const description = normalizeText(article.metaDescription || article.title).slice(0, 500);
  const link       = `${SITE_URL}/blog/${article.slug}/`;
  const publishDate = formatDate(article.date);

  return [title, mediaUrl, board, description, link, publishDate]
    .map(csvQuote)
    .join(',');
}

function isValid(article) {
  if (!article.slug) return false;
  if (!normalizeText(article.title)) return false;
  if (!article.featuredImage) return false;
  return true;
}

async function main() {
  const raw = await readFile(inputPath, 'utf8');
  const articles = JSON.parse(raw);

  if (!Array.isArray(articles) || articles.length === 0) {
    throw new Error('No articles found in public/articles/index.json');
  }

  const valid = articles.filter(isValid);
  const skipped = articles.length - valid.length;
  if (skipped > 0) {
    console.warn(`Skipped ${skipped} articles (missing slug/title/image)`);
  }

  await rm(perArticleRootDir, { recursive: true, force: true });
  await rm(perArticleDistDir, { recursive: true, force: true });
  await mkdir(perArticleRootDir, { recursive: true });
  await mkdir(perArticleDistDir, { recursive: true });

  // LF line endings (as in original template), no BOM
  const lines = [CSV_HEADERS.join(','), ...valid.map(buildRow)];
  const csv   = lines.join('\n') + '\n';

  await writeFile(outputPath, csv, 'utf8');

  for (const article of valid) {
    const fileName = `${sanitizeFilename(article.slug)}.csv`;
    const singleCsv = `${CSV_HEADERS.join(',')}\n${buildRow(article)}\n`;
    await writeFile(path.join(perArticleRootDir, fileName), singleCsv, 'utf8');
    await writeFile(path.join(perArticleDistDir, fileName), singleCsv, 'utf8');
  }

  console.log(`Wrote ${valid.length} article pins -> ${path.relative(projectRoot, outputPath)}`);
  console.log(`Wrote ${valid.length} per-article CSV files -> ${path.relative(projectRoot, perArticleDistDir)}`);
  console.log(`Board: "${BOARD_NAME}"`);
  console.log('NOTE: The board must already exist in your Pinterest account (exact name, case-sensitive).');
}

main().catch((error) => {
  console.error('Failed to generate Pinterest articles CSV');
  console.error(error);
  process.exitCode = 1;
});
