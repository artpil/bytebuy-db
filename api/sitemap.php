<?php
require_once __DIR__ . '/config.php';
$pdo = getDbConnection();

header('Content-Type: text/xml; charset=utf-8');

$today = date('Y-m-d');

$products = $pdo->query("SELECT id, updated_at FROM products WHERE out_of_stock = 0 AND noindex = 0 ORDER BY updated_at DESC")->fetchAll();
$articles = $pdo->query("SELECT slug, updated_at FROM articles ORDER BY updated_at DESC")->fetchAll();
$shops = $pdo->query("SELECT slug FROM shops")->fetchAll();

echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";

// Static Pages
echo "  <url>\n    <loc>" . SITE_URL . "/</loc>\n    <lastmod>{$today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n";
echo "  <url>\n    <loc>" . SITE_URL . "/catalog</loc>\n    <lastmod>{$today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.9</priority>\n  </url>\n";
echo "  <url>\n    <loc>" . SITE_URL . "/blog</loc>\n    <lastmod>{$today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>\n";

// Shop Filters
foreach ($shops as $s) {
    $slug = htmlspecialchars($s['slug'], ENT_QUOTES, 'UTF-8');
    echo "  <url>\n    <loc>" . SITE_URL . "/catalog?store={$slug}</loc>\n    <lastmod>{$today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>\n";
}

// Articles
foreach ($articles as $a) {
    $slug = htmlspecialchars($a['slug'], ENT_QUOTES, 'UTF-8');
    $lastmod = !empty($a['updated_at']) ? substr($a['updated_at'], 0, 10) : $today;
    echo "  <url>\n    <loc>" . SITE_URL . "/blog/{$slug}/</loc>\n    <lastmod>{$lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n";
}

// Products
foreach ($products as $p) {
    $id = htmlspecialchars($p['id'], ENT_QUOTES, 'UTF-8');
    $lastmod = !empty($p['updated_at']) ? substr($p['updated_at'], 0, 10) : $today;
    echo "  <url>\n    <loc>" . SITE_URL . "/product/{$id}/</loc>\n    <lastmod>{$lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n";
}

echo '</urlset>';
