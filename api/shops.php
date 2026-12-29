<?php
require_once __DIR__ . '/config.php';
$pdo = getDbConnection();

$sql = "
    SELECT s.id, s.slug, s.name, s.base_link AS baseLink, s.erid,
           COUNT(p.id) AS productCount
    FROM shops s
    LEFT JOIN products p ON p.source = s.slug AND p.out_of_stock = 0
    GROUP BY s.id, s.slug, s.name, s.base_link, s.erid
    ORDER BY productCount DESC, s.name ASC
";

$stmt = $pdo->query($sql);
$rows = $stmt->fetchAll();

$shops = array_map(function($s) {
    $s['productCount'] = (int)$s['productCount'];
    return $s;
}, $rows);

sendJsonResponse(['shops' => $shops]);
