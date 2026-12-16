import defaultDatasetJson from './defaultDataset.json';
import type { AdsDataset, DayOfWeek, SectionMeta } from '../types/ads';

export const DAYS_ORDER: DayOfWeek[] = ['週一', '週二', '週三', '週四', '週五', '週六', '週日'];

export const SECTION_METADATA: SectionMeta[] = [
  {
    key: 'overview',
    label: '廣告成效（每日趨勢）',
    description: '點擊、曝光、點閱率、費用與平均單次點擊出價',
    googleAdsPath: '廣告活動 → 區隔「時間 → 日期」→ 下載 CSV',
  },
  {
    key: 'channels',
    label: '管道成效',
    description: '依聯播網或廣告活動類型比較成效分布',
    googleAdsPath: '報表編輯器 → 聯播網（包含搜尋合作夥伴）→ 下載 CSV',
  },
  {
    key: 'devices',
    label: '裝置分布',
    description: '行動裝置、電腦、平板電腦等流量與費用占比',
    googleAdsPath: '深入分析與報表 → 何時與何處顯示 → 裝置 → 下載 CSV',
  },
  {
    key: 'schedule',
    label: '廣告顯示時間',
    description: '星期與小時區段的廣告點擊與費用熱區',
    googleAdsPath: '深入分析與報表 → 何時與何處顯示 → 廣告放送時段（星期與小時）',
  },
  {
    key: 'audiencePerformance',
    label: '目標對象成效',
    description: '各目標對象類型或群組的整體點擊、曝光與點閱率成效',
    googleAdsPath: '目標對象、關鍵字和內容 → 目標對象 → 目標對象成效 → 下載 CSV',
  },
  {
    key: 'audienceSegments',
    label: '目標對象區隔',
    description: '各目標對象區隔的點擊、曝光、點閱率、象限與占比分析',
    googleAdsPath: '目標對象、關鍵字和內容 → 目標對象 → 目標對象區隔 → 下載 CSV',
  },
  {
    key: 'gender',
    label: '目標客層：性別',
    description: '不同性別受眾的點擊率與出價成本比較',
    googleAdsPath: '目標對象、關鍵字和內容 → 目標對象 → 客層（性別）',
  },
  {
    key: 'age',
    label: '目標客層：年齡',
    description: '各年齡區間的互動熱度與點擊成本分析',
    googleAdsPath: '目標對象、關鍵字和內容 → 目標對象 → 客層（年齡）',
  },
  {
    key: 'keywords',
    label: '搜尋關鍵字',
    description: '搜尋字詞與關鍵字的點擊、曝光、點閱率與單次出價',
    googleAdsPath: '目標對象、關鍵字和內容 → 搜尋關鍵字 → 下載 CSV',
  },
  {
    key: 'headlines',
    label: '廣告標題',
    description: '回應式搜尋廣告各組標題的曝光與點閱表現',
    googleAdsPath: '廣告與素材資源 → 廣告 → 查看素材資源詳細資料（標題）',
  },
  {
    key: 'descriptions',
    label: '廣告說明',
    description: '廣告說明文案的互動表現與點擊效率',
    googleAdsPath: '廣告與素材資源 → 廣告 → 查看素材資源詳細資料（說明）',
  },
];

export const EMPTY_ADS_DATASET: AdsDataset = {
  reportTitle: 'Google Ads 廣告成效報表',
  dateRange: '未設定日期區間',
  currency: 'NT$',
  campaignGoal: '',
  targetScope: '',
  budget: '',
  campaignDates: '',
  isSample: false,
  lastUpdated: '',
  sectionUpdatedAt: {},
  daily: [],
  channels: [],
  devices: [],
  schedule: [],
  gender: [],
  age: [],
  audiencePerformance: [],
  audienceSegments: [],
  keywords: [],
  headlines: [],
  descriptions: [],
};

export const SAMPLE_ADS_DATASET: AdsDataset = {
  ...EMPTY_ADS_DATASET,
  ...(defaultDatasetJson as AdsDataset),
  isSample: true,
};
