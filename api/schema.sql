-- ByteBuy MySQL Database Schema

CREATE DATABASE IF NOT EXISTS `bytebuy_db` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `bytebuy_db`;

CREATE TABLE IF NOT EXISTS `shops` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `slug` VARCHAR(100) NOT NULL UNIQUE,
    `name` VARCHAR(255) NOT NULL,
    `base_link` TEXT NOT NULL,
    `feed_user` VARCHAR(100) DEFAULT NULL,
    `feed_code` VARCHAR(100) DEFAULT NULL,
    `feed_id` VARCHAR(100) DEFAULT NULL,
    `feed_format` VARCHAR(20) DEFAULT NULL,
    `feed_limit` INT DEFAULT 5000,
    `erid` VARCHAR(255) DEFAULT NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `products` (
    `id` VARCHAR(255) PRIMARY KEY,
    `title` TEXT NOT NULL,
    `price` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `old_price` DECIMAL(12, 2) DEFAULT NULL,
    `currency` VARCHAR(10) DEFAULT 'USD',
    `image` TEXT DEFAULT NULL,
    `description` TEXT DEFAULT NULL,
    `category` VARCHAR(255) DEFAULT NULL,
    `vendor` VARCHAR(255) DEFAULT NULL,
    `affiliate_link` TEXT NOT NULL,
    `source` VARCHAR(100) NOT NULL,
    `last_seen` DATE DEFAULT NULL,
    `out_of_stock` TINYINT(1) DEFAULT 0,
    `days_out_of_stock` INT DEFAULT 0,
    `noindex` TINYINT(1) DEFAULT 0,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_products_source` (`source`),
    INDEX `idx_products_category` (`category`),
    INDEX `idx_products_out_of_stock` (`out_of_stock`),
    INDEX `idx_products_price` (`price`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `articles` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `slug` VARCHAR(255) NOT NULL UNIQUE,
    `title` TEXT NOT NULL,
    `meta_description` TEXT DEFAULT NULL,
    `featured_image` TEXT DEFAULT NULL,
    `content` LONGTEXT DEFAULT NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_articles_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
