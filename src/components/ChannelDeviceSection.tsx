import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronDown, ChevronUp, Upload } from 'lucide-react';
import type { ChannelPerformance, DevicePerformance, SectionKey } from '../types/ads';
import { formatCompact, formatNumber } from '../utils/formatters';

interface ChannelDeviceSectionProps {
  channels: ChannelPerformance[];
  devices: DevicePerformance[];
  onRequestUpload: (section: SectionKey) => void;
}

type ChannelMetricKey = 'clicks' | 'impressions' | 'interactions';

interface DisplayChannel extends ChannelPerformance {
  interactions: number;
}

const DEVICE_COLORS = ['#2563EB', '#0F172A', '#0D9488', '#94A3B8'];

export function ChannelDeviceSection({
  channels,
  devices,
  onRequestUpload,
}: ChannelDeviceSectionProps) {
  const [channelMetric, setChannelMetric] = useState<ChannelMetricKey>('clicks');
  const [isChannelTableOpen, setIsChannelTableOpen] = useState(false);
  const [deviceMetric, setDeviceMetric] = useState<'clicks' | 'impressions'>('clicks');

  const displayChannels: DisplayChannel[] = channels.map((ch) => ({
    ...ch,
    interactions: ch.interactions ?? ch.clicks,
  }));

  const displayDevices: DevicePerformance[] =
    devices.length === 0
      ? []
      : devices.some((d) => d.device === '平板電腦')
      ? devices
      : [
          ...devices,
          { device: '平板電腦', clicks: 0, impressions: 0, ctr: 0, cost: 0, avgCpc: 0 },
        ];

  const totalDeviceValue = displayDevices.reduce((sum, d) => sum + d[deviceMetric], 0);

  const metricLabel = (m: ChannelMetricKey) => {
    if (m === 'clicks') return '點擊';
    if (m === 'impressions') return '曝光';
    return '互動';
  };

  return (
    <section aria-label="管道成效與裝置分布" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Channel Performance (7 cols) — Clicks, Impressions & Interactions + collapsible table */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">管道成效</h2>
            <p className="text-xs text-slate-500 mt-0.5">各廣告聯播網與投放管道點擊、曝光與互動比較</p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(['clicks', 'impressions', 'interactions'] as ChannelMetricKey[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setChannelMetric(m)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  channelMetric === m
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {metricLabel(m)}
              </button>
            ))}
          </div>
        </div>

        {displayChannels.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-14 text-center">
            <p className="text-sm text-slate-600">尚無管道成效資料</p>
            <button
              type="button"
              onClick={() => onRequestUpload('channels')}
              className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              匯入管道成效報表
            </button>
          </div>
        ) : (
          <>
            <div className="mt-5 h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={displayChannels}
                  margin={{ top: 12, right: 16, left: 4, bottom: 12 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="channel"
                    interval={0}
                    tick={{ fontSize: 11, fill: '#334155' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                    tickFormatter={(val: string) =>
                      val.length > 10 ? `${val.slice(0, 10)}…` : val
                    }
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'var(--font-mono)' }}
                    axisLine={false}
                    tickLine={false}
                    width={54}
                    tickFormatter={(v) => formatCompact(Number(v))}
                  />
                  <Tooltip
                    cursor={{ fill: '#F8FAFC' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const row = payload[0].payload as DisplayChannel;
                      return (
                        <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg shadow-lg text-xs space-y-1 min-w-[150px]">
                          <div className="font-medium border-b border-slate-700 pb-1 mb-1">
                            {row.channel}
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">點擊</span>
                            <span className="font-mono tabular-nums">{formatNumber(row.clicks)}</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">曝光</span>
                            <span className="font-mono tabular-nums">{formatNumber(row.impressions)}</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">互動</span>
                            <span className="font-mono tabular-nums">{formatNumber(row.interactions)}</span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey={channelMetric}
                    fill="#2563EB"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Collapsible Channel Details Table */}
            <div className="mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                aria-expanded={isChannelTableOpen}
                onClick={() => setIsChannelTableOpen((prev) => !prev)}
                className="w-full flex items-center justify-between py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
              >
                <span>
                  {isChannelTableOpen ? '收合詳細數據表格' : '展開詳細數據表格'}（{displayChannels.length} 個管道）
                </span>
                {isChannelTableOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </button>

              {isChannelTableOpen && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-100">
                        <th className="text-left font-medium py-2 pr-3">管道</th>
                        <th className="text-right font-medium py-2 px-3">點擊</th>
                        <th className="text-right font-medium py-2 px-3">曝光</th>
                        <th className="text-right font-medium py-2 pl-3">互動</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {displayChannels.map((ch) => (
                        <tr key={ch.channel} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 pr-3 font-medium text-slate-800 whitespace-nowrap">
                            {ch.channel}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                            {formatNumber(ch.clicks)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                            {formatNumber(ch.impressions)}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-700">
                            {formatNumber(ch.interactions)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Device Distribution (5 cols) — Clicks & Impressions only */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">裝置分布</h2>
            <p className="text-xs text-slate-500 mt-0.5">跨裝置點擊與曝光分布占比</p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(['clicks', 'impressions'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setDeviceMetric(m)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  deviceMetric === m
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {metricLabel(m)}
              </button>
            ))}
          </div>
        </div>

        {displayDevices.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-14 text-center">
            <p className="text-sm text-slate-600">尚無裝置分布資料</p>
            <button
              type="button"
              onClick={() => onRequestUpload('devices')}
              className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              匯入裝置分布報表
            </button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-between">
            <div className="relative mt-4 h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={displayDevices}
                    dataKey={deviceMetric}
                    nameKey="device"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={88}
                    paddingAngle={2}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  >
                    {displayDevices.map((entry, idx) => (
                      <Cell
                        key={entry.device}
                        fill={DEVICE_COLORS[idx % DEVICE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const row = payload[0].payload as DevicePerformance;
                      const share =
                        totalDeviceValue > 0 ? (row[deviceMetric] / totalDeviceValue) * 100 : 0;
                      return (
                        <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg shadow-lg text-xs space-y-1 min-w-[140px]">
                          <div className="font-medium border-b border-slate-700 pb-1">
                            {row.device}（{share.toFixed(1)}%）
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">點擊</span>
                            <span className="font-mono tabular-nums">
                              {formatNumber(row.clicks)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">曝光</span>
                            <span className="font-mono tabular-nums">
                              {formatNumber(row.impressions)}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[11px] text-slate-400">總{metricLabel(deviceMetric)}</span>
                <span className="text-base font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                  {formatCompact(totalDeviceValue)}
                </span>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
              {displayDevices.map((d, idx) => {
                const share = totalDeviceValue > 0 ? (d[deviceMetric] / totalDeviceValue) * 100 : 0;
                return (
                  <div key={d.device} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: DEVICE_COLORS[idx % DEVICE_COLORS.length] }}
                        />
                        <span className="font-medium text-slate-800 truncate">{d.device}</span>
                        <span className="text-slate-400 font-mono tabular-nums">
                          {share.toFixed(1)}%
                        </span>
                      </div>
                      <div className="flex items-center gap-3 font-mono tabular-nums text-slate-600 shrink-0">
                        <span>點擊 {formatNumber(d.clicks)}</span>
                        <span>曝光 {formatNumber(d.impressions)}</span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, share)}%`,
                          backgroundColor: DEVICE_COLORS[idx % DEVICE_COLORS.length],
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
