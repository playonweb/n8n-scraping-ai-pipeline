import http from 'node:http';
import crypto from 'node:crypto';
import * as cheerio from 'cheerio';

interface ScrapeRequest {
  url: string;
  itemSelector?: string;
  titleSelector?: string;
  linkSelector?: string;
  limit?: number;
}

interface ScrapedItem {
  id: string;
  title: string;
  link: string;
  rawText: string;
}

const PORT = Number(process.env.PORT || 3001);
const FETCH_TIMEOUT_MS = 12_000;

function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += String(chunk);
      if (body.length > 100_000) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function hashId(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 12);
}

function resolveUrl(base: string, maybeRelative: string): string {
  try {
    return new URL(maybeRelative, base).toString();
  } catch {
    return '';
  }
}

async function fetchHtml(targetUrl: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'playonweb-scraper-bot/1.0 (+https://github.com/playonweb)'
      }
    });
    if (!response.ok) {
      throw new Error(`Upstream returned HTTP ${response.status}`);
    }
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    return sendJson(res, 200, { ok: true, service: 'ts-scraper' });
  }

  if (req.method === 'POST' && req.url === '/scrape') {
    try {
      const raw = await readBody(req);
      const body = JSON.parse(raw || '{}') as ScrapeRequest;

      if (!body.url || !/^https?:\/\//i.test(body.url)) {
        return sendJson(res, 400, { error: 'Valid http(s) url is required' });
      }

      const itemSelector = body.itemSelector || 'article';
      const titleSelector = body.titleSelector || 'h1, h2, h3, a';
      const linkSelector = body.linkSelector || 'a[href]';
      const limit = Math.min(Math.max(Number(body.limit || 10), 1), 50);

      const html = await fetchHtml(body.url);
      const $ = cheerio.load(html);
      const items: ScrapedItem[] = [];

      $(itemSelector).each((_, el) => {
        if (items.length >= limit) return false;
        const container = $(el);
        const title = container.find(titleSelector).first().text().replace(/\s+/g, ' ').trim();
        const href = container.find(linkSelector).first().attr('href') || '';
        const link = href ? resolveUrl(body.url, href) : '';
        const rawText = container.text().replace(/\s+/g, ' ').trim().slice(0, 600);

        if (title && link) {
          items.push({
            id: hashId(link),
            title,
            link,
            rawText
          });
        }
        return undefined;
      });

      return sendJson(res, 200, {
        sourceUrl: body.url,
        count: items.length,
        scrapedAt: new Date().toISOString(),
        items
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected scraper error';
      return sendJson(res, 502, { error: message });
    }
  }

  return sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`ts-scraper listening on :${PORT}`);
});
