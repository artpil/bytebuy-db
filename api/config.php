<?php
// ByteBuy MySQL Database Configuration

define('DB_HOST', getenv('DB_HOST') ?: '127.0.0.1');
define('DB_NAME', getenv('DB_NAME') ?: 'bytebuy_db');
define('SITE_URL', getenv('SITE_URL') ?: 'https://bytebuy.store');

function getDbConnection() {
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }

    $ports = array_unique([getenv('DB_PORT') ?: 3306, 3306, 3308, 3307]);
    $users = array_unique([getenv('DB_USER') ?: 'root', 'root']);
    $passwords = [getenv('DB_PASS') !== false ? getenv('DB_PASS') : '', '', 'root', 'mysql', 'secret'];

    $lastException = null;

    foreach ($ports as $port) {
        foreach ($users as $user) {
            foreach ($passwords as $pass) {
                try {
                    $dsn = "mysql:host=" . DB_HOST . ";port=" . $port . ";dbname=" . DB_NAME . ";charset=utf8mb4";
                    $pdo = new PDO($dsn, $user, $pass, [
                        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                        PDO::ATTR_EMULATE_PREPARES => false,
                    ]);
                    return $pdo;
                } catch (PDOException $e) {
                    $lastException = $e;
                    // If connection succeeded but db doesn't exist yet, create it
                    if ($e->getCode() == 1049 || strpos($e->getMessage(), 'Unknown database') !== false) {
                        try {
                            $dsnNoDb = "mysql:host=" . DB_HOST . ";port=" . $port . ";charset=utf8mb4";
                            $pdo = new PDO($dsnNoDb, $user, $pass, [
                                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                            ]);
                            $pdo->exec("CREATE DATABASE IF NOT EXISTS `" . DB_NAME . "` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;");
                            $pdo->exec("USE `" . DB_NAME . "`;");
                            return $pdo;
                        } catch (PDOException $ex) {
                            $lastException = $ex;
                        }
                    }
                }
            }
        }
    }

    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Database connection failed: ' . ($lastException ? $lastException->getMessage() : 'Unknown error')]);
    exit;
}

function sendJsonResponse($data, $statusCode = 200) {
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');

    if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        exit(0);
    }

    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
