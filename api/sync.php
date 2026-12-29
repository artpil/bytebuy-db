<?php
require_once __DIR__ . '/config.php';
set_time_limit(900); // 15 minutes timeout

function buildFeedUrl($user, $code, $feedId) {
    $params = http_build_query([
        'user' => $user,
        'code' => $code,
        'format' => 'xml',
        'currency' => '',
        'only_sale' => 'true',
        'feed_id' => $feedId
    ]);
    return "https://export.admitad.com/en/webmaster/websites/2965579/products/export_adv_products/?{$params}";
}

function syncMySQLFeeds() {
    $pdo = getDbConnection();
    $shops = $pdo->query("SELECT * FROM shops WHERE feed_user IS NOT NULL AND feed_code IS NOT NULL")->fetchAll();

    $today = date('Y-m-d');
    $totalSynced = 0;

    $stmt = $pdo->prepare("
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
            last_seen = VALUES(last_seen),
            out_of_stock = 0,
            days_out_of_stock = 0,
            noindex = 0;
    ");

    foreach ($shops as $shop) {
        $url = buildFeedUrl($shop['feed_user'], $shop['feed_code'], $shop['feed_id']);

        $xmlContent = @file_get_contents($url);
        if (!$xmlContent) continue;

        $xml = @simplexml_load_string($xmlContent);
        if (!$xml) continue;

        $pdo->beginTransaction();
        $shopCount = 0;

        // Atom Format
        if ($shop['feed_format'] === 'atom') {
            foreach ($xml->entry as $e) {
                $ns = $e->children('http://base.google.com/ns/1.0');
                $id = (string)$ns->id;
                if (!$id) continue;

                $fullId = $shop['slug'] . '-' . $id;
                $title = (string)$ns->title;
                $desc = (string)$ns->description;
                $link = (string)$ns->link;
                $image = (string)$ns->image_link;
                $priceRaw = (string)$ns->price;
                $parts = explode(' ', $priceRaw);
                $price = floatval($parts[0] ?? 0);
                $currency = $parts[1] ?? 'USD';
                $category = (string)$ns->product_type;

                $stmt->execute([
                    $fullId, $title, $price, null, $currency, $image,
                    mb_substr($desc, 0, 300), $category, '', $link,
                    $shop['slug'], $today
                ]);
                $shopCount++;
                if ($shopCount >= $shop['feed_limit']) break;
            }
        }
        // YML Format
        else if ($shop['feed_format'] === 'yml') {
            $offers = $xml->shop->offers->offer ?? [];
            foreach ($offers as $offer) {
                $id = (string)$offer['id'];
                if (!$id) continue;

                $fullId = $shop['slug'] . '-' . $id;
                $title = (string)$offer->name;
                $price = floatval($offer->price);
                $oldPrice = isset($offer->oldprice) ? floatval($offer->oldprice) : null;
                $currency = (string)$offer->currencyId ?: 'USD';
                $image = (string)$offer->picture;
                $link = (string)$offer->url;
                $category = (string)$offer->categoryId;
                $vendor = (string)$offer->vendor;
                $desc = (string)$offer->description;

                $stmt->execute([
                    $fullId, $title, $price, $oldPrice, $currency, $image,
                    mb_substr($desc, 0, 300), $category, $vendor, $link,
                    $shop['slug'], $today
                ]);
                $shopCount++;
                if ($shopCount >= $shop['feed_limit']) break;
            }
        }

        $pdo->commit();
        $totalSynced += $shopCount;
    }

    sendJsonResponse(['success' => true, 'synced' => $totalSynced]);
}

syncMySQLFeeds();
