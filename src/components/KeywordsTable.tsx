import { useMemo, useState } from 'react';
import { Search, Upload } from 'lucide-react';
import type { KeywordPerformance, SectionKey } from '../types/ads';

interface KeywordsTableProps {
  keywords: KeywordPerformance[];
  onRequestUpload: (section: SectionKey) => void;
}

export function KeywordsTable({
  keywords,
  onRequestUpload,
}: KeywordsTableProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const dynamicCategories = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const kw of keywords) {
      if (kw.category && !seen.has(kw.category)) {
        seen.add(kw.category);
        list.push(kw.category);
      }
    }
    return list;
  }, [keywords]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: keywords.length };
    for (const kw of keywords) {
      if (kw.category) {
        counts[kw.category] = (counts[kw.category] ?? 0) + 1;
      }
    }
    return counts;
  }, [keywords]);

  const resolvedActiveCategory =
    activeCategory === 'all' || dynamicCategories.includes(activeCategory)
      ? activeCategory
      : 'all';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return keywords.filter((k) => {
      if (resolvedActiveCategory !== 'all' && k.category !== resolvedActiveCategory) {
        return false;
      }
      if (!q) return true;
      return (
        k.keyword.toLowerCase().includes(q) ||
        (k.category && k.category.toLowerCase().includes(q))
      );
    });
  }, [keywords, query, resolvedActiveCategory]);

  // Group items when showing "全部" and categories exist
  const groupedSections = useMemo(() => {
    if (resolvedActiveCategory !== 'all' || dynamicCategories.length === 0) return null;
    const groups: { title: string; items: KeywordPerformance[] }[] = [];

    for (const cat of dynamicCategories) {
      const items = filtered.filter((k) => k.category === cat);
      if (items.length > 0) {
        groups.push({ title: cat, items });
      }
    }

    const others = filtered.filter((k) => !k.category);
    if (others.length > 0) {
      groups.push({ title: '其他關鍵字', items: others });
    }

    return groups.length > 0 ? groups : null;
  }, [resolvedActiveCategory, dynamicCategories, filtered]);

  return (
    <section aria-label="搜尋關鍵字" className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-col gap-4 pb-4 border-b border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">搜尋關鍵字</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              共 <span className="font-mono tabular-nums">{filtered.length}</span> 組關鍵字
            </p>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="篩選關鍵字..."
              aria-label="篩選搜尋關鍵字"
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 w-full sm:w-56"
            />
          </div>
        </div>

        {/* Dynamic Keyword Category Shortcut Buttons */}
        {keywords.length > 0 && dynamicCategories.length > 0 && (
          <div
            role="tablist"
            aria-label="搜尋關鍵字分類快捷篩選"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
          >
            {['all', ...dynamicCategories].map((catKey) => {
              const count = categoryCounts[catKey] ?? 0;
              const isActive = resolvedActiveCategory === catKey;
              return (
                <button
                  key={catKey}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCategory(catKey)}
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

      {keywords.length === 0 ? (
        <div className="py-14 text-center">
          <p className="text-sm text-slate-600">尚無搜尋關鍵字資料</p>
          <button
            type="button"
            onClick={() => onRequestUpload('keywords')}
            className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            匯入搜尋關鍵字報表
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-500">
          找不到符合條件的關鍵字
        </div>
      ) : groupedSections ? (
        <div className="mt-5 space-y-6">
          {groupedSections.map((group) => (
            <div key={group.title}>
              <div className="flex items-baseline gap-2 pb-2.5 border-b border-slate-100">
                <h3 className="text-xs font-semibold text-slate-800">
                  {group.title === '研究所資訊探索'
                    ? `${group.title}（間接相關）`
                    : group.title === '特定系所資訊搜尋'
                      ? `${group.title}（直接相關）`
                      : group.title}
                </h3>
                <span className="text-[11px] font-mono tabular-nums text-slate-400 ml-auto">
                  {group.items.length} 組
                </span>
              </div>
              <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6">
                {group.items.map((kw, idx) => (
                  <li
                    key={`${kw.keyword}-${idx}`}
                    className="py-2 border-b border-slate-100/80 text-sm text-slate-800 flex items-baseline gap-2.5"
                  >
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 w-5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-medium text-slate-900">
                      <span className="text-slate-400 mr-0.5">#</span>
                      {kw.keyword}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6">
          {filtered.map((kw, idx) => (
            <li
              key={`${kw.keyword}-${idx}`}
              className="py-2.5 border-b border-slate-100 text-sm text-slate-800 flex items-baseline gap-2.5"
            >
              <span className="text-[11px] font-mono tabular-nums text-slate-400 w-5 shrink-0">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span className="font-medium text-slate-900">
                <span className="text-slate-400 mr-0.5">#</span>
                {kw.keyword}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
