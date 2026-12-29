<?php
require_once __DIR__ . '/config.php';

function initSchemaAndSeed() {
    $pdo = getDbConnection();

    // 1. Run Schema
    $sql = file_get_contents(__DIR__ . '/schema.sql');
    $pdo->exec($sql);

    // 2. Seed Shops
    $shopsFile = __DIR__ . '/../src/config/shops.js';
    $shops = [
        ['geekbuying', 'Geekbuying WW', 'https://bywiola.com/c/78tuvzaw8k46ff34476c0267b86f6e/', 'artyom_pilosyane1eab', 'omnqg95dlj', '15502', 'yml', 400, null],
        ['alibaba-beauty', 'Alibaba Beauty', 'https://rzekl.com/c/pm1aev55cl46ff34476c219aa26f6f/', 'artyom_pilosyane1eab', 'omnqg95dlj', '17675', 'atom', 100, null],
        ['alibaba-jewelry', 'Alibaba Jewelry', 'https://rzekl.com/c/pm1aev55cl46ff34476c219aa26f6f/', 'artyom_pilosyane1eab', 'omnqg95dlj', '17676', 'atom', 100, null],
        ['alibaba-electronics', 'Alibaba Electronics', 'https://rzekl.com/c/pm1aev55cl46ff34476c219aa26f6f/', 'artyom_pilosyane1eab', 'omnqg95dlj', '17677', 'atom', 100, null],
        ['alibaba-apparel', 'Alibaba Apparel', 'https://rzekl.com/c/pm1aev55cl46ff34476c219aa26f6f/', 'artyom_pilosyane1eab', 'omnqg95dlj', '17678', 'atom', 100, null],
        ['alibaba-home-garden', 'Alibaba Home & Garden', 'https://rzekl.com/c/pm1aev55cl46ff34476c219aa26f6f/', 'artyom_pilosyane1eab', 'omnqg95dlj', '17679', 'atom', 100, null],
        ['alibaba-sports', 'Alibaba Sports', 'https://rzekl.com/c/pm1aev55cl46ff34476c219aa26f6f/', 'artyom_pilosyane1eab', 'omnqg95dlj', '17680', 'atom', 100, null],
        ['aliexpress', 'AliExpress WW', 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/', 'artyom_pilosyane1eab', 'omnqg95dlj', '15830', 'yml', 100, null],
        ['aliexpress-under10', 'AliExpress до $10', 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/', 'artyom_pilosyane1eab', 'omnqg95dlj', '14107', 'yml', 100, null],
        ['aliexpress-10-25', 'AliExpress $10-25', 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/', 'artyom_pilosyane1eab', 'omnqg95dlj', '14267', 'yml', 100, null],
        ['aliexpress-25-40', 'AliExpress $25-40', 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/', 'artyom_pilosyane1eab', 'omnqg95dlj', '14280', 'yml', 100, null],
        ['aliexpress-40-55', 'AliExpress $40-55', 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/', 'artyom_pilosyane1eab', 'omnqg95dlj', '14281', 'yml', 100, null],
        ['aliexpress-55-70', 'AliExpress $55-70', 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/', 'artyom_pilosyane1eab', 'omnqg95dlj', '14282', 'yml', 100, null],
        ['aliexpress-70-85', 'AliExpress $70-85', 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/', 'artyom_pilosyane1eab', 'omnqg95dlj', '14283', 'yml', 100, null],
        ['aliexpress-85-100', 'AliExpress $85-100', 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/', 'artyom_pilosyane1eab', 'omnqg95dlj', '14284', 'yml', 100, null],
        ['aliexpress-100+', 'AliExpress $100+', 'https://rzekl.com/c/1e8d11449446ff34476c16525dc3e8/', 'artyom_pilosyane1eab', 'omnqg95dlj', '14285', 'yml', 100, null],
        ['joom', 'Joom RU', 'https://aflink.ru/c/18vhi6r5cv46ff34476c79deb39b46/', 'artyom_pilosyane1eab', 'omnqg95dlj', '26249', 'yml', 100, '5jtCeReNwxHpfQTFuc3CS5J'],
        ['doctorslon', 'DoctorSlon', 'https://yjfca.com/c/v2823rwv7o46ff34476c3d0c9a2446/', 'artyom_pilosyane1eab', 'omnqg95dlj', '24097', 'yml', 200, '2bL9aMPo2e49hMef4pfz6VfpGb'],
        ['noracora', 'Noracora', 'https://qwpeg.com/c/of8pqgktr246ff34476cc8dbeb8f0d/', 'artyom_pilosyane1eab', 'omnqg95dlj', '24535', 'yml', 200, null]
    ];

    $shopStmt = $pdo->prepare("
        INSERT INTO shops (slug, name, base_link, feed_user, feed_code, feed_id, feed_format, feed_limit, erid)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            base_link = VALUES(base_link),
            feed_user = VALUES(feed_user),
            feed_code = VALUES(feed_code),
            feed_id = VALUES(feed_id),
            feed_format = VALUES(feed_format),
            feed_limit = VALUES(feed_limit),
            erid = VALUES(erid);
    ");

    foreach ($shops as $s) {
        $shopStmt->execute($s);
    }

    // 3. Seed Articles
    $articlesIndexFile = __DIR__ . '/../public/articles/index.json';
    if (file_exists($articlesIndexFile)) {
        $articlesData = json_decode(file_get_contents($articlesIndexFile), true);
        $articlesList = is_array($articlesData) ? $articlesData : ($articlesData['articles'] ?? []);

        $artStmt = $pdo->prepare("
            INSERT INTO articles (slug, title, meta_description, featured_image, content)
            VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                title = VALUES(title),
                meta_description = VALUES(meta_description),
                featured_image = VALUES(featured_image),
                content = VALUES(content);
        ");

        foreach ($articlesList as $art) {
            $content = '';
            $artFile = __DIR__ . '/../public/articles/' . $art['slug'] . '.json';
            if (file_exists($artFile)) {
                $full = json_decode(file_get_contents($artFile), true);
                $content = $full['content'] ?? '';
            }
            $artStmt->execute([
                $art['slug'],
                $art['title'],
                $art['metaDescription'] ?? $art['description'] ?? null,
                $art['featuredImage'] ?? $art['image'] ?? null,
                $content
            ]);
        }
    }

    // 4. Seed Products from public/products.json
    $productsFile = __DIR__ . '/../public/products.json';
    if (file_exists($productsFile)) {
        $data = json_decode(file_get_contents($productsFile), true);
        $products = $data['products'] ?? [];

        $prodStmt = $pdo->prepare("
            INSERT INTO products (
                id, title, price, old_price, currency, image, description,
                category, vendor, affiliate_link, source, last_seen,
                out_of_stock, days_out_of_stock, noindex
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0)
            ON DUPLICATE KEY UPDATE
                title = VALUES(title),
                price = VALUES(price),
                old_price = VALUES(old_price),
                currency = VALUES(currency),
                image = VALUES(image),
                description = VALUES(description),
                category = VALUES(category),
                vendor = VALUES(vendor),
                affiliate_link = VALUES(affiliate_link),
                out_of_stock = 0,
                days_out_of_stock = 0,
                noindex = 0;
        ");

        $today = date('Y-m-d');
        $pdo->beginTransaction();
        $count = 0;
        foreach ($products as $p) {
            $prodStmt->execute([
                $p['id'],
                $p['title'],
                $p['price'] ?? 0,
                $p['oldPrice'] ?? null,
                $p['currency'] ?? 'USD',
                $p['image'] ?? null,
                $p['description'] ?? null,
                $p['category'] ?? null,
                $p['vendor'] ?? null,
                $p['affiliateLink'] ?? $p['url'] ?? '#',
                $p['source'],
                $today
            ]);
            $count++;
            if ($count % 500 === 0) {
                $pdo->commit();
                $pdo->beginTransaction();
            }
        }
        $pdo->commit();
    }
}

if (php_sapi_name() === 'cli' || isset($_GET['run'])) {
    initSchemaAndSeed();
    sendJsonResponse(['success' => true, 'message' => 'MySQL Schema initialized and seeded successfully!']);
}
