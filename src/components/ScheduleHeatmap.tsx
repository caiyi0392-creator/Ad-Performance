import { useMemo, useState } from 'react';
import { Upload } from 'lucide-react';
import { DAYS_ORDER } from '../data/sampleAdsData';
import type { DayOfWeek, ScheduleCell, SectionKey } from '../types/ads';
import { formatCpc, formatCurrency, formatNumber, formatPercent } from '../utils/formatters';

interface ScheduleHeatmapProps {
  schedule: ScheduleCell[];
  currency: string;
  onRequestUpload: (section: SectionKey) => void;
}

type HeatmapMetric = 'clicks' | 'impressions' | 'ctr' | 'cost';

const HOURS = Array.from({ length: 24 }, (_, i) => i);

export function ScheduleHeatmap({
  schedule,
  currency,
  onRequestUpload,
}: ScheduleHeatmapProps) {
  const [metric, setMetric] = useState<HeatmapMetric>('clicks');
  const [hoveredCell, setHoveredCell] = useState<ScheduleCell | null>(null);

  const cellMap = useMemo(() => {
    const map = new Map<string, ScheduleCell>();
    for (const c of schedule) {
      map.set(`${c.day}-${c.hour}`, c);
    }
    return map;
  }, [schedule]);

  const { maxVal, peakCell, dayTotals } = useMemo(() => {
    let max = 0;
    let peak: ScheduleCell | null = null;
    const byDay = new Map<DayOfWeek, number>();

    for (const c of schedule) {
      const val = c[metric];
      if (val > max) {
        max = val;
        peak = c;
      }
      byDay.set(c.day, (byDay.get(c.day) ?? 0) + c.clicks);
    }

    return { maxVal: max, peakCell: peak, dayTotals: byDay };
  }, [schedule, metric]);

  const getCellBg = (val: number) => {
    if (val <= 0 || maxVal <= 0) return 'bg-slate-100';
    const ratio = val / maxVal;
    if (ratio >= 0.8) return 'bg-blue-700';
    if (ratio >= 0.6) return 'bg-blue-500';
    if (ratio >= 0.4) return 'bg-blue-400';
    if (ratio >= 0.2) return 'bg-blue-200';
    return 'bg-blue-100';
  };

  const metricLabel = (m: HeatmapMetric) => {
    if (m === 'clicks') return '點擊';
    if (m === 'impressions') return '曝光';
    if (m === 'ctr') return '點閱率';
    return '費用';
  };

  const formatMetricVal = (m: HeatmapMetric, val: number) => {
    if (m === 'ctr') return formatPercent(val);
    if (m === 'cost') return formatCurrency(val, currency);
    return formatNumber(val);
  };

  const activeCell = hoveredCell ?? peakCell;

  return (
    <section aria-label="廣告顯示時間分析" className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">廣告顯示時間</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            星期 × 24 小時成效熱區分布（將游標移至方格檢視細項）
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(['clicks', 'impressions', 'ctr', 'cost'] as HeatmapMetric[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMetric(m)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                metric === m
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {metricLabel(m)}
            </button>
          ))}
        </div>
      </div>

      {schedule.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-sm text-slate-600">尚無廣告顯示時間資料</p>
          <p className="text-xs text-slate-400 mt-1">
            請匯入包含「星期幾」與「小時」欄位的 Google Ads 廣告放送時段報表
          </p>
          <button
            type="button"
            onClick={() => onRequestUpload('schedule')}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            匯入顯示時間報表
          </button>
        </div>
      ) : (
        <>
          {/* Live Readout Strip */}
          {activeCell && (
            <div className="mt-4 px-4 py-2.5 bg-slate-50 border border-slate-200/80 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-slate-700">
                <span className="font-medium text-slate-900">
                  {hoveredCell ? '目前檢視時段' : '最高成效時段'}
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="font-mono font-semibold text-blue-700">
                  {activeCell.day} {String(activeCell.hour).padStart(2, '0')}:00–
                  {String((activeCell.hour + 1) % 24).padStart(2, '0')}:00
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono tabular-nums text-slate-600">
                <span>
                  點擊 <strong className="text-slate-900">{formatNumber(activeCell.clicks)}</strong>
                </span>
                <span>
                  曝光 <strong className="text-slate-900">{formatNumber(activeCell.impressions)}</strong>
                </span>
                <span>
                  點閱率 <strong className="text-slate-900">{formatPercent(activeCell.ctr)}</strong>
                </span>
                <span>
                  費用 <strong className="text-slate-900">{formatCurrency(activeCell.cost, currency)}</strong>
                </span>
                <span>
                  平均 CPC <strong className="text-slate-900">{formatCpc(activeCell.avgCpc, currency)}</strong>
                </span>
              </div>
            </div>
          )}

          {/* 7 x 24 Matrix */}
          <div className="mt-5 overflow-x-auto pb-2">
            <div className="min-w-[680px]">
              {/* Hour Labels */}
              <div className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))_60px] gap-1 mb-1.5 items-center">
                <div />
                {HOURS.map((h) => (
                  <div
                    key={h}
                    className="text-center text-[10px] font-mono tabular-nums text-slate-400"
                  >
                    {h % 2 === 0 ? String(h).padStart(2, '0') : ''}
                  </div>
                ))}
                <div className="text-right text-[10px] text-slate-400 pr-1">日點擊</div>
              </div>

              {/* Day Rows */}
              <div className="space-y-1">
                {DAYS_ORDER.map((day) => {
                  const dayClickSum = dayTotals.get(day) ?? 0;
                  return (
                    <div
                      key={day}
                      className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))_60px] gap-1 items-center"
                    >
                      <div className="text-xs font-medium text-slate-600">{day}</div>
                      {HOURS.map((hour) => {
                        const cell = cellMap.get(`${day}-${hour}`);
                        const val = cell ? cell[metric] : 0;
                        const isHovered =
                          hoveredCell?.day === day && hoveredCell?.hour === hour;
                        return (
                          <button
                            key={hour}
                            type="button"
                            onMouseEnter={() => cell && setHoveredCell(cell)}
                            onFocus={() => cell && setHoveredCell(cell)}
                            onMouseLeave={() => setHoveredCell(null)}
                            aria-label={`${day} ${hour}點 ${metricLabel(metric)} ${formatMetricVal(metric, val)}`}
                            className={`h-7 rounded-sm transition-transform duration-150 ${getCellBg(val)} ${
                              isHovered ? 'ring-2 ring-slate-900 scale-105 z-10' : 'hover:opacity-90'
                            }`}
                          />
                        );
                      })}
                      <div className="text-right text-xs font-mono tabular-nums text-slate-600 pr-1">
                        {formatNumber(dayClickSum)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <span>時段區間：00:00 至 23:59（本地時間）</span>
            <div className="flex items-center gap-1.5">
              <span>低</span>
              <span className="w-4 h-3 rounded-xs bg-slate-100 border border-slate-200" />
              <span className="w-4 h-3 rounded-xs bg-blue-100" />
              <span className="w-4 h-3 rounded-xs bg-blue-200" />
              <span className="w-4 h-3 rounded-xs bg-blue-400" />
              <span className="w-4 h-3 rounded-xs bg-blue-500" />
              <span className="w-4 h-3 rounded-xs bg-blue-700" />
              <span>高</span>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
