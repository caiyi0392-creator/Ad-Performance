import { ArrowRight } from 'lucide-react';
import type { ActiveView, AdsDataset } from '../types/ads';

type CampaignSpecField = 'campaignGoal' | 'targetScope' | 'budget' | 'campaignDates';

interface HomeOverviewProps {
  campaignGoal: string;
  targetScope: string;
  budget: string;
  campaignDates: string;
  onUpdateSpecs: (patch: Partial<Pick<AdsDataset, CampaignSpecField>>) => void;
  onNavigate: (view: ActiveView) => void;
}

const SPEC_FIELDS: {
  key: CampaignSpecField;
  label: string;
  placeholder: string;
  isMono: boolean;
}[] = [
  {
    key: 'campaignGoal',
    label: '廣告目標',
    placeholder: '尚未設定',
    isMono: false,
  },
  {
    key: 'targetScope',
    label: '範圍設定&語言',
    placeholder: '尚未設定',
    isMono: false,
  },
  {
    key: 'budget',
    label: '金額預算',
    placeholder: '尚未設定',
    isMono: true,
  },
  {
    key: 'campaignDates',
    label: '投放日期',
    placeholder: '尚未設定',
    isMono: true,
  },
];

const QUICK_LINKS: { view: ActiveView; title: string; subtitle: string }[] = [
  { view: 'overview', title: '成效總覽', subtitle: '點擊、曝光、點閱率、費用與平均單次點擊出價' },
  { view: 'channels-devices', title: '管道與裝置', subtitle: '各投放管道成效與跨裝置分布占比' },
  { view: 'schedule', title: '廣告顯示時間', subtitle: '星期與 24 小時成效熱區分布' },
  { view: 'audience', title: '目標客群', subtitle: '目標對象成效、目標對象區隔與性別、年齡受眾分布' },
  { view: 'keywords', title: '搜尋關鍵字', subtitle: '搜尋關鍵字清單與分類篩選' },
  { view: 'ad-copy', title: '廣告標題與說明', subtitle: '廣告標題、廣告說明與搜尋預覽' },
];

export function HomeOverview({
  campaignGoal,
  targetScope,
  budget,
  campaignDates,
  onUpdateSpecs,
  onNavigate,
}: HomeOverviewProps) {
  const values: Record<CampaignSpecField, string> = {
    campaignGoal,
    targetScope,
    budget,
    campaignDates,
  };

  return (
    <div className="space-y-6">
      {/* Campaign Core Parameters Card */}
      <section aria-label="廣告投放設定總覽" className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">廣告投放基本設定</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            可直接點選下方欄位填寫廣告活動目標、地區語言、預算與投放日期
          </p>
        </div>

        <dl className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-200">
          {SPEC_FIELDS.map((spec, idx) => (
            <div
              key={spec.key}
              className={`p-6 ${
                idx % 2 === 1 ? 'md:border-l md:border-slate-200' : ''
              } ${idx >= 2 ? 'md:border-t md:border-slate-200' : ''}`}
            >
              <dt className="text-xs font-medium text-slate-500">
                <label htmlFor={`spec-${spec.key}`}>{spec.label}</label>
              </dt>
              <dd className="mt-2">
                <input
                  id={`spec-${spec.key}`}
                  type="text"
                  value={values[spec.key]}
                  onChange={(e) => onUpdateSpecs({ [spec.key]: e.target.value })}
                  placeholder={spec.placeholder}
                  className={`w-full bg-transparent text-xl font-semibold tracking-tight text-slate-900 placeholder:text-slate-300 placeholder:font-normal leading-snug focus:outline-none focus:ring-0 border-b border-slate-100 hover:border-slate-300 focus:border-blue-500 pb-0.5 transition-colors ${
                    spec.isMono ? 'font-mono tabular-nums' : ''
                  }`}
                />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Quick Navigation Directory */}
      <section aria-label="報表快速入口" className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">分析報表項目</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            選擇任一項目進入獨立視覺化分析頁面
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 divide-slate-100">
          {QUICK_LINKS.map((item, idx) => (
            <button
              key={item.view}
              type="button"
              onClick={() => onNavigate(item.view)}
              className={`group text-left p-5 hover:bg-slate-50/80 transition-colors flex items-start justify-between gap-3 ${
                idx >= 1 ? 'sm:border-t sm:border-slate-100' : ''
              } ${idx % 2 === 1 ? 'sm:border-l sm:border-slate-100 lg:border-l-0' : ''} ${
                idx % 3 !== 0 ? 'lg:border-l lg:border-slate-100' : ''
              } ${idx < 3 ? 'lg:border-t-0' : 'lg:border-t lg:border-slate-100'} ${
                idx < 2 ? 'sm:border-t-0' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                  {item.title}
                </div>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  {item.subtitle}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
