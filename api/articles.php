<?php
require_once __DIR__ . '/config.php';
$pdo = getDbConnection();

if (isset($_GET['slug']) && !empty($_GET['slug'])) {
    $stmt = $pdo->prepare("
        SELECT id, slug, title, meta_description AS metaDescription,
               featured_image AS featuredImage, content, created_at AS createdAt
        FROM articles
        WHERE slug = ?
    ");
    $stmt->execute([$_GET['slug']]);
    $article = $stmt->fetch();

    if (!$article) {
        sendJsonResponse(['error' => 'Article not found'], 404);
    }

    sendJsonResponse(['article' => $article]);
}

$stmt = $pdo->query("
    SELECT id, slug, title, meta_description AS metaDescription,
           featured_image AS featuredImage, created_at AS createdAt
    FROM articles
    ORDER BY created_at DESC
");

sendJsonResponse(['articles' => $stmt->fetchAll()]);
