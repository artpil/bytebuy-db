import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const inputPath = path.join(projectRoot, 'public', 'products.json');
const outputPath = path.join(projectRoot, 'pinterest-feed.CSV');

// Pinterest catalog required + recommended columns (no custom columns allowed)
// https://help.pinterest.com/en/business/article/data-source-ingestion
const CSV_HEADERS = [
  'id',
  'title',
  'description',
  'link',
  'image_link',
  'price',
  'sale_price',
  'availability',
  'condition',
  'brand',
  'google_product_category',
  'product_type',
];

// Pinterest limits
const MAX_TITLE_LEN = 500;
const MAX_DESC_LEN = 10000;

function normalizeText(value) {
  return String(value ?? '')
    .replace(/\r?\n|\r/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function csvEscape(value) {
  const text = normalizeText(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/**
 * Pinterest requires: "X.XX USD" — always 2 decimal places + ISO 4217 currency code.
 * Returns empty string when value is missing/invalid.
 */
function formatMoney(value, currency) {
  if (value === null || value === undefined || value === '') return '';
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return '';
  return `${number.toFixed(2)} ${(currency || 'USD').toUpperCase()}`;
}

/**
 * Pinterest requires a direct product-page URL (no affiliate redirects).
 * Our affiliate links look like:
 *   https://rzekl.com/g/.../?ulp=https%3A%2F%2Fwww.aliexpress.com%2Fitem%2F...
 * We decode the `ulp` query param to get the real product URL.
 * Falls back to the affiliateLink itself if `ulp` is absent.
 */
function extractDirectLink(affiliateLink) {
  if (!affiliateLink) return '';
  try {
    const url = new URL(affiliateLink);
    const ulp = url.searchParams.get('ulp');
    if (ulp) return decodeURIComponent(ulp);
  } catch {
    // malformed URL — fall through
  }
  return affiliateLink;
}

/**
 * Build a meaningful description that is different from the title.
 * Pinterest penalises identical title/description (thin content).
 */
function buildDescription(product) {
  const raw = normalizeText(product.description || '');
  const title = normalizeText(product.title || '');
  // If description is empty or a near-copy of the title, enrich it
  if (!raw || raw === title) {
    const parts = [];
    if (product.vendor) parts.push(`Brand: ${product.vendor}.`);
    if (product.category) parts.push(`Category: ${product.category}.`);
    if (product.price) parts.push(`Price: ${formatMoney(product.price, product.currency)}.`);
    return parts.length ? parts.join(' ') : title;
  }
  return raw.slice(0, MAX_DESC_LEN);
}

function buildRow(product) {
  const hasDiscount =
    Number.isFinite(Number(product.oldPrice)) &&
    Number(product.oldPrice) > Number(product.price);
  const regularPrice = hasDiscount ? Number(product.oldPrice) : Number(product.price);
  const salePrice = hasDiscount ? Number(product.price) : null;

  const directLink = extractDirectLink(product.affiliateLink);
  const title = normalizeText(product.title || '').slice(0, MAX_TITLE_LEN);
  const description = buildDescription(product).slice(0, MAX_DESC_LEN);

  return [
    product.id,
    title,
    description,
    directLink,
    product.image,
    formatMoney(regularPrice, product.currency),
    formatMoney(salePrice, product.currency),
    'in stock',
    'new',
    product.vendor || '',
    product.category || '',
    product.category || '',
  ]
    .map(csvEscape)
    .join(',');
}

/** Validate that a row has all Pinterest required fields. */
function isValid(product) {
  if (!product.id) return false;
  if (!normalizeText(product.title)) return false;
  if (!product.affiliateLink) return false;
  if (!product.image || !product.image.startsWith('http')) return false;
  const price = Number(product.price);
  if (!Number.isFinite(price) || price <= 0) return false;
  return true;
}

async function main() {
  const raw = await readFile(inputPath, 'utf8');
  const { products } = JSON.parse(raw);

  if (!Array.isArray(products) || products.length === 0) {
    throw new Error('No products found in public/products.json');
  }

  const valid = products.filter(isValid);
  const skipped = products.length - valid.length;
  if (skipped > 0) {
    console.warn(`Skipped ${skipped} invalid products (missing required fields)`);
  }

  const lines = [CSV_HEADERS.join(','), ...valid.map(buildRow)];
  // No BOM — Pinterest CSV parser misreads the first header if BOM is present
  const csv = `${lines.join('\n')}\n`;

  await writeFile(outputPath, csv, 'utf8');
  console.log(`Wrote ${valid.length} rows to ${path.relative(projectRoot, outputPath)}`);
}

main().catch((error) => {
  console.error('Failed to generate Pinterest feed CSV');
  console.error(error);
  process.exitCode = 1;
});
