import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const inputPath = path.join(projectRoot, 'public', 'products.json');
const rootOutputPath = path.join(projectRoot, 'facebook-feed.csv');
const distOutputPath = path.join(projectRoot, 'dist', 'facebook-feed.csv');

const SITE_URL = 'https://bytebuy.store';

// Facebook/Meta Catalog feed columns (CSV)
const CSV_HEADERS = [
  'id',
  'title',
  'description',
  'availability',
  'condition',
  'price',
  'sale_price',
  'link',
  'image_link',
  'brand',
  'google_product_category',
  'product_type',
  'custom_label_0',
];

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

function formatMoney(value, currency) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '';
  return `${num.toFixed(2)} ${(currency || 'USD').toUpperCase()}`;
}

function buildDescription(product) {
  const base = normalizeText(product.description || '');
  const title = normalizeText(product.title || '');
  if (!base || base === title) {
    const parts = [];
    if (product.vendor) parts.push(`Brand: ${product.vendor}.`);
    if (product.category) parts.push(`Category: ${product.category}.`);
    return parts.join(' ') || title;
  }
  return base;
}

function buildRow(product) {
  const hasDiscount = Number.isFinite(Number(product.oldPrice)) && Number(product.oldPrice) > Number(product.price);
  const regularPrice = hasDiscount ? Number(product.oldPrice) : Number(product.price);
  const salePrice = hasDiscount ? Number(product.price) : null;

  // Keep traffic on first-party domain for catalog policy checks.
  const productPageLink = `${SITE_URL}/product/${encodeURIComponent(String(product.id))}/`;

  return [
    product.id,
    normalizeText(product.title).slice(0, 150),
    buildDescription(product).slice(0, 5000),
    'in stock',
    'new',
    formatMoney(regularPrice, product.currency),
    formatMoney(salePrice, product.currency),
    productPageLink,
    product.image,
    product.vendor || 'ByteBuy',
    product.category || '',
    product.category || '',
    product.source || '',
  ]
    .map(csvEscape)
    .join(',');
}

function isValid(product) {
  if (!product?.id) return false;
  if (!normalizeText(product.title)) return false;
  if (!product.image || !/^https?:\/\//i.test(product.image)) return false;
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

  const validProducts = products.filter(isValid);
  const skipped = products.length - validProducts.length;
  if (skipped > 0) {
    console.warn(`Skipped ${skipped} invalid products for Facebook feed`);
  }

  const lines = [CSV_HEADERS.join(','), ...validProducts.map(buildRow)];
  const csv = `${lines.join('\n')}\n`;

  await writeFile(rootOutputPath, csv, 'utf8');
  await mkdir(path.dirname(distOutputPath), { recursive: true });
  await writeFile(distOutputPath, csv, 'utf8');

  console.log(`Wrote ${validProducts.length} products to ${path.relative(projectRoot, rootOutputPath)}`);
  console.log(`Wrote ${validProducts.length} products to ${path.relative(projectRoot, distOutputPath)}`);
  console.log(`Public URL after deploy: ${SITE_URL}/facebook-feed.csv`);
}

main().catch((error) => {
  console.error('Failed to generate Facebook feed CSV');
  console.error(error);
  process.exitCode = 1;
});

