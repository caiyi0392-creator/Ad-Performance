export interface MetricRow {
  clicks: number;
  impressions: number;
  ctr: number; // Percentage, e.g., 4.85 means 4.85%
  cost: number;
  avgCpc: number;
}

export interface DailyPerformance extends MetricRow {
  date: string;
}

export interface ChannelPerformance extends MetricRow {
  channel: string;
  interactions?: number;
}

export interface DevicePerformance extends MetricRow {
  device: string;
}

export type DayOfWeek = '週一' | '週二' | '週三' | '週四' | '週五' | '週六' | '週日';

export interface ScheduleCell extends MetricRow {
  day: DayOfWeek;
  hour: number; // 0 - 23
}

export interface GenderPerformance extends MetricRow {
  gender: string;
}

export interface AgePerformance extends MetricRow {
  ageRange: string;
}

export interface AudienceSegmentPerformance extends MetricRow {
  segment: string;
}

export interface KeywordPerformance extends MetricRow {
  keyword: string;
  matchType?: string;
  category?: string;
}

export interface AdCopyPerformance extends MetricRow {
  text: string;
  type: 'headline' | 'description';
  rating?: string;
  category?: string;
}

export type SectionKey =
  | 'overview'
  | 'channels'
  | 'devices'
  | 'schedule'
  | 'audiencePerformance'
  | 'audienceSegments'
  | 'gender'
  | 'age'
  | 'keywords'
  | 'headlines'
  | 'descriptions';

export interface SectionMeta {
  key: SectionKey;
  label: string;
  description: string;
  googleAdsPath: string;
}

export interface AdsDataset {
  reportTitle: string;
  dateRange: string;
  currency: string;
  campaignGoal?: string;
  targetScope?: string;
  budget?: string;
  campaignDates?: string;
  isSample: boolean;
  lastUpdated: string;
  sectionUpdatedAt: Partial<Record<SectionKey, string>>;
  /** Optional direct summary override if user uploads/edits KPI summary without daily rows */
  summaryOverride?: MetricRow;
  daily: DailyPerformance[];
  channels: ChannelPerformance[];
  devices: DevicePerformance[];
  schedule: ScheduleCell[];
  gender: GenderPerformance[];
  age: AgePerformance[];
  audiencePerformance: AudienceSegmentPerformance[];
  audienceSegments: AudienceSegmentPerformance[];
  keywords: KeywordPerformance[];
  headlines: AdCopyPerformance[];
  descriptions: AdCopyPerformance[];
}

export type ActiveView =
  | 'home'
  | 'overview'
  | 'channels-devices'
  | 'schedule'
  | 'audience'
  | 'keywords'
  | 'ad-copy'
  | 'import';

export interface ParseResult {
  section: SectionKey | 'ad-assets' | null;
  rowCount: number;
  dateRange?: string;
  currency?: string;
  fileName: string;
  error?: string;
  daily?: DailyPerformance[];
  channels?: ChannelPerformance[];
  devices?: DevicePerformance[];
  schedule?: ScheduleCell[];
  gender?: GenderPerformance[];
  age?: AgePerformance[];
  audiencePerformance?: AudienceSegmentPerformance[];
  audienceSegments?: AudienceSegmentPerformance[];
  keywords?: KeywordPerformance[];
  headlines?: AdCopyPerformance[];
  descriptions?: AdCopyPerformance[];
}
