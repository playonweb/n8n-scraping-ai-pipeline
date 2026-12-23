CREATE TABLE IF NOT EXISTS scraped_items (
  id BIGSERIAL PRIMARY KEY,
  external_id TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT UNIQUE NOT NULL,
  source_url TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  relevance_score INTEGER NOT NULL DEFAULT 50,
  summary TEXT,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  scraped_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scraped_items_score ON scraped_items (relevance_score DESC);
CREATE INDEX IF NOT EXISTS idx_scraped_items_category ON scraped_items (category);
