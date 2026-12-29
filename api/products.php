<?php
require_once __DIR__ . '/config.php';
$pdo = getDbConnection();

// Check if fetching single product by ID
if (isset($_GET['id']) && !empty($_GET['id'])) {
    $stmt = $pdo->prepare("
        SELECT id, title, price, old_price AS oldPrice, currency, image,
               description, category, vendor, affiliate_link AS affiliateLink,
               source, last_seen AS lastSeen, out_of_stock AS outOfStock,
               days_out_of_stock AS daysOutOfStock, noindex
        FROM products
        WHERE id = ?
    ");
    $stmt->execute([$_GET['id']]);
    $product = $stmt->fetch();

    if (!$product) {
        sendJsonResponse(['error' => 'Product not found'], 404);
    }

    $product['price'] = (float)$product['price'];
    $product['oldPrice'] = $product['oldPrice'] ? (float)$product['oldPrice'] : null;
    $product['outOfStock'] = (bool)$product['outOfStock'];
    $product['noindex'] = (bool)$product['noindex'];

    sendJsonResponse(['product' => $product]);
}

// Fetch categories if requested
if (isset($_GET['type']) && $_GET['type'] === 'categories') {
    $stmt = $pdo->query("
        SELECT category, COUNT(*) as count
        FROM products
        WHERE category IS NOT NULL AND category != '' AND out_of_stock = 0
        GROUP BY category
        ORDER BY count DESC
    ");
    sendJsonResponse(['categories' => $stmt->fetchAll()]);
}

// Listing products with filters
$shop = $_GET['shop'] ?? null;
$category = $_GET['category'] ?? null;
$search = $_GET['search'] ?? null;
$minPrice = isset($_GET['minPrice']) ? (float)$_GET['minPrice'] : null;
$maxPrice = isset($_GET['maxPrice']) ? (float)$_GET['maxPrice'] : null;
$sort = $_GET['sort'] ?? 'newest';
$limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 10000;
$offset = isset($_GET['offset']) ? (int)$_GET['offset'] : 0;
$includeOutOfStock = isset($_GET['includeOutOfStock']) && $_GET['includeOutOfStock'] === 'true';

$where = [];
$params = [];

if (!$includeOutOfStock) {
    $where[] = "out_of_stock = 0";
}

if ($shop) {
    $where[] = "source = ?";
    $params[] = $shop;
}

if ($category) {
    $where[] = "category LIKE ?";
    $params[] = '%' . $category . '%';
}

if ($search) {
    $where[] = "(title LIKE ? OR description LIKE ?)";
    $params[] = '%' . $search . '%';
    $params[] = '%' . $search . '%';
}

if ($minPrice !== null) {
    $where[] = "price >= ?";
    $params[] = $minPrice;
}

if ($maxPrice !== null) {
    $where[] = "price <= ?";
    $params[] = $maxPrice;
}

$whereClause = !empty($where) ? "WHERE " . implode(" AND ", $where) : "";

// Count Query
$countStmt = $pdo->prepare("SELECT COUNT(*) as total FROM products $whereClause");
$countStmt->execute($params);
$totalCount = (int)$countStmt->fetch()['total'];

// Order By Clause
$orderBy = "created_at DESC";
if ($sort === 'price_asc') $orderBy = "price ASC";
if ($sort === 'price_desc') $orderBy = "price DESC";
if ($sort === 'discount') $orderBy = "(old_price - price) DESC";

$dataSql = "
    SELECT id, title, price, old_price AS oldPrice, currency, image,
           description, category, vendor, affiliate_link AS affiliateLink,
           source, last_seen AS lastSeen, out_of_stock AS outOfStock,
           days_out_of_stock AS daysOutOfStock, noindex
    FROM products
    $whereClause
    ORDER BY $orderBy
    LIMIT $limit OFFSET $offset
";

$dataStmt = $pdo->prepare($dataSql);
$dataStmt->execute($params);
$rows = $dataStmt->fetchAll();

$products = array_map(function($p) {
    $p['price'] = (float)$p['price'];
    $p['oldPrice'] = $p['oldPrice'] ? (float)$p['oldPrice'] : null;
    $p['outOfStock'] = (bool)$p['outOfStock'];
    $p['noindex'] = (bool)$p['noindex'];
    return $p;
}, $rows);

sendJsonResponse([
    'products' => $products,
    'pagination' => [
        'total' => $totalCount,
        'limit' => $limit,
        'offset' => $offset,
        'hasMore' => ($offset + count($products)) < $totalCount
    ]
]);
