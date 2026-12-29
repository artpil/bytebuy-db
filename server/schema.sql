-- ByteBuy PostgreSQL Database Schema

CREATE TABLE IF NOT EXISTS shops (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    base_link TEXT NOT NULL,
    feed_user VARCHAR(100),
    feed_code VARCHAR(100),
    feed_id VARCHAR(100),
    feed_format VARCHAR(20),
    feed_limit INT DEFAULT 5000,
    erid VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(255) PRIMARY KEY,
    title TEXT NOT NULL,
    price NUMERIC(12, 2) NOT NULL DEFAULT 0,
    old_price NUMERIC(12, 2),
    currency VARCHAR(10) DEFAULT 'USD',
    image TEXT,
    description TEXT,
    category TEXT,
    vendor TEXT,
    affiliate_link TEXT NOT NULL,
    source VARCHAR(100) NOT NULL,
    last_seen DATE DEFAULT CURRENT_DATE,
    out_of_stock BOOLEAN DEFAULT FALSE,
    days_out_of_stock INT DEFAULT 0,
    noindex BOOLEAN DEFAULT FALSE,
    raw_data JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS articles (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(255) UNIQUE NOT NULL,
    title TEXT NOT NULL,
    meta_description TEXT,
    featured_image TEXT,
    content TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for high performance querying
CREATE INDEX IF NOT EXISTS idx_products_source ON products(source);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_out_of_stock ON products(out_of_stock);
CREATE INDEX IF NOT EXISTS idx_products_noindex ON products(noindex);
CREATE INDEX IF NOT EXISTS idx_products_price ON products(price);
CREATE INDEX IF NOT EXISTS idx_articles_slug ON articles(slug);
