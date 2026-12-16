import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  AdCopyPerformance,
  AgePerformance,
  AudienceSegmentPerformance,
  ChannelPerformance,
  DailyPerformance,
  DayOfWeek,
  DevicePerformance,
  GenderPerformance,
  KeywordPerformance,
  MetricRow,
  ParseResult,
  ScheduleCell,
  SectionKey,
} from '../types/ads';

// Clean Google Ads numeric strings: "NT$1,234.50", "4.56%", "--", "< 10%"
function parseNumeric(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (raw == null) return 0;
  const str = String(raw).trim();
  if (!str || str === '--' || str === '-' || str.toLowerCase() === 'n/a') return 0;
  const cleaned = str.replace(/[^\d.-]/g, '');
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function parseCtr(raw: unknown, clicks: number, impressions: number): number {
  if (raw != null && String(raw).trim() !== '' && String(raw).trim() !== '--') {
    const str = String(raw).trim();
    const hasPercent = str.includes('%');
    const val = parseNumeric(str);
    if (hasPercent) return Number(val.toFixed(2));
    // Excel often stores 4.5% as 0.045
    if (val > 0 && val <= 1) return Number((val * 100).toFixed(2));
    return Number(val.toFixed(2));
  }
  return impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
}

function detectCurrency(headers: string[], sampleRows: string[][]): string | undefined {
  const joinedHeaders = headers.join(' ');
  if (/NT\$|TWD|新台幣/i.test(joinedHeaders)) return 'NT$';
  if (/US\$|USD/i.test(joinedHeaders)) return 'US$';
  if (/HK\$|HKD/i.test(joinedHeaders)) return 'HK$';
  if (/JPY|¥/i.test(joinedHeaders)) return '¥';
  if (/EUR|€/i.test(joinedHeaders)) return '€';

  for (const row of sampleRows.slice(0, 8)) {
    for (const cell of row) {
      if (!cell) continue;
      if (cell.includes('NT$')) return 'NT$';
      if (cell.includes('US$')) return 'US$';
      if (cell.includes('HK$')) return 'HK$';
      if (cell.includes('¥')) return '¥';
      if (cell.includes('€')) return '€';
      if (/^\$[\d,.]+$/.test(cell.trim())) return '$';
    }
  }
  return undefined;
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, ' ');
}

function findColumnIndex(headers: string[], patterns: RegExp[]): number {
  const normalized = headers.map(normalizeHeader);
  for (const pattern of patterns) {
    const idx = normalized.findIndex((h) => pattern.test(h));
    if (idx !== -1) return idx;
  }
  return -1;
}

function isSummaryOrEmptyRow(row: string[], labelIdx: number): boolean {
  const nonEmpty = row.filter((c) => String(c ?? '').trim() !== '');
  if (nonEmpty.length === 0) return true;
  const first = String(row[0] ?? '').trim().toLowerCase();
  const label = labelIdx >= 0 ? String(row[labelIdx] ?? '').trim().toLowerCase() : first;
  if (!label || label === '--') return true;
  if (/^(總計|總計:|total|total:|帳戶總計|廣告活動總計|所有已啟用|summary)/.test(first)) return true;
  if (/^(總計|總計:|total|total:|帳戶總計|summary)/.test(label)) return true;
  return false;
}

function extractMetrics(
  row: string[],
  idxClicks: number,
  idxImpr: number,
  idxCtr: number,
  idxCost: number,
  idxCpc: number
): MetricRow {
  const clicks = idxClicks >= 0 ? Math.round(parseNumeric(row[idxClicks])) : 0;
  const impressions = idxImpr >= 0 ? Math.round(parseNumeric(row[idxImpr])) : 0;
  const cost = idxCost >= 0 ? Number(parseNumeric(row[idxCost]).toFixed(2)) : 0;
  const ctr = parseCtr(idxCtr >= 0 ? row[idxCtr] : null, clicks, impressions);
  const rawCpc = idxCpc >= 0 ? parseNumeric(row[idxCpc]) : 0;
  const avgCpc = rawCpc > 0 ? Number(rawCpc.toFixed(2)) : clicks > 0 ? Number((cost / clicks).toFixed(2)) : 0;
  return { clicks, impressions, ctr, cost, avgCpc };
}

function normalizeDay(raw: string): DayOfWeek | null {
  const s = raw.trim().toLowerCase();
  if (/星期一|週一|monday|^mon\b/.test(s)) return '週一';
  if (/星期二|週二|tuesday|^tue\b/.test(s)) return '週二';
  if (/星期三|週三|wednesday|^wed\b/.test(s)) return '週三';
  if (/星期四|週四|thursday|^thu\b/.test(s)) return '週四';
  if (/星期五|週五|friday|^fri\b/.test(s)) return '週五';
  if (/星期六|週六|saturday|^sat\b/.test(s)) return '週六';
  if (/星期日|星期天|週日|sunday|^sun\b/.test(s)) return '週日';
  return null;
}

function parseHour(raw: string): number | null {
  const s = raw.trim().toLowerCase();
  // Match "14:00", "14", "2 PM", "下午2點", "14 時"
  const ampm = s.match(/(\d{1,2})(?::\d{2})?\s*(am|pm)/i);
  if (ampm) {
    let h = Number.parseInt(ampm[1], 10);
    const period = ampm[2].toLowerCase();
    if (period === 'pm' && h < 12) h += 12;
    if (period === 'am' && h === 12) h = 0;
    return h >= 0 && h <= 23 ? h : null;
  }
  const zhAmPm = s.match(/(上午|下午|晚上|凌晨)\s*(\d{1,2})/);
  if (zhAmPm) {
    let h = Number.parseInt(zhAmPm[2], 10);
    if ((zhAmPm[1] === '下午' || zhAmPm[1] === '晚上') && h < 12) h += 12;
    if (zhAmPm[1] === '凌晨' && h === 12) h = 0;
    return h >= 0 && h <= 23 ? h : null;
  }
  const numMatch = s.match(/(\d{1,2})/);
  if (numMatch) {
    const h = Number.parseInt(numMatch[1], 10);
    if (h >= 0 && h <= 23) return h;
  }
  return null;
}

function normalizeDevice(raw: string): string {
  const s = raw.trim().toLowerCase();
  // Match tablet/平板 BEFORE 電腦 because「平板電腦」contains「電腦」
  if (/tablet|平板/.test(s)) return '平板電腦';
  if (/tv|電視/.test(s)) return '電視螢幕';
  if (/mobile|行動裝置|手機|smartphone/.test(s)) return '行動裝置';
  if (/computer|desktop|電腦|桌上型/.test(s)) return '電腦';
  return raw.trim();
}

function normalizeGender(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (/female|女性|女/.test(s)) return '女性';
  if (/male|男性|男/.test(s)) return '男性';
  if (/undetermined|unknown|未知|不詳/.test(s)) return '未知';
  return raw.trim();
}

function normalizeAge(raw: string): string {
  const s = raw.trim().replace(/\s+/g, '');
  if (/undetermined|unknown|未知|不詳/i.test(s)) return '未知';
  if (/65|以上/.test(s)) return '65+';
  const range = s.match(/(\d{2})[-–~至到](\d{2})/);
  if (range) return `${range[1]}–${range[2]}`;
  return raw.trim();
}

function detectHeaderRowIndex(rows: string[][]): { headerIndex: number; dateRange?: string } {
  let dateRange: string | undefined;
  const metricKeywords = /(點擊|clicks|曝光|impressions|互動|interactions|費用|cost|點閱率|ctr|cpc)/i;
  const dimKeywords = /(日期|day|date|聯播網|network|管道|channel|裝置|device|星期|hour|小時|性別|gender|年齡|age|目標對象|受眾|audience|區隔|segment|關鍵字|keyword|搜尋字詞|search term|標題|headline|說明|description|素材資源|asset)/i;

  for (let i = 0; i < Math.min(10, rows.length); i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;
    const joined = row.join(' ').trim();

    // Google Ads 2nd preamble line is often the date range
    if (i < 4 && row.filter((c) => c.trim()).length <= 2) {
      if (/\d{4}.*[-–~至].*\d{1,2}|\w{3}\s+\d{1,2},\s+\d{4}/i.test(joined)) {
        dateRange = joined;
        continue;
      }
    }

    const nonEmptyCount = row.filter((c) => c.trim() !== '').length;
    if (nonEmptyCount >= 2 && (metricKeywords.test(joined) || dimKeywords.test(joined))) {
      // Ensure it looks like headers (not a single title cell)
      const headerHits = row.filter((cell) => metricKeywords.test(cell) || dimKeywords.test(cell)).length;
      if (headerHits >= 2) {
        return { headerIndex: i, dateRange };
      }
    }
  }
  return { headerIndex: 0, dateRange };
}

function autoDetectSection(headers: string[], fileName: string): SectionKey | 'ad-assets' | null {
  const lowerName = fileName.toLowerCase();

  // Check explicit header columns first (highest confidence)
  if (findColumnIndex(headers, [/^(廣告標題|標題|headline|headline 1)$/i]) !== -1 &&
      findColumnIndex(headers, [/^(廣告說明|說明|description|description 1)$/i]) !== -1) {
    return 'ad-assets';
  }
  if (findColumnIndex(headers, [/素材資源類型|asset type/i]) !== -1 &&
      findColumnIndex(headers, [/素材資源|asset/i]) !== -1) {
    return 'ad-assets';
  }
  if (findColumnIndex(headers, [/^(廣告標題|標題|headline)/i]) !== -1) return 'headlines';
  if (findColumnIndex(headers, [/^(廣告說明|說明|description)/i]) !== -1) return 'descriptions';
  if (findColumnIndex(headers, [/搜尋關鍵字|關鍵字|搜尋字詞|keyword|search term/i]) !== -1) return 'keywords';
  if (findColumnIndex(headers, [/目標對象區隔|受眾區隔|目標對象|audience segment|^audience$/i]) !== -1) return 'audienceSegments';
  if (findColumnIndex(headers, [/性別|gender/i]) !== -1) return 'gender';
  if (findColumnIndex(headers, [/年齡|age/i]) !== -1) return 'age';
  if (findColumnIndex(headers, [/裝置|device/i]) !== -1) return 'devices';
  if (findColumnIndex(headers, [/小時|hour|廣告時段|ad schedule|時段/i]) !== -1) return 'schedule';
  if (findColumnIndex(headers, [/星期|day of week/i]) !== -1) return 'schedule';
  if (findColumnIndex(headers, [/聯播網|管道|廣告活動類型|network|channel|campaign type/i]) !== -1) return 'channels';
  if (findColumnIndex(headers, [/^(日期|天|day|date)$/i]) !== -1) return 'overview';

  // Fallback to filename hint
  if (/keyword|關鍵字|搜尋字詞/.test(lowerName)) return 'keywords';
  if (/audience|目標對象|受眾/.test(lowerName)) return 'audienceSegments';
  if (/headline|標題/.test(lowerName)) return 'headlines';
  if (/desc|說明/.test(lowerName)) return 'descriptions';
  if (/device|裝置/.test(lowerName)) return 'devices';
  if (/gender|性別/.test(lowerName)) return 'gender';
  if (/age|年齡/.test(lowerName)) return 'age';
  if (/schedule|hour|time|時段|時間/.test(lowerName)) return 'schedule';
  if (/channel|network|管道|聯播網/.test(lowerName)) return 'channels';
  if (/overview|daily|campaign|成效|日期/.test(lowerName)) return 'overview';

  return null;
}

export function parseTableRows(
  rawRows: string[][],
  fileName: string,
  forcedSection?: SectionKey
): ParseResult {
  const { headerIndex, dateRange } = detectHeaderRowIndex(rawRows);
  const headers = (rawRows[headerIndex] || []).map((h) => String(h ?? '').trim());
  const dataRows = rawRows.slice(headerIndex + 1).map((r) => r.map((c) => String(c ?? '').trim()));

  const detectedSection = forcedSection ?? autoDetectSection(headers, fileName);
  const isTextOnlySection =
    detectedSection === 'keywords' ||
    detectedSection === 'headlines' ||
    detectedSection === 'descriptions';

  if ((headers.length < 2 && !isTextOnlySection) || headers.length === 0 || dataRows.length === 0) {
    return {
      section: detectedSection,
      rowCount: 0,
      fileName,
      error: '檔案中找不到有效的欄位標題或資料列，請確認格式。',
    };
  }

  if (!detectedSection) {
    return {
      section: null,
      rowCount: 0,
      fileName,
      error: '無法自動辨識此檔案對應的報表項目，請使用下方指定項目的上傳欄位。',
    };
  }

  const currency = detectCurrency(headers, dataRows);

  const idxClicks = findColumnIndex(headers, [/^點擊次數$|^點擊$|^clicks$/i, /點擊|clicks/i]);
  const idxImpr = findColumnIndex(headers, [/^曝光次數$|^曝光$|^impr\.?$|^impressions$/i, /曝光|impr/i]);
  const idxCtr = findColumnIndex(headers, [/^點閱率$|^點擊率$|^ctr$/i, /點閱率|點擊率|ctr/i]);
  const idxCost = findColumnIndex(headers, [/^費用$|^花費$|^cost$/i, /費用|花費|cost|spend/i]);
  const idxCpc = findColumnIndex(headers, [/平均單次點擊出價|平均\s*cpc|avg\.?\s*cpc|單次點擊/i]);

  if (detectedSection === 'overview') {
    const idxDate = findColumnIndex(headers, [/^(日期|天|day|date|時間|廣告活動|campaign)$/i]);
    const labelIdx = idxDate >= 0 ? idxDate : 0;
    const dailyMap = new Map<string, DailyPerformance>();

    for (const row of dataRows) {
      if (isSummaryOrEmptyRow(row, labelIdx)) continue;
      const dateRaw = row[labelIdx];
      // Shorten YYYY-MM-DD to MM/DD if all dates are full ISO
      const dateLabel = /^\d{4}[-/]\d{2}[-/]\d{2}$/.test(dateRaw)
        ? dateRaw.slice(5).replace('-', '/')
        : dateRaw;
      const m = extractMetrics(row, idxClicks, idxImpr, idxCtr, idxCost, idxCpc);
      const prev = dailyMap.get(dateLabel);
      if (prev) {
        const clicks = prev.clicks + m.clicks;
        const impressions = prev.impressions + m.impressions;
        const cost = Number((prev.cost + m.cost).toFixed(2));
        dailyMap.set(dateLabel, {
          date: dateLabel,
          clicks,
          impressions,
          cost,
          ctr: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
          avgCpc: clicks > 0 ? Number((cost / clicks).toFixed(2)) : 0,
        });
      } else {
        dailyMap.set(dateLabel, { date: dateLabel, ...m });
      }
    }

    const daily = Array.from(dailyMap.values());
    return { section: 'overview', rowCount: daily.length, dateRange, currency, fileName, daily };
  }

  if (detectedSection === 'channels') {
    const idxChannel = findColumnIndex(headers, [/聯播網|管道|廣告活動類型|network|channel|campaign type|廣告活動|campaign/i]);
    const idxInteractions = findColumnIndex(headers, [
      /^互動次數$|^互動$|^interactions$/i,
      /互動次數|互動(?!率)|interactions/i,
    ]);
    const labelIdx = idxChannel >= 0 ? idxChannel : 0;
    const map = new Map<string, ChannelPerformance>();

    for (const row of dataRows) {
      if (isSummaryOrEmptyRow(row, labelIdx)) continue;
      const channel = row[labelIdx];
      const m = extractMetrics(row, idxClicks, idxImpr, idxCtr, idxCost, idxCpc);
      const rowInteractions =
        idxInteractions >= 0 ? Math.round(parseNumeric(row[idxInteractions])) : m.clicks;
      const prev = map.get(channel);
      if (prev) {
        const clicks = prev.clicks + m.clicks;
        const impressions = prev.impressions + m.impressions;
        const interactions = (prev.interactions ?? prev.clicks) + rowInteractions;
        const cost = Number((prev.cost + m.cost).toFixed(2));
        map.set(channel, {
          channel,
          clicks,
          impressions,
          interactions,
          cost,
          ctr: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
          avgCpc: clicks > 0 ? Number((cost / clicks).toFixed(2)) : 0,
        });
      } else {
        map.set(channel, { channel, interactions: rowInteractions, ...m });
      }
    }

    const channels = Array.from(map.values()).sort((a, b) => b.clicks - a.clicks);
    return { section: 'channels', rowCount: channels.length, dateRange, currency, fileName, channels };
  }

  if (detectedSection === 'devices') {
    const idxDevice = findColumnIndex(headers, [/裝置|device/i]);
    const labelIdx = idxDevice >= 0 ? idxDevice : 0;
    const map = new Map<string, DevicePerformance>();

    for (const row of dataRows) {
      if (isSummaryOrEmptyRow(row, labelIdx)) continue;
      const device = normalizeDevice(row[labelIdx]);
      const m = extractMetrics(row, idxClicks, idxImpr, idxCtr, idxCost, idxCpc);
      const prev = map.get(device);
      if (prev) {
        const clicks = prev.clicks + m.clicks;
        const impressions = prev.impressions + m.impressions;
        const cost = Number((prev.cost + m.cost).toFixed(2));
        map.set(device, {
          device,
          clicks,
          impressions,
          cost,
          ctr: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
          avgCpc: clicks > 0 ? Number((cost / clicks).toFixed(2)) : 0,
        });
      } else {
        map.set(device, { device, ...m });
      }
    }

    const devices = Array.from(map.values()).sort((a, b) => b.clicks - a.clicks);
    return { section: 'devices', rowCount: devices.length, dateRange, currency, fileName, devices };
  }

  if (detectedSection === 'schedule') {
    const idxDay = findColumnIndex(headers, [/星期|day of week|週/i]);
    const idxHour = findColumnIndex(headers, [/小時|hour|時段|time/i]);
    const combinedIdx = idxDay === -1 && idxHour === -1 ? 0 : -1;
    const map = new Map<string, ScheduleCell>();

    for (const row of dataRows) {
      const refIdx = idxDay >= 0 ? idxDay : idxHour >= 0 ? idxHour : 0;
      if (isSummaryOrEmptyRow(row, refIdx)) continue;

      let day: DayOfWeek | null = idxDay >= 0 ? normalizeDay(row[idxDay]) : null;
      let hour: number | null = idxHour >= 0 ? parseHour(row[idxHour]) : null;

      if (combinedIdx >= 0) {
        day = normalizeDay(row[combinedIdx]);
        hour = parseHour(row[combinedIdx]);
      } else if (day && hour === null && idxDay >= 0) {
        // Sometimes Google Ads "星期與小時" puts both in one column like "星期一, 14:00"
        hour = parseHour(row[idxDay]);
      }

      if (!day && hour === null) continue;
      const resolvedDay: DayOfWeek = day ?? '週一';
      const resolvedHour = hour ?? 12;
      const key = `${resolvedDay}-${resolvedHour}`;
      const m = extractMetrics(row, idxClicks, idxImpr, idxCtr, idxCost, idxCpc);

      const prev = map.get(key);
      if (prev) {
        const clicks = prev.clicks + m.clicks;
        const impressions = prev.impressions + m.impressions;
        const cost = Number((prev.cost + m.cost).toFixed(2));
        map.set(key, {
          day: resolvedDay,
          hour: resolvedHour,
          clicks,
          impressions,
          cost,
          ctr: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
          avgCpc: clicks > 0 ? Number((cost / clicks).toFixed(2)) : 0,
        });
      } else {
        map.set(key, { day: resolvedDay, hour: resolvedHour, ...m });
      }
    }

    const schedule = Array.from(map.values());
    return { section: 'schedule', rowCount: schedule.length, dateRange, currency, fileName, schedule };
  }

  if (detectedSection === 'gender') {
    const idxGender = findColumnIndex(headers, [/性別|gender/i]);
    const labelIdx = idxGender >= 0 ? idxGender : 0;
    const map = new Map<string, GenderPerformance>();

    for (const row of dataRows) {
      if (isSummaryOrEmptyRow(row, labelIdx)) continue;
      const gender = normalizeGender(row[labelIdx]);
      const m = extractMetrics(row, idxClicks, idxImpr, idxCtr, idxCost, idxCpc);
      const prev = map.get(gender);
      if (prev) {
        const clicks = prev.clicks + m.clicks;
        const impressions = prev.impressions + m.impressions;
        const cost = Number((prev.cost + m.cost).toFixed(2));
        map.set(gender, {
          gender,
          clicks,
          impressions,
          cost,
          ctr: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
          avgCpc: clicks > 0 ? Number((cost / clicks).toFixed(2)) : 0,
        });
      } else {
        map.set(gender, { gender, ...m });
      }
    }

    const gender = Array.from(map.values()).sort((a, b) => b.clicks - a.clicks);
    return { section: 'gender', rowCount: gender.length, dateRange, currency, fileName, gender };
  }

  if (detectedSection === 'age') {
    const idxAge = findColumnIndex(headers, [/年齡|age/i]);
    const labelIdx = idxAge >= 0 ? idxAge : 0;
    const map = new Map<string, AgePerformance>();

    for (const row of dataRows) {
      if (isSummaryOrEmptyRow(row, labelIdx)) continue;
      const ageRange = normalizeAge(row[labelIdx]);
      const m = extractMetrics(row, idxClicks, idxImpr, idxCtr, idxCost, idxCpc);
      const prev = map.get(ageRange);
      if (prev) {
        const clicks = prev.clicks + m.clicks;
        const impressions = prev.impressions + m.impressions;
        const cost = Number((prev.cost + m.cost).toFixed(2));
        map.set(ageRange, {
          ageRange,
          clicks,
          impressions,
          cost,
          ctr: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
          avgCpc: clicks > 0 ? Number((cost / clicks).toFixed(2)) : 0,
        });
      } else {
        map.set(ageRange, { ageRange, ...m });
      }
    }

    const ageOrder = ['18–24', '25–34', '35–44', '45–54', '55–64', '65+', '未知'];
    const age = Array.from(map.values()).sort((a, b) => {
      const ia = ageOrder.indexOf(a.ageRange);
      const ib = ageOrder.indexOf(b.ageRange);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return b.clicks - a.clicks;
    });
    return { section: 'age', rowCount: age.length, dateRange, currency, fileName, age };
  }

  if (detectedSection === 'audiencePerformance' || detectedSection === 'audienceSegments') {
    const idxSeg = findColumnIndex(headers, [
      /目標對象區隔|受眾區隔|目標對象成效|目標對象|受眾類型|分析項目|興趣|類別|audience segment|audience|區隔|segment|category|type|name/i,
    ]);
    const labelIdx = idxSeg >= 0 ? idxSeg : 0;
    const map = new Map<string, AudienceSegmentPerformance>();

    for (const row of dataRows) {
      if (isSummaryOrEmptyRow(row, labelIdx)) continue;
      const segment = row[labelIdx];
      const m = extractMetrics(row, idxClicks, idxImpr, idxCtr, idxCost, idxCpc);
      const prev = map.get(segment);
      if (prev) {
        const clicks = prev.clicks + m.clicks;
        const impressions = prev.impressions + m.impressions;
        const cost = Number((prev.cost + m.cost).toFixed(2));
        map.set(segment, {
          segment,
          clicks,
          impressions,
          cost,
          ctr: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
          avgCpc: clicks > 0 ? Number((cost / clicks).toFixed(2)) : 0,
        });
      } else {
        map.set(segment, { segment, ...m });
      }
    }

    const items = Array.from(map.values());
    if (detectedSection === 'audiencePerformance') {
      return {
        section: 'audiencePerformance',
        rowCount: items.length,
        dateRange,
        currency,
        fileName,
        audiencePerformance: items,
      };
    }

    const audienceSegments = items.sort((a, b) => b.clicks - a.clicks);
    return {
      section: 'audienceSegments',
      rowCount: audienceSegments.length,
      dateRange,
      currency,
      fileName,
      audienceSegments,
    };
  }

  if (detectedSection === 'keywords') {
    const idxKw = findColumnIndex(headers, [/搜尋關鍵字|關鍵字|搜尋字詞|keyword|search term/i]);
    const idxMatch = findColumnIndex(headers, [/比對類型|match type/i]);
    const idxCategory = findColumnIndex(headers, [/群組|分類|廣告群組|ad group|category/i]);
    const labelIdx = idxKw >= 0 ? idxKw : 0;
    const map = new Map<string, KeywordPerformance>();

    for (const row of dataRows) {
      if (isSummaryOrEmptyRow(row, labelIdx)) continue;
      const keyword = row[labelIdx].replace(/^["[\]#]+|["[\]]+$/g, '').trim();
      const matchType = idxMatch >= 0 && row[idxMatch] ? row[idxMatch] : undefined;
      const category = idxCategory >= 0 && row[idxCategory] ? row[idxCategory] : undefined;
      const m = extractMetrics(row, idxClicks, idxImpr, idxCtr, idxCost, idxCpc);
      const prev = map.get(keyword);
      if (prev) {
        const clicks = prev.clicks + m.clicks;
        const impressions = prev.impressions + m.impressions;
        const cost = Number((prev.cost + m.cost).toFixed(2));
        map.set(keyword, {
          keyword,
          matchType: prev.matchType || matchType,
          category: prev.category || category,
          clicks,
          impressions,
          cost,
          ctr: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
          avgCpc: clicks > 0 ? Number((cost / clicks).toFixed(2)) : 0,
        });
      } else {
        map.set(keyword, { keyword, matchType, category, ...m });
      }
    }

    const keywords = Array.from(map.values()).sort((a, b) => b.clicks - a.clicks);
    return { section: 'keywords', rowCount: keywords.length, dateRange, currency, fileName, keywords };
  }

  if (detectedSection === 'ad-assets') {
    const idxAsset = findColumnIndex(headers, [/^素材資源$|^asset$/i, /素材資源|asset/i]);
    const idxType = findColumnIndex(headers, [/素材資源類型|asset type|類型|type/i]);
    const idxRating = findColumnIndex(headers, [/成效|performance|評等|rating/i]);
    const idxHeadlineCol = findColumnIndex(headers, [/廣告標題|標題|headline/i]);
    const idxDescCol = findColumnIndex(headers, [/廣告說明|說明|description/i]);

    const headlines: AdCopyPerformance[] = [];
    const descriptions: AdCopyPerformance[] = [];

    if (idxAsset >= 0 && idxType >= 0) {
      for (const row of dataRows) {
        if (isSummaryOrEmptyRow(row, idxAsset)) continue;
        const text = row[idxAsset];
        const typeStr = row[idxType].toLowerCase();
        const rating = idxRating >= 0 && row[idxRating] ? row[idxRating] : undefined;
        const m = extractMetrics(row, idxClicks, idxImpr, idxCtr, idxCost, idxCpc);
        if (/標題|headline/.test(typeStr)) {
          headlines.push({ text, type: 'headline', rating, ...m });
        } else if (/說明|description/.test(typeStr)) {
          descriptions.push({ text, type: 'description', rating, ...m });
        }
      }
    } else if (idxHeadlineCol >= 0 || idxDescCol >= 0) {
      for (const row of dataRows) {
        const refIdx = idxHeadlineCol >= 0 ? idxHeadlineCol : idxDescCol;
        if (isSummaryOrEmptyRow(row, refIdx)) continue;
        const rating = idxRating >= 0 && row[idxRating] ? row[idxRating] : undefined;
        const m = extractMetrics(row, idxClicks, idxImpr, idxCtr, idxCost, idxCpc);
        if (idxHeadlineCol >= 0 && row[idxHeadlineCol] && row[idxHeadlineCol] !== '--') {
          headlines.push({ text: row[idxHeadlineCol], type: 'headline', rating, ...m });
        }
        if (idxDescCol >= 0 && row[idxDescCol] && row[idxDescCol] !== '--') {
          descriptions.push({ text: row[idxDescCol], type: 'description', rating, ...m });
        }
      }
    }

    return {
      section: 'ad-assets',
      rowCount: headlines.length + descriptions.length,
      dateRange,
      currency,
      fileName,
      headlines: headlines.sort((a, b) => b.clicks - a.clicks),
      descriptions: descriptions.sort((a, b) => b.clicks - a.clicks),
    };
  }

  // Headlines or Descriptions individually
  const isHeadline = detectedSection === 'headlines';
  const idxText = findColumnIndex(
    headers,
    isHeadline
      ? [/廣告標題|標題|headline|素材資源|asset/i]
      : [/廣告說明|說明|description|素材資源|asset/i]
  );
  const idxRating = findColumnIndex(headers, [/成效|performance|評等|rating/i]);
  const labelIdx = idxText >= 0 ? idxText : 0;
  const items: AdCopyPerformance[] = [];

  for (const row of dataRows) {
    if (isSummaryOrEmptyRow(row, labelIdx)) continue;
    const text = row[labelIdx];
    const rating = idxRating >= 0 && row[idxRating] ? row[idxRating] : undefined;
    const m = extractMetrics(row, idxClicks, idxImpr, idxCtr, idxCost, idxCpc);
    items.push({ text, type: isHeadline ? 'headline' : 'description', rating, ...m });
  }

  items.sort((a, b) => b.clicks - a.clicks);

  return isHeadline
    ? { section: 'headlines', rowCount: items.length, dateRange, currency, fileName, headlines: items }
    : { section: 'descriptions', rowCount: items.length, dateRange, currency, fileName, descriptions: items };
}

function decodeTextBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  // Detect UTF-16LE BOM (Google Ads "Excel .csv" export uses UTF-16LE!)
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(buffer);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(buffer);
  }
  return new TextDecoder('utf-8').decode(buffer);
}

export async function parseGoogleAdsFile(
  file: File,
  forcedSection?: SectionKey
): Promise<ParseResult> {
  const ext = file.name.split('.').pop()?.toLowerCase();

  try {
    if (ext === 'xlsx' || ext === 'xls') {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, {
        header: 1,
        defval: '',
        raw: false,
      });
      const stringRows = rawRows.map((row) =>
        Array.isArray(row) ? row.map((c) => String(c ?? '')) : []
      );
      return parseTableRows(stringRows, file.name, forcedSection);
    }

    const buffer = await file.arrayBuffer();
    const text = decodeTextBuffer(buffer);
    const parsed = Papa.parse<string[]>(text, {
      skipEmptyLines: true,
    });
    return parseTableRows(parsed.data, file.name, forcedSection);
  } catch (err) {
    return {
      section: forcedSection ?? null,
      rowCount: 0,
      fileName: file.name,
      error: err instanceof Error ? `檔案讀取失敗：${err.message}` : '檔案讀取失敗',
    };
  }
}

export function parsePastedText(text: string, forcedSection?: SectionKey): ParseResult {
  const parsed = Papa.parse<string[]>(text.trim(), {
    skipEmptyLines: true,
  });
  return parseTableRows(parsed.data, '手動貼上資料', forcedSection);
}

const CSV_TEMPLATES: Record<SectionKey, { fileName: string; content: string }> = {
  overview: {
    fileName: 'google_ads_廣告成效_範本.csv',
    content: [
      '日期,點擊,曝光,點閱率,費用,平均單次點擊出價',
      '2026-11-01,312,6420,4.86%,4836,15.50',
      '2026-11-02,345,6910,4.99%,5210,15.10',
      '2026-11-03,418,7980,5.24%,6270,15.00',
    ].join('\n'),
  },
  channels: {
    fileName: 'google_ads_管道成效_範本.csv',
    content: [
      '聯播網,點擊,曝光,互動',
      'Google 搜尋,8940,132450,8940',
      '最高成效 (Performance Max),3680,74200,4120',
      'YouTube 影片,1640,48600,3850',
      '多媒體廣告聯播網,1120,31800,1240',
    ].join('\n'),
  },
  devices: {
    fileName: 'google_ads_裝置分布_範本.csv',
    content: [
      '裝置,點擊,曝光',
      '行動裝置,10845,198600',
      '電腦,4520,84100',
      '平板電腦,722,21850',
      '電視螢幕,148,5420',
    ].join('\n'),
  },
  schedule: {
    fileName: 'google_ads_廣告顯示時間_範本.csv',
    content: [
      '星期幾,小時,點擊,曝光,點閱率,費用,平均單次點擊出價',
      '星期一,09:00,68,1250,5.44%,980,14.41',
      '星期一,14:00,85,1480,5.74%,1240,14.59',
      '星期一,21:00,112,1840,6.09%,1820,16.25',
      '星期二,10:00,92,1610,5.71%,1380,15.00',
      '星期三,21:00,126,2020,6.24%,2040,16.19',
    ].join('\n'),
  },
  gender: {
    fileName: 'google_ads_目標客層_性別_範本.csv',
    content: [
      '性別,點擊,曝光,點閱率,費用,平均單次點擊出價',
      '女性,8620,154800,5.57%,126714,14.70',
      '男性,6180,121400,5.09%,98880,16.00',
      '未知,1287,28350,4.54%,17967,13.96',
    ].join('\n'),
  },
  age: {
    fileName: 'google_ads_目標客層_年齡_範本.csv',
    content: [
      '年齡,點擊,曝光,點閱率,費用,平均單次點擊出價',
      '18-24,1940,41200,4.71%,25608,13.20',
      '25-34,5480,94600,5.79%,84940,15.50',
      '35-44,4320,77800,5.55%,69120,16.00',
      '45-54,2210,44600,4.96%,34255,15.50',
      '55-64,1040,23400,4.44%,14872,14.30',
      '65+,410,10150,4.04%,5494,13.40',
    ].join('\n'),
  },
  audiencePerformance: {
    fileName: 'google_ads_目標對象成效_範本.csv',
    content: [
      '目標對象,點擊,曝光,點閱率',
      '潛在目標消費者,5420,89600,6.05%',
      '興趣相似目標對象,4180,76400,5.47%',
      '自訂目標對象區隔,3290,54800,6.00%',
      '詳盡客層,2140,42300,5.06%',
    ].join('\n'),
  },
  audienceSegments: {
    fileName: 'google_ads_目標對象區隔_範本.csv',
    content: [
      '目標對象區隔,點擊,曝光,點閱率',
      '高等教育與研究所進修,3820,61400,6.22%',
      '商業與行銷服務,3140,54200,5.79%',
      '企業管理與商管課程,2490,44800,5.56%',
      '留學與海外雙聯學位,2180,36900,5.91%',
    ].join('\n'),
  },
  keywords: {
    fileName: 'google_ads_搜尋關鍵字_範本.csv',
    content: [
      '搜尋關鍵字,關鍵字群組',
      '關鍵字範例 1,群組 A',
      '關鍵字範例 2,群組 B',
      '關鍵字範例 3,群組 C',
    ].join('\n'),
  },
  headlines: {
    fileName: 'google_ads_廣告標題_範本.csv',
    content: [
      '廣告標題,點擊,曝光',
      '廣告標題範例 1,420,8500',
      '廣告標題範例 2,310,6200',
    ].join('\n'),
  },
  descriptions: {
    fileName: 'google_ads_廣告說明_範本.csv',
    content: [
      '廣告說明,點擊,曝光',
      '廣告說明文案範例 1,560,11200',
      '廣告說明文案範例 2,390,8900',
    ].join('\n'),
  },
};

export function downloadCsvTemplate(section: SectionKey): void {
  const tpl = CSV_TEMPLATES[section];
  // Prepend UTF-8 BOM so Microsoft Excel displays Traditional Chinese properly
  const blob = new Blob([`\uFEFF${tpl.content}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = tpl.fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
