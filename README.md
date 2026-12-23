# n8n Automated Scraping & AI Data Pipeline

Full-stack scraping and market-intelligence pipeline combining a **custom TypeScript/Cheerio scraper microservice** with **n8n**, **OpenAI**, **PostgreSQL**, and **Slack digests**.

Unlike pure no-code scraping templates, HTML parsing, URL resolution, deterministic hashing, and request timeouts live in a typed Node.js microservice—keeping n8n focused on orchestration, LLM enrichment, retries, and database upserts.

## Business Outcome
- Replaces fragile manual research and copy-pasting with scheduled daily pipelines
- Deduplicates scraped entries before calling OpenAI to control token costs
- Stores clean, structured records idempotently in PostgreSQL (`ON CONFLICT (url) DO UPDATE`)
- Delivers actionable Slack digests with relevance scores and summaries

## Architecture

```mermaid
flowchart LR
  A["Schedule: Daily Run"] --> B["HTTP: TS/Cheerio Scraper Microservice"]
  B --> C["Code: Deduplicate & Batch"]
  C --> D["OpenAI: Categorize & Score JSON"]
  D --> E["Code: Merge & Normalize"]
  E --> F["Postgres: Idempotent Upsert"]
  E --> G["Slack: Digest Notification"]
```

## Quick Start

```bash
cp .env.example .env
docker compose up -d --build
```

Verify the scraper service:

```bash
curl http://localhost:3001/health
curl -X POST http://localhost:3001/scrape \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://news.ycombinator.com",
    "itemSelector": ".athing",
    "titleSelector": ".titleline > a",
    "linkSelector": ".titleline > a",
    "limit": 5
  }'
```

Then open n8n at `http://localhost:5678`, import `workflows/scraping-ai-pipeline.json`, add your **OpenAI API** and **PostgreSQL** credentials, and activate the workflow.

## Example Pipeline Output

```json
{
  "external_id": "3c8e2d91f0a4",
  "title": "Show HN: Open-source Postgres branching tool",
  "url": "https://example.com/pg-branch",
  "category": "devtools",
  "relevance_score": 86,
  "summary": "Developer tool enabling lightweight database branching for CI and preview environments.",
  "tags": ["postgres", "devtools", "open-source"]
}
```

## Repository Structure
- `workflows/scraping-ai-pipeline.json` — Scheduled orchestration, deduplication, AI extraction, DB upsert, Slack digest
- `scraper/` — TypeScript HTTP + Cheerio HTML parsing microservice (`index.ts`, `Dockerfile`, `tsconfig.json`)
- `sql/init.sql` — PostgreSQL schema with unique URL constraint and relevance index
- `docker-compose.yml` — Runs Postgres, TS scraper, and n8n together
- `.env.example` — Environment variable template
