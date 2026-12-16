import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Upload } from 'lucide-react';
import type { DailyPerformance, MetricRow, SectionKey } from '../types/ads';
import {
  formatCompact,
  formatCpc,
  formatCurrency,
  formatNumber,
  formatPercent,
} from '../utils/formatters';

interface PerformanceOverviewProps {
  summary: MetricRow;
  daily: DailyPerformance[];
  currency: string;
  onRequestUpload: (section: SectionKey) => void;
}

export function PerformanceOverview({
  summary,
  daily,
  currency,
  onRequestUpload,
}: PerformanceOverviewProps) {
  const kpis = [
    {
      label: '點擊次數',
      sublabel: 'Clicks',
      value: formatNumber(summary.clicks),
    },
    {
      label: '曝光次數',
      sublabel: 'Impressions',
      value: formatNumber(summary.impressions),
    },
    {
      label: '點閱率',
      sublabel: 'CTR',
      value: formatPercent(summary.ctr),
    },
    {
      label: '總費用',
      sublabel: 'Cost',
      value: formatCurrency(summary.cost, currency),
    },
    {
      label: '平均單次點擊出價',
      sublabel: 'Avg. CPC',
      value: formatCpc(summary.avgCpc, currency),
    },
  ];

  return (
    <section aria-label="廣告總體成效" className="space-y-6">
      {/* 5-column KPI Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          {kpis.map((item) => (
            <div key={item.label} className="p-5 bg-white">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-slate-600">{item.label}</span>
                <span className="text-[11px] text-slate-400 font-mono">{item.sublabel}</span>
              </div>
              <div className="mt-2.5 text-2xl font-semibold tracking-tight font-mono tabular-nums text-slate-900">
                {item.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Daily Trend Chart: Clicks & Impressions simultaneously */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">廣告成效趨勢</h2>
          <p className="text-xs text-slate-500 mt-0.5">每日點擊與曝光走勢對照</p>
        </div>

        {daily.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-slate-600">尚無每日成效趨勢資料</p>
            <p className="text-xs text-slate-400 mt-1">
              請從 Google Ads 匯出包含「日期」欄位的廣告活動報表 CSV 或 Excel 檔案
            </p>
            <button
              type="button"
              onClick={() => onRequestUpload('overview')}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              匯入每日成效資料
            </button>
          </div>
        ) : (
          <div className="mt-5 h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
                <defs>
                  <linearGradient id="clicksTrendGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.16} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="impressionsTrendGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#64748B" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#64748B" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'var(--font-mono)' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  yAxisId="clicks"
                  orientation="left"
                  tick={{ fontSize: 11, fill: '#2563EB', fontFamily: 'var(--font-mono)' }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                  tickFormatter={(v) => formatCompact(Number(v))}
                />
                <YAxis
                  yAxisId="impressions"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'var(--font-mono)' }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                  tickFormatter={(v) => formatCompact(Number(v))}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const row = payload[0].payload as DailyPerformance;
                    return (
                      <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg shadow-lg text-xs space-y-1.5 min-w-[155px]">
                        <div className="font-mono text-slate-300 border-b border-slate-700 pb-1">
                          {label}
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-blue-300">點擊</span>
                          <span className="font-mono tabular-nums font-medium">
                            {formatNumber(row.clicks)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-300">曝光</span>
                          <span className="font-mono tabular-nums font-medium">
                            {formatNumber(row.impressions)}
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend
                  verticalAlign="top"
                  align="right"
                  height={32}
                  iconType="plainline"
                  wrapperStyle={{ fontSize: '12px', color: '#475569' }}
                />
                <Area
                  yAxisId="clicks"
                  type="monotone"
                  dataKey="clicks"
                  name="點擊"
                  stroke="#2563EB"
                  strokeWidth={2}
                  fill="url(#clicksTrendGradient)"
                  activeDot={{ r: 4, strokeWidth: 2, stroke: '#FFFFFF', fill: '#2563EB' }}
                />
                <Area
                  yAxisId="impressions"
                  type="monotone"
                  dataKey="impressions"
                  name="曝光"
                  stroke="#64748B"
                  strokeWidth={2}
                  fill="url(#impressionsTrendGradient)"
                  activeDot={{ r: 4, strokeWidth: 2, stroke: '#FFFFFF', fill: '#64748B' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
