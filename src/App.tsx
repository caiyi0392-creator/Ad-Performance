import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Clock,
  FileText,
  Layers,
  Menu,
  Search,
  SlidersHorizontal,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { AdCopySection } from './components/AdCopySection';
import { AudienceSection } from './components/AudienceSection';
import { ChannelDeviceSection } from './components/ChannelDeviceSection';
import { HomeOverview } from './components/HomeOverview';
import { ImportManager } from './components/ImportManager';
import { KeywordsTable } from './components/KeywordsTable';
import { PerformanceOverview } from './components/PerformanceOverview';
import { ScheduleHeatmap } from './components/ScheduleHeatmap';
import { EMPTY_ADS_DATASET, SAMPLE_ADS_DATASET } from './data/sampleAdsData';
import type { ActiveView, AdsDataset, ParseResult, SectionKey } from './types/ads';
import { formatTimestamp, getOverallSummary } from './utils/formatters';

const STORAGE_KEY = 'admetrics_google_ads_dataset_v1';
const CUSTOM_SAMPLE_STORAGE_KEY = 'admetrics_custom_sample_dataset_v1';
const AUTO_PROMOTE_SAMPLE_KEY = 'admetrics_auto_promote_sample_v1';
const COPY_REVISION_KEY = 'admetrics_fcu_copy_revision_v2';
const AUDIENCE_SWAP_REVISION_KEY = 'admetrics_audience_swap_row5_v1';
const AUDIENCE_SWAP_SEARCH_ENTREPRENEUR_KEY = 'admetrics_audience_swap_search_entrepreneur_v1';
const AUDIENCE_SWAP_ROW5_ENTREPRENEUR_V2_KEY = 'admetrics_audience_swap_row5_entrepreneur_v2';
const AUDIENCE_SWAP_SEARCH_ENTREPRENEUR_V2_KEY = 'admetrics_audience_swap_search_entrepreneur_v2';
const BUDGET_150_REVISION_KEY = 'admetrics_budget_150_v1';
const AUDIENCE_SEGMENTS_OTHER_REVISION_KEY = 'admetrics_audience_segments_other_v1';
const DATE_RANGE_DEC15_REVISION_KEY = 'admetrics_date_range_dec15_v1';

const NAV_ITEMS: { id: ActiveView; label: string; icon: typeof BarChart3 }[] = [
  { id: 'home', label: '基本設定', icon: SlidersHorizontal },
  { id: 'overview', label: '成效總覽', icon: BarChart3 },
  { id: 'channels-devices', label: '管道與裝置', icon: Layers },
  { id: 'schedule', label: '廣告顯示時間', icon: Clock },
  { id: 'audience', label: '目標客群', icon: Users },
  { id: 'keywords', label: '搜尋關鍵字', icon: Search },
  { id: 'ad-copy', label: '廣告標題與說明', icon: FileText },
  { id: 'import', label: '匯入與管理資料', icon: Upload },
];

function loadLocalCustomSample(): AdsDataset | null {
  try {
    const raw = window.localStorage.getItem(CUSTOM_SAMPLE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdsDataset;
    if (parsed && Array.isArray(parsed.daily) && Array.isArray(parsed.channels)) {
      const fixBudget =
        !window.localStorage.getItem(BUDGET_150_REVISION_KEY) || parsed.budget === '50';
      return {
        ...parsed,
        budget: fixBudget ? '150' : parsed.budget,
        audiencePerformance: Array.isArray(parsed.audiencePerformance)
          ? parsed.audiencePerformance.map((item) => ({
              ...item,
              segment: item.segment.replace('拓展廣告群組合', '拓展廣告群組與'),
            }))
          : [],
        audienceSegments: Array.isArray(parsed.audienceSegments)
          ? parsed.audienceSegments
          : [],
        isSample: true,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function resolveFallbackSample(): AdsDataset {
  const localSample = loadLocalCustomSample();
  if (!localSample) return SAMPLE_ADS_DATASET;
  const localTime = Date.parse(localSample.lastUpdated || '') || 0;
  const bundledTime = Date.parse(SAMPLE_ADS_DATASET.lastUpdated || '') || 0;
  return bundledTime >= localTime ? SAMPLE_ADS_DATASET : localSample;
}

function loadInitialDataset(): AdsDataset {
  const fallbackSample = resolveFallbackSample();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(COPY_REVISION_KEY, 'applied');
      return fallbackSample;
    }
    const parsed = JSON.parse(raw) as AdsDataset;
    if (parsed && Array.isArray(parsed.daily)) {
      if (parsed.isSample) {
        window.localStorage.setItem(COPY_REVISION_KEY, 'applied');
        return fallbackSample;
      }
      const cleanedTitle =
        parsed.reportTitle === '個人 Google Ads 廣告成效報表'
          ? 'Google Ads 廣告成效報表'
          : parsed.reportTitle;
      const resolvedPerformance = Array.isArray(parsed.audiencePerformance)
        ? parsed.audiencePerformance.map((item) => ({
            ...item,
            segment: item.segment.replace('拓展廣告群組合', '拓展廣告群組與'),
          }))
        : [];
      const legacyAnalysis = Array.isArray(
        (parsed as unknown as { audienceAnalysis?: AdsDataset['audienceSegments'] }).audienceAnalysis
      )
        ? (parsed as unknown as { audienceAnalysis: AdsDataset['audienceSegments'] }).audienceAnalysis
        : [];
      let resolvedSegments =
        Array.isArray(parsed.audienceSegments) && parsed.audienceSegments.length > 0
          ? [...parsed.audienceSegments]
          : legacyAnalysis.length > 0
            ? [...legacyAnalysis]
            : [...SAMPLE_ADS_DATASET.audienceSegments];

      if (!window.localStorage.getItem(AUDIENCE_SWAP_REVISION_KEY)) {
        window.localStorage.setItem(AUDIENCE_SWAP_REVISION_KEY, 'applied');
        const swapIdxA = 4; // 5th row (1-indexed tr:nth-of-type(5))
        const entrepreneurIdx = resolvedSegments.findIndex((s) =>
          s.segment.includes('創業')
        );
        const swapIdxB =
          entrepreneurIdx !== -1 ? entrepreneurIdx : resolvedSegments.length - 1;
        if (
          resolvedSegments.length > swapIdxA &&
          swapIdxB >= 0 &&
          swapIdxA !== swapIdxB
        ) {
          [resolvedSegments[swapIdxA], resolvedSegments[swapIdxB]] = [
            resolvedSegments[swapIdxB],
            resolvedSegments[swapIdxA],
          ];
        }
      }

      if (!window.localStorage.getItem(AUDIENCE_SWAP_SEARCH_ENTREPRENEUR_KEY)) {
        window.localStorage.setItem(AUDIENCE_SWAP_SEARCH_ENTREPRENEUR_KEY, 'applied');
        const searchUserIdx = resolvedSegments.findIndex((s) =>
          s.segment.replace(/\s+/g, '').includes('搜尋使用者')
        );
        const entrepreneurIdx = resolvedSegments.findIndex((s) =>
          s.segment.replace(/\s+/g, '').includes('創業')
        );
        if (
          searchUserIdx !== -1 &&
          entrepreneurIdx !== -1 &&
          searchUserIdx !== entrepreneurIdx
        ) {
          [resolvedSegments[searchUserIdx], resolvedSegments[entrepreneurIdx]] = [
            resolvedSegments[entrepreneurIdx],
            resolvedSegments[searchUserIdx],
          ];
        }
      }

      if (!window.localStorage.getItem(AUDIENCE_SWAP_ROW5_ENTREPRENEUR_V2_KEY)) {
        window.localStorage.setItem(AUDIENCE_SWAP_ROW5_ENTREPRENEUR_V2_KEY, 'applied');
        const swapIdxA = 4; // 5th row (1-indexed tr:nth-of-type(5)) in 目標對象區隔
        const entrepreneurIdx = resolvedSegments.findIndex((s) =>
          s.segment.replace(/\s+/g, '').includes('創業')
        );
        if (
          resolvedSegments.length > swapIdxA &&
          entrepreneurIdx !== -1 &&
          swapIdxA !== entrepreneurIdx
        ) {
          [resolvedSegments[swapIdxA], resolvedSegments[entrepreneurIdx]] = [
            resolvedSegments[entrepreneurIdx],
            resolvedSegments[swapIdxA],
          ];
        }
      }

      if (!window.localStorage.getItem(AUDIENCE_SWAP_SEARCH_ENTREPRENEUR_V2_KEY)) {
        window.localStorage.setItem(AUDIENCE_SWAP_SEARCH_ENTREPRENEUR_V2_KEY, 'applied');
        const swapByNames = (list: AdsDataset['audienceSegments']) => {
          const searchUserIdx = list.findIndex((s) =>
            s.segment.replace(/\s+/g, '').includes('搜尋使用者')
          );
          const entrepreneurIdx = list.findIndex((s) =>
            s.segment.replace(/\s+/g, '').includes('創業')
          );
          if (
            searchUserIdx !== -1 &&
            entrepreneurIdx !== -1 &&
            searchUserIdx !== entrepreneurIdx
          ) {
            [list[searchUserIdx], list[entrepreneurIdx]] = [
              list[entrepreneurIdx],
              list[searchUserIdx],
            ];
          }
        };
        swapByNames(resolvedSegments);
        swapByNames(resolvedPerformance);
      }

      if (!window.localStorage.getItem(AUDIENCE_SEGMENTS_OTHER_REVISION_KEY)) {
        window.localStorage.setItem(AUDIENCE_SEGMENTS_OTHER_REVISION_KEY, 'applied');
        const hasOther = resolvedSegments.some((s) => s.segment.trim() === '其他');
        if (!hasOther) {
          resolvedSegments.push({
            segment: '其他',
            clicks: 27,
            impressions: 593,
            ctr: 4.55,
            cost: 0,
            avgCpc: 0,
          });
        }
      }

      // Apply requested FCU headlines, descriptions, and categorized keywords once
      // even if the user already uploaded other report sections into localStorage.
      if (!window.localStorage.getItem(COPY_REVISION_KEY)) {
        window.localStorage.setItem(COPY_REVISION_KEY, 'applied');
        return {
          ...parsed,
          reportTitle: cleanedTitle,
          audiencePerformance: resolvedPerformance,
          audienceSegments: resolvedSegments,
          keywords: SAMPLE_ADS_DATASET.keywords,
          headlines: SAMPLE_ADS_DATASET.headlines,
          descriptions: SAMPLE_ADS_DATASET.descriptions,
          lastUpdated: new Date().toISOString(),
        };
      }
      const shouldApplyBudget150 = !window.localStorage.getItem(BUDGET_150_REVISION_KEY);
      if (shouldApplyBudget150) {
        window.localStorage.setItem(BUDGET_150_REVISION_KEY, 'applied');
      }
      const shouldApplyDateRangeDec15 = !window.localStorage.getItem(DATE_RANGE_DEC15_REVISION_KEY);
      if (shouldApplyDateRangeDec15) {
        window.localStorage.setItem(DATE_RANGE_DEC15_REVISION_KEY, 'applied');
      }
      return {
        ...parsed,
        reportTitle: cleanedTitle,
        dateRange: shouldApplyDateRangeDec15
          ? '2026年12月10日 - 2026年12月15日'
          : parsed.dateRange,
        campaignGoal: parsed.campaignGoal ?? SAMPLE_ADS_DATASET.campaignGoal ?? '',
        targetScope: parsed.targetScope ?? SAMPLE_ADS_DATASET.targetScope ?? '',
        budget: shouldApplyBudget150
          ? '150'
          : (parsed.budget ?? SAMPLE_ADS_DATASET.budget ?? ''),
        campaignDates: parsed.campaignDates ?? SAMPLE_ADS_DATASET.campaignDates ?? '',
        audiencePerformance: resolvedPerformance,
        audienceSegments: resolvedSegments,
      };
    }
    return fallbackSample;
  } catch {
    return fallbackSample;
  }
}

export default function App() {
  const [dataset, setDataset] = useState<AdsDataset>(loadInitialDataset);
  const [defaultSampleDataset, setDefaultSampleDataset] = useState<AdsDataset>(
    () => resolveFallbackSample()
  );
  const [hasCustomSample, setHasCustomSample] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [focusedUploadSection, setFocusedUploadSection] = useState<SectionKey | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const persistAsSampleDataset = async (
    source: AdsDataset
  ): Promise<{ savedToServer: boolean }> => {
    const snapshot: AdsDataset = {
      ...source,
      isSample: true,
      lastUpdated: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(CUSTOM_SAMPLE_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }
    setDefaultSampleDataset(snapshot);
    setDataset(snapshot);
    setHasCustomSample(true);

    try {
      const res = await fetch('/api/sample-dataset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'AdMetrics',
        },
        body: JSON.stringify(snapshot),
      });
      return { savedToServer: res.ok };
    } catch {
      return { savedToServer: false };
    }
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dataset));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [dataset]);

  // Hydrate persisted default/sample dataset from server or bundled static asset
  useEffect(() => {
    let cancelled = false;
    async function loadServerDefault() {
      let serverDataset: AdsDataset | null = null;
      try {
        const res = await fetch('/api/sample-dataset', { cache: 'no-store' });
        if (res.ok) {
          const json = (await res.json()) as { exists?: boolean; dataset?: AdsDataset | null };
          if (json.exists && json.dataset && Array.isArray(json.dataset.daily)) {
            serverDataset = json.dataset;
          }
        }
      } catch {
        // Fallback to static default-dataset.json below
      }

      if (!serverDataset) {
        try {
          const staticRes = await fetch('/default-dataset.json', { cache: 'no-store' });
          if (staticRes.ok) {
            const parsed = (await staticRes.json()) as AdsDataset;
            if (parsed && Array.isArray(parsed.daily) && Array.isArray(parsed.channels)) {
              serverDataset = parsed;
            }
          }
        } catch {
          // No static default dataset available yet
        }
      }

      if (!cancelled && serverDataset) {
        const normalized: AdsDataset = {
          ...serverDataset,
          audiencePerformance: Array.isArray(serverDataset.audiencePerformance)
            ? serverDataset.audiencePerformance
            : [],
          audienceSegments: Array.isArray(serverDataset.audienceSegments)
            ? serverDataset.audienceSegments
            : [],
          isSample: true,
        };
        try {
          window.localStorage.setItem(CUSTOM_SAMPLE_STORAGE_KEY, JSON.stringify(normalized));
        } catch {
          // Ignore storage quota errors
        }
        setDefaultSampleDataset(normalized);
        setHasCustomSample(true);
        setDataset((prev) => (prev.isSample ? normalized : prev));
      }
    }
    void loadServerDefault();
    return () => {
      cancelled = true;
    };
  }, []);

  // Automatically promote already-imported local data to the default/sample dataset once
  useEffect(() => {
    if (dataset.isSample) return;
    try {
      if (window.localStorage.getItem(AUTO_PROMOTE_SAMPLE_KEY)) return;
    } catch {
      return;
    }
    void persistAsSampleDataset(dataset).then(({ savedToServer }) => {
      if (savedToServer) {
        try {
          window.localStorage.setItem(AUTO_PROMOTE_SAMPLE_KEY, 'applied');
        } catch {
          // Ignore storage errors
        }
      }
    });
  }, [dataset.isSample]);

  const summary = useMemo(() => getOverallSummary(dataset), [dataset]);

  const handleRequestUpload = (section: SectionKey) => {
    setFocusedUploadSection(section);
    setActiveView('import');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyParseResults = (results: ParseResult[]) => {
    const nowIso = new Date().toISOString();

    setDataset((prev) => {
      // If user was on sample data and uploads their first real file, switch report title cleanly
      const next: AdsDataset = {
        ...prev,
        isSample: false,
        reportTitle: prev.isSample ? 'Google Ads 廣告成效報表' : prev.reportTitle,
        lastUpdated: nowIso,
        sectionUpdatedAt: { ...prev.sectionUpdatedAt },
      };

      for (const res of results) {
        if (res.dateRange) next.dateRange = res.dateRange;
        if (res.currency) next.currency = res.currency;

        if (res.daily && res.daily.length > 0) {
          next.daily = res.daily;
          next.summaryOverride = undefined;
          next.sectionUpdatedAt.overview = nowIso;
        }
        if (res.channels && res.channels.length > 0) {
          next.channels = res.channels;
          next.sectionUpdatedAt.channels = nowIso;
        }
        if (res.devices && res.devices.length > 0) {
          next.devices = res.devices;
          next.sectionUpdatedAt.devices = nowIso;
        }
        if (res.schedule && res.schedule.length > 0) {
          next.schedule = res.schedule;
          next.sectionUpdatedAt.schedule = nowIso;
        }
        if (res.gender && res.gender.length > 0) {
          next.gender = res.gender;
          next.sectionUpdatedAt.gender = nowIso;
        }
        if (res.age && res.age.length > 0) {
          next.age = res.age;
          next.sectionUpdatedAt.age = nowIso;
        }
        if (res.audiencePerformance && res.audiencePerformance.length > 0) {
          next.audiencePerformance = res.audiencePerformance;
          next.sectionUpdatedAt.audiencePerformance = nowIso;
        }
        if (res.audienceSegments && res.audienceSegments.length > 0) {
          next.audienceSegments = res.audienceSegments;
          next.sectionUpdatedAt.audienceSegments = nowIso;
        }
        if (res.keywords && res.keywords.length > 0) {
          next.keywords = res.keywords;
          next.sectionUpdatedAt.keywords = nowIso;
        }
        if (res.headlines && res.headlines.length > 0) {
          next.headlines = res.headlines;
          next.sectionUpdatedAt.headlines = nowIso;
        }
        if (res.descriptions && res.descriptions.length > 0) {
          next.descriptions = res.descriptions;
          next.sectionUpdatedAt.descriptions = nowIso;
        }
      }

      return next;
    });
  };

  const handleUpdateMeta = (
    patch: Partial<
      Pick<
        AdsDataset,
        | 'reportTitle'
        | 'dateRange'
        | 'currency'
        | 'campaignGoal'
        | 'targetScope'
        | 'budget'
        | 'campaignDates'
      >
    >
  ) => {
    setDataset((prev) => ({
      ...prev,
      ...patch,
      lastUpdated: new Date().toISOString(),
    }));
  };

  const handleReorderAudiencePerformance = (fromIdx: number, toIdx: number) => {
    setDataset((prev) => {
      if (
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= prev.audiencePerformance.length ||
        toIdx >= prev.audiencePerformance.length ||
        fromIdx === toIdx
      ) {
        return prev;
      }
      const nextPerformance = [...prev.audiencePerformance];
      [nextPerformance[fromIdx], nextPerformance[toIdx]] = [
        nextPerformance[toIdx],
        nextPerformance[fromIdx],
      ];
      return {
        ...prev,
        audiencePerformance: nextPerformance,
        lastUpdated: new Date().toISOString(),
      };
    });
  };

  const handleReorderAudienceSegments = (fromIdx: number, toIdx: number) => {
    setDataset((prev) => {
      if (
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= prev.audienceSegments.length ||
        toIdx >= prev.audienceSegments.length ||
        fromIdx === toIdx
      ) {
        return prev;
      }
      const nextSegments = [...prev.audienceSegments];
      [nextSegments[fromIdx], nextSegments[toIdx]] = [
        nextSegments[toIdx],
        nextSegments[fromIdx],
      ];
      return {
        ...prev,
        audienceSegments: nextSegments,
        lastUpdated: new Date().toISOString(),
      };
    });
  };

  const handleSelectNav = (view: ActiveView) => {
    setActiveView(view);
    if (view !== 'import') {
      setFocusedUploadSection(null);
    }
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentNavLabel =
    NAV_ITEMS.find((item) => item.id === activeView)?.label ?? '成效總覽';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => handleSelectNav('home')}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            AdMetrics
          </button>
        </div>

        <nav aria-label="主導覽選單" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-blue-600' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="font-medium text-slate-700 truncate">
            {dataset.isSample
              ? hasCustomSample
                ? '目前顯示：預設範例報表'
                : '目前顯示：範例報表'
              : '目前顯示：已匯入資料'}
          </div>
          <div className="font-mono tabular-nums text-[11px] text-slate-400">
            更新：{formatTimestamp(dataset.lastUpdated)}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-bold tracking-tight text-slate-900">AdMetrics</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="關閉選單"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="行動版導覽選單" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-blue-600' : 'text-slate-400'
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="開啟導覽選單"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                Google Ads
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">{currentNavLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setFocusedUploadSection(null);
                setActiveView('import');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              上傳 Google Ads 資料
            </button>
          </div>
        </header>

        {/* Page Context Header + Content */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          {/* Subtle Report Metadata Bar (Zero-pill unboxed typography) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                {dataset.reportTitle}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                <span className="font-mono tabular-nums">{dataset.dateRange}</span>
                <span aria-hidden="true">·</span>
                <span>來源：Google Ads</span>
                <span aria-hidden="true">·</span>
                <span>幣別：{dataset.currency}</span>
                {dataset.isSample && !hasCustomSample && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-700 font-medium">
                      目前為範例數據，點選右上角即可匯入您的報表
                    </span>
                  </>
                )}
              </div>
            </div>

            {activeView !== 'home' && (
              <button
                type="button"
                onClick={() => handleSelectNav('home')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                返回基本設定 →
              </button>
            )}
          </div>

          {/* Active View Content — Each navigation button opens its own dedicated view */}
          {activeView === 'home' && (
            <HomeOverview
              campaignGoal={dataset.campaignGoal ?? ''}
              targetScope={dataset.targetScope ?? ''}
              budget={dataset.budget ?? ''}
              campaignDates={dataset.campaignDates ?? ''}
              onUpdateSpecs={handleUpdateMeta}
              onNavigate={handleSelectNav}
            />
          )}

          {activeView === 'overview' && (
            <PerformanceOverview
              summary={summary}
              daily={dataset.daily}
              currency={dataset.currency}
              onRequestUpload={handleRequestUpload}
            />
          )}

          {activeView === 'channels-devices' && (
            <ChannelDeviceSection
              channels={dataset.channels}
              devices={dataset.devices}
              onRequestUpload={handleRequestUpload}
            />
          )}

          {activeView === 'schedule' && (
            <ScheduleHeatmap
              schedule={dataset.schedule}
              currency={dataset.currency}
              onRequestUpload={handleRequestUpload}
            />
          )}

          {activeView === 'audience' && (
            <AudienceSection
              gender={dataset.gender}
              age={dataset.age}
              audiencePerformance={dataset.audiencePerformance}
              audienceSegments={dataset.audienceSegments}
              onRequestUpload={handleRequestUpload}
              onReorderAudiencePerformance={handleReorderAudiencePerformance}
              onReorderAudienceSegments={handleReorderAudienceSegments}
            />
          )}

          {activeView === 'keywords' && (
            <KeywordsTable
              keywords={dataset.keywords}
              onRequestUpload={handleRequestUpload}
            />
          )}

          {activeView === 'ad-copy' && (
            <AdCopySection
              headlines={dataset.headlines}
              descriptions={dataset.descriptions}
              onRequestUpload={handleRequestUpload}
            />
          )}

          {activeView === 'import' && (
            <ImportManager
              dataset={dataset}
              focusedSection={focusedUploadSection}
              hasCustomSample={hasCustomSample}
              onApplyParseResults={handleApplyParseResults}
              onUpdateMeta={handleUpdateMeta}
              onSetAsSample={() => persistAsSampleDataset(dataset)}
              onResetToSample={() =>
                setDataset({
                  ...defaultSampleDataset,
                  isSample: true,
                })
              }
              onClearAll={() =>
                setDataset({
                  ...EMPTY_ADS_DATASET,
                  lastUpdated: new Date().toISOString(),
                })
              }
              onRestoreBackup={(restored) => setDataset(restored)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
