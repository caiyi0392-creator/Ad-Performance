import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Upload } from 'lucide-react';
import type {
  AgePerformance,
  AudienceSegmentPerformance,
  GenderPerformance,
  SectionKey,
} from '../types/ads';
import { formatCompact, formatNumber, formatPercent } from '../utils/formatters';

interface AudienceSectionProps {
  gender: GenderPerformance[];
  age: AgePerformance[];
  audiencePerformance: AudienceSegmentPerformance[];
  audienceSegments: AudienceSegmentPerformance[];
  onRequestUpload: (section: SectionKey) => void;
  onReorderAudiencePerformance?: (fromIdx: number, toIdx: number) => void;
  onReorderAudienceSegments?: (fromIdx: number, toIdx: number) => void;
}

type AudienceTab = 'gender' | 'age';
type PerfChartTab = 'bar' | 'ctr' | 'share';
type SegmentAnalysisTab = 'bar' | 'ctr' | 'quadrant' | 'share';

interface ChartDatum {
  label: string;
  clicks: number;
  impressions: number;
}

interface DemographicChartDatum extends ChartDatum {
  ctr: number;
}

interface EnrichedSegment {
  segment: string;
  shortLabel: string;
  clicks: number;
  impressions: number;
  ctr: number;
  clickShare: number;
  impressionShare: number;
  quadrant: string;
  quadrantColor: string;
}

const SHARE_PALETTE = [
  '#2563EB',
  '#0EA5E9',
  '#0D9488',
  '#4F46E5',
  '#64748B',
  '#94A3B8',
  '#CBD5E1',
];

export function AudienceSection({
  gender,
  age,
  audiencePerformance,
  audienceSegments,
  onRequestUpload,
  onReorderAudiencePerformance,
  onReorderAudienceSegments,
}: AudienceSectionProps) {
  const [perfTab, setPerfTab] = useState<PerfChartTab>('bar');
  const [isPerfTableOpen, setIsPerfTableOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AudienceTab>('gender');
  const [analysisTab, setAnalysisTab] = useState<SegmentAnalysisTab>('bar');
  const [isSegmentTableOpen, setIsSegmentTableOpen] = useState(false);
  const [isDemographicTableOpen, setIsDemographicTableOpen] = useState(false);

  const chartData: DemographicChartDatum[] =
    activeTab === 'gender'
      ? gender.map((g) => ({
          label: g.gender,
          clicks: g.clicks,
          impressions: g.impressions,
          ctr:
            g.ctr > 0
              ? Number(g.ctr.toFixed(2))
              : g.impressions > 0
                ? Number(((g.clicks / g.impressions) * 100).toFixed(2))
                : 0,
        }))
      : age.map((a) => ({
          label: a.ageRange,
          clicks: a.clicks,
          impressions: a.impressions,
          ctr:
            a.ctr > 0
              ? Number(a.ctr.toFixed(2))
              : a.impressions > 0
                ? Number(((a.clicks / a.impressions) * 100).toFixed(2))
                : 0,
        }));

  const perfChartData: ChartDatum[] = audiencePerformance.map((p) => ({
    label: p.segment,
    clicks: p.clicks,
    impressions: p.impressions,
  }));

  const perfAnalytics = useMemo(() => {
    const totalClicks = audiencePerformance.reduce((sum, s) => sum + s.clicks, 0);
    const totalImpressions = audiencePerformance.reduce((sum, s) => sum + s.impressions, 0);
    const weightedAvgCtr =
      totalImpressions > 0
        ? Number(((totalClicks / totalImpressions) * 100).toFixed(2))
        : audiencePerformance.length > 0
          ? Number(
              (
                audiencePerformance.reduce((sum, s) => sum + s.ctr, 0) /
                audiencePerformance.length
              ).toFixed(2)
            )
          : 0;

    const rows = audiencePerformance.map((s) => {
      const ctr =
        s.ctr > 0
          ? Number(s.ctr.toFixed(2))
          : s.impressions > 0
            ? Number(((s.clicks / s.impressions) * 100).toFixed(2))
            : 0;
      return {
        segment: s.segment,
        clicks: s.clicks,
        impressions: s.impressions,
        ctr,
        clickShare: totalClicks > 0 ? (s.clicks / totalClicks) * 100 : 0,
        impressionShare: totalImpressions > 0 ? (s.impressions / totalImpressions) * 100 : 0,
      };
    });

    const sortedByClicks = [...rows].sort((a, b) => b.clicks - a.clicks);
    const maxCtr = Math.max(...rows.map((r) => r.ctr), weightedAvgCtr, 1);

    return {
      totalClicks,
      totalImpressions,
      weightedAvgCtr,
      rows,
      sortedByClicks,
      maxCtr,
    };
  }, [audiencePerformance]);

  const segmentChartData: ChartDatum[] = audienceSegments.map((s) => ({
    label: s.segment,
    clicks: s.clicks,
    impressions: s.impressions,
  }));

  const segmentAnalytics = useMemo(() => {
    const totalClicks = audienceSegments.reduce((sum, s) => sum + s.clicks, 0);
    const totalImpressions = audienceSegments.reduce((sum, s) => sum + s.impressions, 0);
    const weightedAvgCtr =
      totalImpressions > 0
        ? Number(((totalClicks / totalImpressions) * 100).toFixed(2))
        : audienceSegments.length > 0
          ? Number(
              (
                audienceSegments.reduce((sum, s) => sum + s.ctr, 0) / audienceSegments.length
              ).toFixed(2)
            )
          : 0;
    const avgImpressions =
      audienceSegments.length > 0 ? Math.round(totalImpressions / audienceSegments.length) : 0;

    const enriched: EnrichedSegment[] = audienceSegments.map((s) => {
      const ctr =
        s.ctr > 0
          ? Number(s.ctr.toFixed(2))
          : s.impressions > 0
            ? Number(((s.clicks / s.impressions) * 100).toFixed(2))
            : 0;
      const highImp = s.impressions >= avgImpressions;
      const highCtr = ctr >= weightedAvgCtr;
      let quadrant = '觀察區隔';
      let quadrantColor = '#94A3B8';
      if (highImp && highCtr) {
        quadrant = '主力受眾';
        quadrantColor = '#2563EB';
      } else if (!highImp && highCtr) {
        quadrant = '高潛力受眾';
        quadrantColor = '#0D9488';
      } else if (highImp && !highCtr) {
        quadrant = '曝光待優化';
        quadrantColor = '#D97706';
      }
      return {
        segment: s.segment,
        shortLabel: s.segment.length > 8 ? `${s.segment.slice(0, 8)}…` : s.segment,
        clicks: s.clicks,
        impressions: s.impressions,
        ctr,
        clickShare: totalClicks > 0 ? (s.clicks / totalClicks) * 100 : 0,
        impressionShare: totalImpressions > 0 ? (s.impressions / totalImpressions) * 100 : 0,
        quadrant,
        quadrantColor,
      };
    });

    const sortedByCtr = [...enriched].sort((a, b) => b.ctr - a.ctr);
    const sortedByClicks = [...enriched].sort((a, b) => b.clicks - a.clicks);
    const maxCtr = Math.max(...enriched.map((e) => e.ctr), weightedAvgCtr, 1);
    const maxImpressions = Math.max(...enriched.map((e) => e.impressions), 10);
    const topCtrSegment = sortedByCtr[0] ?? null;

    return {
      totalClicks,
      totalImpressions,
      weightedAvgCtr,
      avgImpressions,
      enriched,
      sortedByCtr,
      sortedByClicks,
      maxCtr,
      maxImpressions,
      topCtrSegment,
    };
  }, [audienceSegments]);

  return (
    <div className="space-y-6">
      {/* 1. Audience Performance (目標對象成效) — First */}
      <section aria-label="目標對象成效" className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">目標對象成效</h2>
            {audiencePerformance.length > 0 ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                <span>
                  總點擊{' '}
                  <span className="font-mono tabular-nums font-medium text-slate-800">
                    {formatNumber(perfAnalytics.totalClicks)}
                  </span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  總曝光{' '}
                  <span className="font-mono tabular-nums font-medium text-slate-800">
                    {formatNumber(perfAnalytics.totalImpressions)}
                  </span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  平均點閱率{' '}
                  <span className="font-mono tabular-nums font-medium text-blue-600">
                    {formatPercent(perfAnalytics.weightedAvgCtr)}
                  </span>
                </span>
              </div>
            ) : (
              <p className="text-xs text-slate-500 mt-0.5">
                各目標對象類型的點擊、曝光與點閱率成效總覽
              </p>
            )}
          </div>

          {audiencePerformance.length > 0 && (
            <div
              role="tablist"
              aria-label="切換目標對象成效圖表"
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={perfTab === 'bar'}
                onClick={() => setPerfTab('bar')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  perfTab === 'bar'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                點擊與曝光
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={perfTab === 'ctr'}
                onClick={() => setPerfTab('ctr')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  perfTab === 'ctr'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                點閱率
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={perfTab === 'share'}
                onClick={() => setPerfTab('share')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  perfTab === 'share'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                點擊占比
              </button>
            </div>
          )}
        </div>

        {audiencePerformance.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-slate-600">尚無目標對象成效資料</p>
            <p className="text-xs text-slate-400 mt-1">
              請至左側「匯入與管理資料」上傳目標對象成效報表 CSV 或 Excel 檔案
            </p>
          </div>
        ) : (
          <>
            {perfTab === 'bar' && (
              <div className="mt-6 h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={perfChartData}
                    margin={{ top: 12, right: 16, left: 4, bottom: 12 }}
                    barGap={6}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      interval={0}
                      tick={{ fontSize: 11, fill: '#334155' }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                      tickFormatter={(val: string) =>
                        val.length > 10 ? `${val.slice(0, 10)}…` : val
                      }
                    />
                    <YAxis
                      yAxisId="clicks"
                      orientation="left"
                      tick={{ fontSize: 11, fill: '#2563EB', fontFamily: 'var(--font-mono)' }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                      tickFormatter={(v) => formatCompact(Number(v))}
                    />
                    <YAxis
                      yAxisId="impressions"
                      orientation="right"
                      tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'var(--font-mono)' }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                      tickFormatter={(v) => formatCompact(Number(v))}
                    />
                    <Tooltip
                      cursor={{ fill: '#F8FAFC' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0].payload as ChartDatum;
                        return (
                          <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg shadow-lg text-xs space-y-1.5 min-w-[155px]">
                            <div className="font-medium border-b border-slate-700 pb-1">
                              {row.label}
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
                      iconType="square"
                      iconSize={10}
                      wrapperStyle={{ fontSize: '12px', color: '#475569' }}
                    />
                    <Bar
                      yAxisId="clicks"
                      dataKey="clicks"
                      name="點擊"
                      fill="#2563EB"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={42}
                    />
                    <Bar
                      yAxisId="impressions"
                      dataKey="impressions"
                      name="曝光"
                      fill="#94A3B8"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={42}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {perfTab === 'ctr' && (
              <div className="mt-6 h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={perfAnalytics.rows}
                    margin={{ top: 24, right: 20, left: 4, bottom: 12 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="segment"
                      interval={0}
                      tick={{ fontSize: 11, fill: '#334155' }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                      tickFormatter={(val: string) =>
                        val.length > 10 ? `${val.slice(0, 10)}…` : val
                      }
                    />
                    <YAxis
                      domain={[0, Number((perfAnalytics.maxCtr * 1.24).toFixed(2))]}
                      tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'var(--font-mono)' }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                      tickFormatter={(v) => `${Number(v).toFixed(1)}%`}
                    />
                    <ReferenceLine
                      y={perfAnalytics.weightedAvgCtr}
                      stroke="#0F172A"
                      strokeDasharray="4 4"
                      label={{
                        value: `平均 ${formatPercent(perfAnalytics.weightedAvgCtr)}`,
                        position: 'insideTopRight',
                        fill: '#0F172A',
                        fontSize: 11,
                      }}
                    />
                    <Tooltip
                      cursor={{ fill: '#F8FAFC' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0].payload as (typeof perfAnalytics.rows)[number];
                        return (
                          <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg shadow-lg text-xs space-y-1.5 min-w-[165px]">
                            <div className="font-medium border-b border-slate-700 pb-1">
                              {row.segment}
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-blue-300">點閱率</span>
                              <span className="font-mono tabular-nums font-medium">
                                {formatPercent(row.ctr)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-slate-300">點擊 / 曝光</span>
                              <span className="font-mono tabular-nums">
                                {formatNumber(row.clicks)} / {formatNumber(row.impressions)}
                              </span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="ctr" name="點閱率" radius={[4, 4, 0, 0]} maxBarSize={48}>
                      {perfAnalytics.rows.map((entry, idx) => (
                        <Cell
                          key={`${entry.segment}-${idx}`}
                          fill={entry.ctr >= perfAnalytics.weightedAvgCtr ? '#2563EB' : '#94A3B8'}
                        />
                      ))}
                      <LabelList
                        dataKey="ctr"
                        position="top"
                        formatter={(v: unknown) => formatPercent(Number(v ?? 0))}
                        style={{
                          fontSize: 11,
                          fill: '#334155',
                          fontFamily: 'var(--font-mono)',
                        }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {perfTab === 'share' && (
              <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-5 h-[250px] relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={perfAnalytics.sortedByClicks}
                        dataKey="clicks"
                        nameKey="segment"
                        cx="50%"
                        cy="50%"
                        innerRadius={62}
                        outerRadius={94}
                        paddingAngle={2}
                      >
                        {perfAnalytics.sortedByClicks.map((entry, idx) => (
                          <Cell
                            key={`${entry.segment}-${idx}`}
                            fill={SHARE_PALETTE[idx % SHARE_PALETTE.length]}
                            stroke="#FFFFFF"
                            strokeWidth={2}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const row = payload[0].payload as (typeof perfAnalytics.rows)[number];
                          return (
                            <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg shadow-lg text-xs space-y-1.5 min-w-[165px]">
                              <div className="font-medium border-b border-slate-700 pb-1">
                                {row.segment}
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-blue-300">點擊次數</span>
                                <span className="font-mono tabular-nums font-medium">
                                  {formatNumber(row.clicks)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-300">點擊占比</span>
                                <span className="font-mono tabular-nums">
                                  {formatPercent(row.clickShare)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-400">曝光占比</span>
                                <span className="font-mono tabular-nums">
                                  {formatPercent(row.impressionShare)}
                                </span>
                              </div>
                            </div>
                          );
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-[11px] text-slate-400">總點擊</span>
                    <span className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                      {formatNumber(perfAnalytics.totalClicks)}
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-7 space-y-3">
                  {perfAnalytics.sortedByClicks.map((row, idx) => (
                    <div key={`${row.segment}-${idx}`} className="space-y-1">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{
                              backgroundColor: SHARE_PALETTE[idx % SHARE_PALETTE.length],
                            }}
                          />
                          <span className="font-medium text-slate-800 truncate">
                            {row.segment}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                          <span className="text-slate-900 font-medium">
                            {formatPercent(row.clickShare)}
                          </span>
                          <span className="text-slate-400 text-[11px]">
                            {formatNumber(row.clicks)} 次點擊
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, Math.max(row.clickShare, 1.5))}%`,
                            backgroundColor: SHARE_PALETTE[idx % SHARE_PALETTE.length],
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Collapsible Details Table for 目標對象成效 */}
            <div className="mt-5 pt-3 border-t border-slate-100">
              <button
                type="button"
                aria-expanded={isPerfTableOpen}
                onClick={() => setIsPerfTableOpen((prev) => !prev)}
                className="w-full flex items-center justify-between py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
              >
                <span>
                  {isPerfTableOpen ? '收合目標對象成效詳細表格' : '展開目標對象成效詳細表格'}（
                  {perfAnalytics.rows.length} 筆）
                </span>
                {isPerfTableOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </button>

              {isPerfTableOpen && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-100">
                        <th className="text-left font-medium py-2 pr-3">目標對象</th>
                        <th className="text-right font-medium py-2 px-3">點擊</th>
                        <th className="text-right font-medium py-2 px-3">曝光</th>
                        <th className="text-right font-medium py-2 px-3">點閱率</th>
                        <th className="text-right font-medium py-2 px-3">點擊占比</th>
                        {onReorderAudiencePerformance && (
                          <th className="text-right font-medium py-2 pl-2 whitespace-nowrap">
                            順序
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {perfAnalytics.rows.map((row, idx) => (
                        <tr
                          key={`${row.segment}-${idx}`}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-2.5 pr-3 font-medium text-slate-800 whitespace-nowrap">
                            {row.segment}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                            {formatNumber(row.clicks)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                            {formatNumber(row.impressions)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {formatPercent(row.ctr)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                            {formatPercent(row.clickShare)}
                          </td>
                          {onReorderAudiencePerformance && (
                            <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => onReorderAudiencePerformance(idx, idx - 1)}
                                  aria-label={`將 ${row.segment} 上移`}
                                  className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-25 disabled:cursor-not-allowed rounded transition-colors"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === perfAnalytics.rows.length - 1}
                                  onClick={() => onReorderAudiencePerformance(idx, idx + 1)}
                                  aria-label={`將 ${row.segment} 下移`}
                                  className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-25 disabled:cursor-not-allowed rounded transition-colors"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* 2. Unified Audience Segment Performance (目標對象區隔) — Second */}
      <section aria-label="目標對象區隔" className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">目標對象區隔</h2>
            {audienceSegments.length > 0 ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                <span>
                  整體平均點閱率{' '}
                  <span className="font-mono tabular-nums font-medium text-slate-800">
                    {formatPercent(segmentAnalytics.weightedAvgCtr)}
                  </span>
                </span>
                {segmentAnalytics.topCtrSegment && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      最高效率：
                      <span className="text-slate-800 font-medium">
                        {segmentAnalytics.topCtrSegment.segment}
                      </span>{' '}
                      <span className="font-mono tabular-nums text-blue-600 font-medium">
                        ({formatPercent(segmentAnalytics.topCtrSegment.ctr)})
                      </span>
                    </span>
                  </>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500 mt-0.5">
                各目標對象區隔的點擊、曝光與效率分析
              </p>
            )}
          </div>

          {audienceSegments.length > 0 && (
            <div
              role="tablist"
              aria-label="切換目標對象區隔分析圖表"
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={analysisTab === 'bar'}
                onClick={() => setAnalysisTab('bar')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  analysisTab === 'bar'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                點擊與曝光
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={analysisTab === 'ctr'}
                onClick={() => setAnalysisTab('ctr')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  analysisTab === 'ctr'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                點閱率排行
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={analysisTab === 'quadrant'}
                onClick={() => setAnalysisTab('quadrant')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  analysisTab === 'quadrant'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                成效四象限
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={analysisTab === 'share'}
                onClick={() => setAnalysisTab('share')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  analysisTab === 'share'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                點擊占比
              </button>
            </div>
          )}
        </div>

        {audienceSegments.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-slate-600">尚無目標對象區隔資料</p>
            <p className="text-xs text-slate-400 mt-1">
              請至左側「匯入與管理資料」上傳目標對象區隔報表 CSV 或 Excel 檔案
            </p>
          </div>
        ) : (
          <>
            {analysisTab === 'bar' && (
              <div className="mt-6 h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={segmentChartData}
                    margin={{ top: 12, right: 16, left: 4, bottom: 12 }}
                    barGap={6}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      interval={0}
                      tick={{ fontSize: 11, fill: '#334155' }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                      tickFormatter={(val: string) =>
                        val.length > 9 ? `${val.slice(0, 9)}…` : val
                      }
                    />
                    <YAxis
                      yAxisId="clicks"
                      orientation="left"
                      tick={{ fontSize: 11, fill: '#2563EB', fontFamily: 'var(--font-mono)' }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                      tickFormatter={(v) => formatCompact(Number(v))}
                    />
                    <YAxis
                      yAxisId="impressions"
                      orientation="right"
                      tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'var(--font-mono)' }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                      tickFormatter={(v) => formatCompact(Number(v))}
                    />
                    <Tooltip
                      cursor={{ fill: '#F8FAFC' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0].payload as ChartDatum;
                        return (
                          <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg shadow-lg text-xs space-y-1.5 min-w-[155px]">
                            <div className="font-medium border-b border-slate-700 pb-1">
                              {row.label}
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
                      iconType="square"
                      iconSize={10}
                      wrapperStyle={{ fontSize: '12px', color: '#475569' }}
                    />
                    <Bar
                      yAxisId="clicks"
                      dataKey="clicks"
                      name="點擊"
                      fill="#2563EB"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={36}
                    />
                    <Bar
                      yAxisId="impressions"
                      dataKey="impressions"
                      name="曝光"
                      fill="#94A3B8"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {analysisTab === 'ctr' && (
              <div className="mt-5">
                <div
                  className="w-full"
                  style={{
                    height: `${Math.max(250, segmentAnalytics.sortedByCtr.length * 42 + 44)}px`,
                  }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={segmentAnalytics.sortedByCtr}
                      layout="vertical"
                      margin={{ top: 20, right: 56, left: 8, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                      <XAxis
                        type="number"
                        domain={[0, Number((segmentAnalytics.maxCtr * 1.22).toFixed(2))]}
                        tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'var(--font-mono)' }}
                        axisLine={{ stroke: '#E2E8F0' }}
                        tickLine={false}
                        tickFormatter={(v) => `${Number(v).toFixed(1)}%`}
                      />
                      <YAxis
                        type="category"
                        dataKey="segment"
                        width={142}
                        tick={{ fontSize: 11, fill: '#334155' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val: string) =>
                          val.length > 10 ? `${val.slice(0, 10)}…` : val
                        }
                      />
                      <ReferenceLine
                        x={segmentAnalytics.weightedAvgCtr}
                        stroke="#0F172A"
                        strokeDasharray="4 4"
                        label={{
                          value: `平均 ${formatPercent(segmentAnalytics.weightedAvgCtr)}`,
                          position: 'top',
                          fill: '#0F172A',
                          fontSize: 11,
                        }}
                      />
                      <Tooltip
                        cursor={{ fill: '#F8FAFC' }}
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const row = payload[0].payload as EnrichedSegment;
                          const diff = row.ctr - segmentAnalytics.weightedAvgCtr;
                          return (
                            <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg shadow-lg text-xs space-y-1.5 min-w-[175px]">
                              <div className="font-medium border-b border-slate-700 pb-1">
                                {row.segment}
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-blue-300">點閱率</span>
                                <span className="font-mono tabular-nums font-medium">
                                  {formatPercent(row.ctr)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-400">與平均差距</span>
                                <span className="font-mono tabular-nums">
                                  {diff >= 0 ? '+' : ''}
                                  {diff.toFixed(2)}%
                                </span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-300">點擊 / 曝光</span>
                                <span className="font-mono tabular-nums">
                                  {formatNumber(row.clicks)} / {formatNumber(row.impressions)}
                                </span>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="ctr" name="點閱率" radius={[0, 4, 4, 0]} maxBarSize={22}>
                        {segmentAnalytics.sortedByCtr.map((entry, idx) => (
                          <Cell
                            key={`${entry.segment}-${idx}`}
                            fill={
                              entry.ctr >= segmentAnalytics.weightedAvgCtr
                                ? '#2563EB'
                                : '#94A3B8'
                            }
                          />
                        ))}
                        <LabelList
                          dataKey="ctr"
                          position="right"
                          formatter={(v: unknown) => formatPercent(Number(v ?? 0))}
                          style={{
                            fontSize: 11,
                            fill: '#334155',
                            fontFamily: 'var(--font-mono)',
                          }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                    高於或等於整體平均
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" />
                    低於整體平均
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 border-t border-dashed border-slate-900 inline-block" />
                    整體加權平均基準線
                  </span>
                </div>
              </div>
            )}

            {analysisTab === 'quadrant' && (
              <div className="mt-5">
                <div className="h-[320px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 24, right: 28, left: 4, bottom: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis
                        type="number"
                        dataKey="impressions"
                        name="曝光"
                        domain={[0, Math.ceil(segmentAnalytics.maxImpressions * 1.18)]}
                        tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'var(--font-mono)' }}
                        axisLine={{ stroke: '#E2E8F0' }}
                        tickLine={false}
                        tickFormatter={(v) => formatCompact(Number(v))}
                        label={{
                          value: '曝光次數',
                          position: 'insideBottomRight',
                          offset: -8,
                          fill: '#64748B',
                          fontSize: 11,
                        }}
                      />
                      <YAxis
                        type="number"
                        dataKey="ctr"
                        name="點閱率"
                        domain={[0, Number((segmentAnalytics.maxCtr * 1.24).toFixed(2))]}
                        tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'var(--font-mono)' }}
                        axisLine={false}
                        tickLine={false}
                        width={52}
                        tickFormatter={(v) => `${Number(v).toFixed(1)}%`}
                      />
                      <ZAxis type="number" dataKey="clicks" range={[110, 440]} name="點擊" />
                      <ReferenceLine
                        x={segmentAnalytics.avgImpressions}
                        stroke="#94A3B8"
                        strokeDasharray="4 4"
                        label={{
                          value: `平均曝光 ${formatCompact(segmentAnalytics.avgImpressions)}`,
                          position: 'top',
                          fill: '#64748B',
                          fontSize: 10,
                        }}
                      />
                      <ReferenceLine
                        y={segmentAnalytics.weightedAvgCtr}
                        stroke="#94A3B8"
                        strokeDasharray="4 4"
                        label={{
                          value: `平均點閱率 ${formatPercent(segmentAnalytics.weightedAvgCtr)}`,
                          position: 'insideTopRight',
                          fill: '#64748B',
                          fontSize: 10,
                        }}
                      />
                      <Tooltip
                        cursor={{ strokeDasharray: '3 3', stroke: '#CBD5E1' }}
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const row = payload[0].payload as EnrichedSegment;
                          return (
                            <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg shadow-lg text-xs space-y-1.5 min-w-[180px]">
                              <div className="font-medium border-b border-slate-700 pb-1">
                                {row.segment}
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-400">象限定位</span>
                                <span className="font-medium text-white">{row.quadrant}</span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-blue-300">點閱率</span>
                                <span className="font-mono tabular-nums font-medium">
                                  {formatPercent(row.ctr)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-300">點擊</span>
                                <span className="font-mono tabular-nums">
                                  {formatNumber(row.clicks)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-300">曝光</span>
                                <span className="font-mono tabular-nums">
                                  {formatNumber(row.impressions)}
                                </span>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Scatter name="目標對象區隔" data={segmentAnalytics.enriched}>
                        {segmentAnalytics.enriched.map((entry, idx) => (
                          <Cell
                            key={`${entry.segment}-${idx}`}
                            fill={entry.quadrantColor}
                            fillOpacity={0.85}
                            stroke="#FFFFFF"
                            strokeWidth={1.5}
                          />
                        ))}
                        <LabelList
                          dataKey="shortLabel"
                          position="top"
                          offset={10}
                          style={{ fontSize: 10, fill: '#334155' }}
                        />
                      </Scatter>
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
                    主力受眾（高曝光・高點閱）
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-teal-600 inline-block" />
                    高潛力受眾（低曝光・高點閱）
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" />
                    曝光待優化（高曝光・低點閱）
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-400 inline-block" />
                    觀察區隔（低曝光・低點閱）
                  </span>
                </div>
              </div>
            )}

            {analysisTab === 'share' && (
              <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-5 h-[260px] relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={segmentAnalytics.sortedByClicks}
                        dataKey="clicks"
                        nameKey="segment"
                        cx="50%"
                        cy="50%"
                        innerRadius={64}
                        outerRadius={98}
                        paddingAngle={2}
                      >
                        {segmentAnalytics.sortedByClicks.map((entry, idx) => (
                          <Cell
                            key={`${entry.segment}-${idx}`}
                            fill={SHARE_PALETTE[idx % SHARE_PALETTE.length]}
                            stroke="#FFFFFF"
                            strokeWidth={2}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const row = payload[0].payload as EnrichedSegment;
                          return (
                            <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg shadow-lg text-xs space-y-1.5 min-w-[165px]">
                              <div className="font-medium border-b border-slate-700 pb-1">
                                {row.segment}
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-blue-300">點擊次數</span>
                                <span className="font-mono tabular-nums font-medium">
                                  {formatNumber(row.clicks)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-300">點擊占比</span>
                                <span className="font-mono tabular-nums">
                                  {formatPercent(row.clickShare)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-400">曝光占比</span>
                                <span className="font-mono tabular-nums">
                                  {formatPercent(row.impressionShare)}
                                </span>
                              </div>
                            </div>
                          );
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-[11px] text-slate-400">總點擊</span>
                    <span className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                      {formatNumber(segmentAnalytics.totalClicks)}
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-7 space-y-3">
                  {segmentAnalytics.sortedByClicks.map((row, idx) => (
                    <div key={`${row.segment}-${idx}`} className="space-y-1">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{
                              backgroundColor: SHARE_PALETTE[idx % SHARE_PALETTE.length],
                            }}
                          />
                          <span className="font-medium text-slate-800 truncate">
                            {row.segment}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                          <span className="text-slate-900 font-medium">
                            {formatPercent(row.clickShare)}
                          </span>
                          <span className="text-slate-400 text-[11px]">
                            {formatNumber(row.clicks)} 次點擊
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, Math.max(row.clickShare, 1.5))}%`,
                            backgroundColor: SHARE_PALETTE[idx % SHARE_PALETTE.length],
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Collapsible Details Table */}
            <div className="mt-5 pt-3 border-t border-slate-100">
              <button
                type="button"
                aria-expanded={isSegmentTableOpen}
                onClick={() => setIsSegmentTableOpen((prev) => !prev)}
                className="w-full flex items-center justify-between py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
              >
                <span>
                  {isSegmentTableOpen ? '收合目標對象詳細表格' : '展開目標對象詳細表格'}（
                  {segmentAnalytics.enriched.length} 個區隔）
                </span>
                {isSegmentTableOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </button>

              {isSegmentTableOpen && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-100">
                        <th className="text-left font-medium py-2 pr-3">目標對象區隔</th>
                        <th className="text-right font-medium py-2 px-3">點擊</th>
                        <th className="text-right font-medium py-2 px-3">曝光</th>
                        <th className="text-right font-medium py-2 px-3">點閱率</th>
                        <th className="text-right font-medium py-2 px-3">點擊占比</th>
                        <th className="text-right font-medium py-2 px-3">象限定位</th>
                        {onReorderAudienceSegments && (
                          <th className="text-right font-medium py-2 pl-2 whitespace-nowrap">
                            順序
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {segmentAnalytics.enriched.map((seg, idx) => (
                        <tr
                          key={`${seg.segment}-${idx}`}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-2.5 pr-3 font-medium text-slate-800 whitespace-nowrap">
                            {seg.segment}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                            {formatNumber(seg.clicks)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                            {formatNumber(seg.impressions)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {formatPercent(seg.ctr)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                            {formatPercent(seg.clickShare)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600 whitespace-nowrap">
                            {seg.quadrant}
                          </td>
                          {onReorderAudienceSegments && (
                            <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => onReorderAudienceSegments(idx, idx - 1)}
                                  aria-label={`將 ${seg.segment} 上移`}
                                  className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-25 disabled:cursor-not-allowed rounded transition-colors"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === segmentAnalytics.enriched.length - 1}
                                  onClick={() => onReorderAudienceSegments(idx, idx + 1)}
                                  aria-label={`將 ${seg.segment} 下移`}
                                  className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-25 disabled:cursor-not-allowed rounded transition-colors"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* 2. Gender & Age Unified Bar Chart + Collapsible Table (目標客層) — Second */}
      <section aria-label="目標客層：性別與年齡" className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">目標客層</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              切換檢視性別與年齡的點擊與曝光分布
            </p>
          </div>

          <div
            role="tablist"
            aria-label="切換目標客層維度"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'gender'}
              onClick={() => setActiveTab('gender')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'gender'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              性別
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'age'}
              onClick={() => setActiveTab('age')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'age'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              年齡
            </button>
          </div>
        </div>

        {chartData.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-slate-600">
              尚無{activeTab === 'gender' ? '性別' : '年齡'}客層資料
            </p>
            <button
              type="button"
              onClick={() => onRequestUpload(activeTab)}
              className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              匯入{activeTab === 'gender' ? '性別' : '年齡'}報表
            </button>
          </div>
        ) : (
          <>
            <div className="mt-6 h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 12, right: 16, left: 4, bottom: 4 }}
                  barGap={8}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: '#334155' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="clicks"
                    orientation="left"
                    tick={{ fontSize: 11, fill: '#2563EB', fontFamily: 'var(--font-mono)' }}
                    axisLine={false}
                    tickLine={false}
                    width={56}
                    tickFormatter={(v) => formatCompact(Number(v))}
                  />
                  <YAxis
                    yAxisId="impressions"
                    orientation="right"
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'var(--font-mono)' }}
                    axisLine={false}
                    tickLine={false}
                    width={56}
                    tickFormatter={(v) => formatCompact(Number(v))}
                  />
                  <Tooltip
                    cursor={{ fill: '#F8FAFC' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const row = payload[0].payload as DemographicChartDatum;
                      return (
                        <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg shadow-lg text-xs space-y-1.5 min-w-[150px]">
                          <div className="font-medium border-b border-slate-700 pb-1">
                            {row.label}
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
                    iconType="square"
                    iconSize={10}
                    wrapperStyle={{ fontSize: '12px', color: '#475569' }}
                  />
                  <Bar
                    yAxisId="clicks"
                    dataKey="clicks"
                    name="點擊"
                    fill="#2563EB"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={42}
                  />
                  <Bar
                    yAxisId="impressions"
                    dataKey="impressions"
                    name="曝光"
                    fill="#94A3B8"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Collapsible Demographic Details Table */}
            <div className="mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                aria-expanded={isDemographicTableOpen}
                onClick={() => setIsDemographicTableOpen((prev) => !prev)}
                className="w-full flex items-center justify-between py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
              >
                <span>
                  {isDemographicTableOpen
                    ? `收合${activeTab === 'gender' ? '性別' : '年齡'}詳細表格`
                    : `展開${activeTab === 'gender' ? '性別' : '年齡'}詳細表格`}
                  （{chartData.length} 筆）
                </span>
                {isDemographicTableOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </button>

              {isDemographicTableOpen && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-100">
                        <th className="text-left font-medium py-2 pr-3">
                          {activeTab === 'gender' ? '性別' : '年齡區間'}
                        </th>
                        <th className="text-right font-medium py-2 px-3">點擊</th>
                        <th className="text-right font-medium py-2 px-3">曝光</th>
                        <th className="text-right font-medium py-2 pl-3">點閱率</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {chartData.map((row) => (
                        <tr key={row.label} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 pr-3 font-medium text-slate-800 whitespace-nowrap">
                            {row.label}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                            {formatNumber(row.clicks)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                            {formatNumber(row.impressions)}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-700">
                            {formatPercent(row.ctr)}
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
      </section>
    </div>
  );
}
