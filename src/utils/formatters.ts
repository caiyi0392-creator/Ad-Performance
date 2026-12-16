import type { AdsDataset, MetricRow } from '../types/ads';

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('zh-TW', {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function formatPercent(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '0.00%';
  return `${value.toFixed(decimals)}%`;
}

export function formatCurrency(value: number, currency = 'NT$', decimals = 0): string {
  if (!Number.isFinite(value)) return `${currency}0`;
  const formatted = new Intl.NumberFormat('zh-TW', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
  return `${currency}${formatted}`;
}

export function formatCpc(value: number, currency = 'NT$'): string {
  return formatCurrency(value, currency, 2);
}

export function formatCompact(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 10_000) return `${(value / 10_000).toFixed(1)}萬`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(Math.round(value));
}

export function computeSummaryFromRows(rows: MetricRow[]): MetricRow {
  const clicks = rows.reduce((sum, r) => sum + (r.clicks || 0), 0);
  const impressions = rows.reduce((sum, r) => sum + (r.impressions || 0), 0);
  const cost = rows.reduce((sum, r) => sum + (r.cost || 0), 0);
  const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
  const avgCpc = clicks > 0 ? cost / clicks : 0;
  return { clicks, impressions, ctr, cost, avgCpc };
}

export function getOverallSummary(dataset: AdsDataset): MetricRow {
  if (dataset.summaryOverride) {
    return dataset.summaryOverride;
  }
  if (dataset.daily.length > 0) {
    return computeSummaryFromRows(dataset.daily);
  }
  if (dataset.channels.length > 0) {
    return computeSummaryFromRows(dataset.channels);
  }
  if (dataset.devices.length > 0) {
    return computeSummaryFromRows(dataset.devices);
  }
  if (dataset.keywords.length > 0) {
    return computeSummaryFromRows(dataset.keywords);
  }
  return { clicks: 0, impressions: 0, ctr: 0, cost: 0, avgCpc: 0 };
}

export function formatTimestamp(isoString?: string): string {
  if (!isoString) return '尚未匯入';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('zh-TW', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}
