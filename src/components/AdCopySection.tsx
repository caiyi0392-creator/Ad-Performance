import { useMemo, useState } from 'react';
import { Search, Upload } from 'lucide-react';
import type { AdCopyPerformance, SectionKey } from '../types/ads';
import { formatNumber } from '../utils/formatters';

interface AdCopySectionProps {
  headlines: AdCopyPerformance[];
  descriptions: AdCopyPerformance[];
  onRequestUpload: (section: SectionKey) => void;
}

export function AdCopySection({
  headlines,
  descriptions,
  onRequestUpload,
}: AdCopySectionProps) {
  const [activeTab, setActiveTab] = useState<'headlines' | 'descriptions'>('headlines');
  const [headlineCategory, setHeadlineCategory] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [previewHeadlineIdx, setPreviewHeadlineIdx] = useState(0);
  const [previewDescIdx, setPreviewDescIdx] = useState(0);

  const dynamicHeadlineCategories = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of headlines) {
      if (item.category && !seen.has(item.category)) {
        seen.add(item.category);
        list.push(item.category);
      }
    }
    return list;
  }, [headlines]);

  const indexedHeadlines = useMemo(
    () =>
      headlines.map((item, idx) => ({
        item,
        originalIdx: idx,
        category: item.category ?? '',
      })),
    [headlines]
  );

  // Top 5 headlines by clicks & top 5 headlines by impressions
  const { topClicksRankMap, topImpressionsRankMap } = useMemo(() => {
    const clicksRanked = indexedHeadlines
      .filter((e) => e.item.clicks > 0)
      .sort((a, b) => b.item.clicks - a.item.clicks || b.item.impressions - a.item.impressions)
      .slice(0, 5);
    const impressionsRanked = indexedHeadlines
      .filter((e) => e.item.impressions > 0)
      .sort((a, b) => b.item.impressions - a.item.impressions || b.item.clicks - a.item.clicks)
      .slice(0, 5);

    const clicksMap = new Map<number, number>();
    clicksRanked.forEach((e, i) => clicksMap.set(e.originalIdx, i + 1));

    const imprMap = new Map<number, number>();
    impressionsRanked.forEach((e, i) => imprMap.set(e.originalIdx, i + 1));

    return { topClicksRankMap: clicksMap, topImpressionsRankMap: imprMap };
  }, [indexedHeadlines]);

  // Single best description (highest clicks, tie-break by impressions, fallback to '最佳' rating)
  const bestDescriptionIdx = useMemo(() => {
    if (descriptions.length === 0) return -1;
    const withMetrics = descriptions
      .map((item, idx) => ({ item, idx }))
      .filter((e) => e.item.clicks > 0 || e.item.impressions > 0);
    if (withMetrics.length > 0) {
      withMetrics.sort(
        (a, b) => b.item.clicks - a.item.clicks || b.item.impressions - a.item.impressions
      );
      return withMetrics[0].idx;
    }
    const ratedBest = descriptions.findIndex((d) => d.rating === '最佳');
    return ratedBest !== -1 ? ratedBest : 0;
  }, [descriptions]);

  const headlineCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: indexedHeadlines.length };
    for (const entry of indexedHeadlines) {
      if (entry.category) {
        counts[entry.category] = (counts[entry.category] ?? 0) + 1;
      }
    }
    return counts;
  }, [indexedHeadlines]);

  const resolvedHeadlineCategory =
    headlineCategory === 'all' || dynamicHeadlineCategories.includes(headlineCategory)
      ? headlineCategory
      : 'all';

  const filteredHeadlines = useMemo(() => {
    const q = query.trim().toLowerCase();
    return indexedHeadlines.filter((entry) => {
      if (resolvedHeadlineCategory !== 'all' && entry.category !== resolvedHeadlineCategory) {
        return false;
      }
      if (!q) return true;
      return (
        entry.item.text.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
      );
    });
  }, [indexedHeadlines, resolvedHeadlineCategory, query]);

  const groupedHeadlines = useMemo(() => {
    if (resolvedHeadlineCategory !== 'all' || dynamicHeadlineCategories.length === 0) return null;
    const groups: { title: string; entries: typeof filteredHeadlines }[] = [];

    for (const cat of dynamicHeadlineCategories) {
      const entries = filteredHeadlines.filter((e) => e.category === cat);
      if (entries.length > 0) {
        groups.push({ title: cat, entries });
      }
    }

    const others = filteredHeadlines.filter((e) => !e.category);
    if (others.length > 0) {
      groups.push({ title: '其他廣告標題', entries: others });
    }

    return groups.length > 0 ? groups : null;
  }, [resolvedHeadlineCategory, dynamicHeadlineCategories, filteredHeadlines]);

  const filteredDescriptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return descriptions
      .map((item, idx) => ({ item, originalIdx: idx }))
      .filter((entry) => (!q ? true : entry.item.text.toLowerCase().includes(q)));
  }, [descriptions, query]);

  const primaryHeadline = headlines[previewHeadlineIdx] ?? headlines[0];
  const secondaryHeadline =
    headlines.find((_, i) => i !== previewHeadlineIdx) ?? headlines[1];
  const primaryDescription = descriptions[previewDescIdx] ?? descriptions[0];

  const itemsCount = activeTab === 'headlines' ? headlines.length : descriptions.length;
  const filteredCount =
    activeTab === 'headlines' ? filteredHeadlines.length : filteredDescriptions.length;

  const renderHeadlineItem = (item: AdCopyPerformance, originalIdx: number, compact = false) => {
    const isPreviewing = originalIdx === previewHeadlineIdx;
    const clickRank = topClicksRankMap.get(originalIdx);
    const imprRank = topImpressionsRankMap.get(originalIdx);

    return (
      <li key={`${item.text}-${originalIdx}`}>
        <button
          type="button"
          onClick={() => setPreviewHeadlineIdx(originalIdx)}
          className={`group w-full text-left ${compact ? 'py-2.5' : 'py-3'} px-2 rounded-lg transition-colors flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1.5 ${
            isPreviewing ? 'bg-blue-50/60' : 'hover:bg-slate-50/80'
          }`}
        >
          <span className="text-xs font-mono tabular-nums text-slate-400 w-6 shrink-0">
            {String(originalIdx + 1).padStart(2, '0')}
          </span>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 flex-1 min-w-0">
            <span className="text-sm font-medium text-slate-900 leading-relaxed">
              {item.text}
            </span>
            {clickRank !== undefined && (
              <span className="inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium text-blue-700 bg-blue-50 rounded-sm whitespace-nowrap shrink-0">
                點擊前5 (#{clickRank})
              </span>
            )}
            {imprRank !== undefined && (
              <span className="inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium text-teal-700 bg-teal-50 rounded-sm whitespace-nowrap shrink-0">
                曝光前5 (#{imprRank})
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0 ml-auto">
            <span className="inline-flex items-center gap-3 text-xs font-mono tabular-nums opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 whitespace-nowrap">
              <span className="text-slate-500">
                點擊 <strong className="font-semibold text-blue-600">{formatNumber(item.clicks)}</strong>
              </span>
              <span className="text-slate-500">
                曝光 <strong className="font-semibold text-slate-800">{formatNumber(item.impressions)}</strong>
              </span>
            </span>
            {isPreviewing && (
              <span className="text-xs text-blue-600 font-medium shrink-0">
                預覽中
              </span>
            )}
          </div>
        </button>
      </li>
    );
  };

  return (
    <section aria-label="廣告標題與廣告說明" className="space-y-6">
      {/* Search Ad Preview assembled from headlines and descriptions */}
      {(primaryHeadline || primaryDescription) && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">搜尋廣告文案預覽</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                點擊下方列表中的標題或說明即可即時切換預覽組合，滑鼠移至項目可檢視點擊與曝光
              </p>
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              標題 {headlines.length} 組 · 說明 {descriptions.length} 組
            </div>
          </div>

          <div className="mt-4 max-w-2xl">
            <div className="text-xs text-slate-700 font-medium">贊助商廣告</div>
            <div className="mt-0.5 text-xs text-slate-500 font-mono">
              https://example.com
            </div>
            <h3 className="mt-1.5 text-lg font-medium text-blue-700 leading-snug">
              {primaryHeadline?.text ?? '尚未匯入廣告標題'}
              {secondaryHeadline ? ` | ${secondaryHeadline.text}` : ''}
            </h3>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              {primaryDescription?.text ?? '尚未匯入廣告說明文案'}
            </p>
          </div>
        </div>
      )}

      {/* Headlines & Descriptions List */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col gap-3 pb-4 border-b border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="切換廣告標題或說明"
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'headlines'}
                onClick={() => setActiveTab('headlines')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'headlines'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                廣告標題 ({headlines.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'descriptions'}
                onClick={() => setActiveTab('descriptions')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'descriptions'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                廣告說明 ({descriptions.length})
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={activeTab === 'headlines' ? '搜尋標題文案...' : '搜尋說明文案...'}
                aria-label="搜尋廣告文案"
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 w-full sm:w-56"
              />
            </div>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            品牌識別與核心定位｜實戰教學與產學特色｜國際視野與雙聯優勢｜標竿參訪與跨界體驗
          </p>

          {/* Dynamic Headline Category Shortcut Buttons */}
          {activeTab === 'headlines' && headlines.length > 0 && dynamicHeadlineCategories.length > 0 && (
            <div
              role="tablist"
              aria-label="廣告標題分類快捷篩選"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
            >
              {['all', ...dynamicHeadlineCategories].map((catKey) => {
                const count = headlineCategoryCounts[catKey] ?? 0;
                const isActive = resolvedHeadlineCategory === catKey;
                return (
                  <button
                    key={catKey}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setHeadlineCategory(catKey)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {catKey === 'all' ? '全部' : catKey}
                    <span className="ml-1.5 font-mono tabular-nums text-[11px] text-slate-400">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {itemsCount === 0 ? (
          <div className="py-14 text-center">
            <p className="text-sm text-slate-600">
              尚無{activeTab === 'headlines' ? '廣告標題' : '廣告說明'}資料
            </p>
            <button
              type="button"
              onClick={() => onRequestUpload(activeTab)}
              className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              匯入{activeTab === 'headlines' ? '廣告標題' : '廣告說明'}報表
            </button>
          </div>
        ) : filteredCount === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            找不到符合「{query}」的文案
          </div>
        ) : activeTab === 'headlines' && groupedHeadlines ? (
          <div className="mt-5 space-y-6">
            {groupedHeadlines.map((group) => (
              <div key={group.title}>
                <div className="flex items-baseline gap-2 pb-2 border-b border-slate-100">
                  <h3 className="text-xs font-semibold text-slate-800">{group.title}</h3>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 ml-auto">
                    {group.entries.length} 組
                  </span>
                </div>
                <ul className="mt-1 divide-y divide-slate-100">
                  {group.entries.map(({ item, originalIdx }) =>
                    renderHeadlineItem(item, originalIdx, true)
                  )}
                </ul>
              </div>
            ))}
          </div>
        ) : activeTab === 'headlines' ? (
          <ul className="mt-2 divide-y divide-slate-100">
            {filteredHeadlines.map(({ item, originalIdx }) =>
              renderHeadlineItem(item, originalIdx, false)
            )}
          </ul>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {filteredDescriptions.map(({ item, originalIdx }) => {
              const isPreviewing = originalIdx === previewDescIdx;
              const isBest = originalIdx === bestDescriptionIdx;
              return (
                <li key={`${item.text}-${originalIdx}`}>
                  <button
                    type="button"
                    onClick={() => setPreviewDescIdx(originalIdx)}
                    className={`group w-full text-left py-3 px-2 rounded-lg transition-colors flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1.5 ${
                      isPreviewing ? 'bg-blue-50/60' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <span className="text-xs font-mono tabular-nums text-slate-400 w-6 shrink-0">
                      {String(originalIdx + 1).padStart(2, '0')}
                    </span>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 flex-1 min-w-0">
                      <span className="text-sm font-medium text-slate-900 leading-relaxed">
                        {item.text}
                      </span>
                      {isBest && (
                        <span className="inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium text-amber-700 bg-amber-50 rounded-sm whitespace-nowrap shrink-0">
                          最佳
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-auto">
                      <span className="inline-flex items-center gap-3 text-xs font-mono tabular-nums opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 whitespace-nowrap">
                        <span className="text-slate-500">
                          點擊 <strong className="font-semibold text-blue-600">{formatNumber(item.clicks)}</strong>
                        </span>
                        <span className="text-slate-500">
                          曝光 <strong className="font-semibold text-slate-800">{formatNumber(item.impressions)}</strong>
                        </span>
                      </span>
                      {isPreviewing && (
                        <span className="text-xs text-blue-600 font-medium shrink-0">
                          預覽中
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
