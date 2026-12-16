import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const WORKSPACE_ROOT = process.cwd();
const PUBLIC_DIR = path.resolve(WORKSPACE_ROOT, 'public');
const DIST_DIR = path.resolve(WORKSPACE_ROOT, 'dist');
const SRC_DATA_DIR = path.resolve(WORKSPACE_ROOT, 'src', 'data');
const PUBLIC_DATASET_PATH = path.resolve(PUBLIC_DIR, 'default-dataset.json');
const DIST_DATASET_PATH = path.resolve(DIST_DIR, 'default-dataset.json');
const SRC_DATASET_PATH = path.resolve(SRC_DATA_DIR, 'defaultDataset.json');

const ALLOWED_SECTION_KEYS = new Set([
  'overview',
  'channels',
  'devices',
  'schedule',
  'audiencePerformance',
  'audienceSegments',
  'gender',
  'age',
  'keywords',
  'headlines',
  'descriptions',
]);

const ALLOWED_DAYS = new Set(['週一', '週二', '週三', '週四', '週五', '週六', '週日']);
const MAX_ROWS_PER_COLLECTION = 2500;

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function asString(val: unknown, fallback = '', maxLen = 300): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function asNumber(val: unknown): number {
  const num = Number(val);
  return Number.isFinite(num) ? num : 0;
}

function sanitizeMetricRow(obj: Record<string, unknown>) {
  return {
    clicks: asNumber(obj.clicks),
    impressions: asNumber(obj.impressions),
    ctr: asNumber(obj.ctr),
    cost: asNumber(obj.cost),
    avgCpc: asNumber(obj.avgCpc),
  };
}

function sanitizeArray<T>(
  raw: unknown,
  mapper: (item: Record<string, unknown>) => T | null
): T[] {
  if (!Array.isArray(raw)) return [];
  const out: T[] = [];
  for (const item of raw.slice(0, MAX_ROWS_PER_COLLECTION)) {
    if (!isPlainObject(item)) continue;
    const mapped = mapper(item);
    if (mapped !== null) out.push(mapped);
  }
  return out;
}

function sanitizeAdsDataset(input: unknown): Record<string, unknown> | null {
  if (!isPlainObject(input)) return null;
  if (!Array.isArray(input.daily) || !Array.isArray(input.channels)) return null;

  const sectionUpdatedAt: Record<string, string> = {};
  if (isPlainObject(input.sectionUpdatedAt)) {
    for (const [key, value] of Object.entries(input.sectionUpdatedAt)) {
      if (ALLOWED_SECTION_KEYS.has(key) && typeof value === 'string') {
        sectionUpdatedAt[key] = value.slice(0, 64);
      }
    }
  }

  const sanitized: Record<string, unknown> = {
    reportTitle: asString(input.reportTitle, 'Google Ads 廣告成效報表', 200),
    dateRange: asString(input.dateRange, '未設定日期區間', 120),
    currency: asString(input.currency, 'NT$', 16),
    campaignGoal: asString(input.campaignGoal, '', 200),
    targetScope: asString(input.targetScope, '', 200),
    budget: asString(input.budget, '', 100),
    campaignDates: asString(input.campaignDates, '', 120),
    isSample: true,
    lastUpdated: asString(input.lastUpdated, new Date().toISOString(), 64),
    sectionUpdatedAt,
    daily: sanitizeArray(input.daily, (row) => {
      const date = asString(row.date, '', 64);
      if (!date) return null;
      return { date, ...sanitizeMetricRow(row) };
    }),
    channels: sanitizeArray(input.channels, (row) => {
      const channel = asString(row.channel, '', 160);
      if (!channel) return null;
      const base = sanitizeMetricRow(row);
      return {
        channel,
        ...base,
        interactions: row.interactions !== undefined ? asNumber(row.interactions) : base.clicks,
      };
    }),
    devices: sanitizeArray(input.devices, (row) => {
      const device = asString(row.device, '', 100);
      if (!device) return null;
      return { device, ...sanitizeMetricRow(row) };
    }),
    schedule: sanitizeArray(input.schedule, (row) => {
      const day = asString(row.day, '', 16);
      if (!ALLOWED_DAYS.has(day)) return null;
      const hour = Math.min(23, Math.max(0, Math.round(asNumber(row.hour))));
      return { day, hour, ...sanitizeMetricRow(row) };
    }),
    gender: sanitizeArray(input.gender, (row) => {
      const gender = asString(row.gender, '', 64);
      if (!gender) return null;
      return { gender, ...sanitizeMetricRow(row) };
    }),
    age: sanitizeArray(input.age, (row) => {
      const ageRange = asString(row.ageRange, '', 64);
      if (!ageRange) return null;
      return { ageRange, ...sanitizeMetricRow(row) };
    }),
    audiencePerformance: sanitizeArray(input.audiencePerformance, (row) => {
      const segment = asString(row.segment, '', 200);
      if (!segment) return null;
      return { segment, ...sanitizeMetricRow(row) };
    }),
    audienceSegments: sanitizeArray(input.audienceSegments, (row) => {
      const segment = asString(row.segment, '', 200);
      if (!segment) return null;
      return { segment, ...sanitizeMetricRow(row) };
    }),
    keywords: sanitizeArray(input.keywords, (row) => {
      const keyword = asString(row.keyword, '', 200);
      if (!keyword) return null;
      const out: Record<string, unknown> = { keyword, ...sanitizeMetricRow(row) };
      if (typeof row.matchType === 'string' && row.matchType.trim()) {
        out.matchType = row.matchType.trim().slice(0, 64);
      }
      if (typeof row.category === 'string' && row.category.trim()) {
        out.category = row.category.trim().slice(0, 120);
      }
      return out;
    }),
    headlines: sanitizeArray(input.headlines, (row) => {
      const text = asString(row.text, '', 300);
      if (!text) return null;
      const out: Record<string, unknown> = {
        text,
        type: 'headline',
        ...sanitizeMetricRow(row),
      };
      if (typeof row.rating === 'string' && row.rating.trim()) {
        out.rating = row.rating.trim().slice(0, 64);
      }
      if (typeof row.category === 'string' && row.category.trim()) {
        out.category = row.category.trim().slice(0, 120);
      }
      return out;
    }),
    descriptions: sanitizeArray(input.descriptions, (row) => {
      const text = asString(row.text, '', 500);
      if (!text) return null;
      const out: Record<string, unknown> = {
        text,
        type: 'description',
        ...sanitizeMetricRow(row),
      };
      if (typeof row.rating === 'string' && row.rating.trim()) {
        out.rating = row.rating.trim().slice(0, 64);
      }
      if (typeof row.category === 'string' && row.category.trim()) {
        out.category = row.category.trim().slice(0, 120);
      }
      return out;
    }),
  };

  if (isPlainObject(input.summaryOverride)) {
    sanitized.summaryOverride = sanitizeMetricRow(input.summaryOverride);
  }

  return sanitized;
}

function readStoredDefaultDataset(): Record<string, unknown> | null {
  const candidates = IS_PROD
    ? [DIST_DATASET_PATH, PUBLIC_DATASET_PATH]
    : [PUBLIC_DATASET_PATH, DIST_DATASET_PATH];

  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        const valid = sanitizeAdsDataset(parsed);
        if (valid) return valid;
      }
    } catch {
      // Ignore unreadable or malformed file and try next candidate
    }
  }
  return null;
}

function isSameOriginRequest(req: Request): boolean {
  const origin = req.get('origin');
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const expectedHost = req.get('x-forwarded-host') || req.get('host');
    if (!expectedHost) return false;
    return originHost === expectedHost.split(',')[0].trim();
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  // Read the persisted default/sample dataset (available in both dev & production)
  app.get('/api/sample-dataset', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const dataset = readStoredDefaultDataset();
    if (!dataset) {
      res.json({ exists: false, dataset: null });
      return;
    }
    res.json({ exists: true, dataset });
  });

  // Save current imported dataset as the project's default/sample dataset (dev only)
  app.post('/api/sample-dataset', (req: Request, res: Response) => {
    if (IS_PROD) {
      res.status(403).json({ error: '正式發佈模式下已鎖定預設範例資料，不允許外部寫入。' });
      return;
    }
    if (req.get('x-requested-with') !== 'AdMetrics' || !isSameOriginRequest(req)) {
      res.status(403).json({ error: '來源驗證未通過。' });
      return;
    }

    const sanitized = sanitizeAdsDataset(req.body);
    if (!sanitized) {
      res.status(400).json({ error: '報表資料格式無效，無法儲存為範例資料。' });
      return;
    }

    if (!PUBLIC_DATASET_PATH.startsWith(PUBLIC_DIR + path.sep)) {
      res.status(500).json({ error: '儲存路徑驗證失敗。' });
      return;
    }

    try {
      fs.mkdirSync(PUBLIC_DIR, { recursive: true });
      const payload = JSON.stringify(sanitized, null, 2) + '\n';
      fs.writeFileSync(PUBLIC_DATASET_PATH, payload, 'utf-8');

      if (fs.existsSync(SRC_DATA_DIR) && SRC_DATASET_PATH.startsWith(SRC_DATA_DIR + path.sep)) {
        fs.writeFileSync(SRC_DATASET_PATH, payload, 'utf-8');
      }

      if (fs.existsSync(DIST_DIR) && DIST_DATASET_PATH.startsWith(DIST_DIR + path.sep)) {
        fs.writeFileSync(DIST_DATASET_PATH, payload, 'utf-8');
      }

      res.json({ ok: true, savedAt: sanitized.lastUpdated });
    } catch {
      res.status(500).json({ error: '寫入預設範例資料時發生錯誤。' });
    }
  });

  if (IS_PROD) {
    app.use(express.static(DIST_DIR));
    app.use((req: Request, res: Response, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.resolve(DIST_DIR, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
