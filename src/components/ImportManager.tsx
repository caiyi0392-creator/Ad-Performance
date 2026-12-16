import { useRef, useState } from 'react';
import {
  BookmarkCheck,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Trash2,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { SECTION_METADATA } from '../data/sampleAdsData';
import type { AdsDataset, ParseResult, SectionKey } from '../types/ads';
import { formatTimestamp } from '../utils/formatters';
import {
  downloadCsvTemplate,
  parseGoogleAdsFile,
  parsePastedText,
} from '../utils/googleAdsParser';

interface ImportManagerProps {
  dataset: AdsDataset;
  focusedSection?: SectionKey | null;
  hasCustomSample?: boolean;
  onApplyParseResults: (results: ParseResult[]) => void;
  onUpdateMeta: (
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
  ) => void;
  onSetAsSample: () => Promise<{ savedToServer: boolean }>;
  onResetToSample: () => void;
  onClearAll: () => void;
  onRestoreBackup: (data: AdsDataset) => void;
}

const SECTION_LABELS: Record<SectionKey | 'ad-assets', string> = {
  overview: '廣告成效（每日趨勢）',
  channels: '管道成效',
  devices: '裝置分布',
  schedule: '廣告顯示時間',
  gender: '目標客層：性別',
  age: '目標客層：年齡',
  audiencePerformance: '目標對象成效',
  audienceSegments: '目標對象區隔',
  keywords: '搜尋關鍵字',
  headlines: '廣告標題',
  descriptions: '廣告說明',
  'ad-assets': '廣告標題與說明（合併素材資源）',
};

export function ImportManager({
  dataset,
  focusedSection,
  hasCustomSample,
  onApplyParseResults,
  onUpdateMeta,
  onSetAsSample,
  onResetToSample,
  onClearAll,
  onRestoreBackup,
}: ImportManagerProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSavingSample, setIsSavingSample] = useState(false);
  const [recentLogs, setRecentLogs] = useState<ParseResult[]>([]);
  const [pasteTarget, setPasteTarget] = useState<SectionKey | null>(null);
  const [pasteContent, setPasteContent] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [exportedJsonPreview, setExportedJsonPreview] = useState<string | null>(null);

  const batchInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const sectionFileRefs = useRef<Partial<Record<SectionKey, HTMLInputElement | null>>>({});

  const getSectionCount = (key: SectionKey): number => {
    switch (key) {
      case 'overview':
        return dataset.daily.length;
      case 'channels':
        return dataset.channels.length;
      case 'devices':
        return dataset.devices.length;
      case 'schedule':
        return dataset.schedule.length;
      case 'gender':
        return dataset.gender.length;
      case 'age':
        return dataset.age.length;
      case 'audiencePerformance':
        return dataset.audiencePerformance.length;
      case 'audienceSegments':
        return dataset.audienceSegments.length;
      case 'keywords':
        return dataset.keywords.length;
      case 'headlines':
        return dataset.headlines.length;
      case 'descriptions':
        return dataset.descriptions.length;
    }
  };

  const processFiles = async (files: FileList | File[], forcedSection?: SectionKey) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    setIsProcessing(true);
    try {
      const results: ParseResult[] = [];
      for (const file of fileArray) {
        const res = await parseGoogleAdsFile(file, forcedSection);
        results.push(res);
      }
      setRecentLogs((prev) => [...results, ...prev].slice(0, 10));
      const valid = results.filter((r) => !r.error && r.rowCount > 0);
      if (valid.length > 0) {
        onApplyParseResults(valid);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePasteSubmit = () => {
    if (!pasteTarget || !pasteContent.trim()) return;
    const res = parsePastedText(pasteContent, pasteTarget);
    setRecentLogs((prev) => [res, ...prev].slice(0, 10));
    if (!res.error && res.rowCount > 0) {
      onApplyParseResults([res]);
      setPasteContent('');
      setPasteTarget(null);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(dataset, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admetrics_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupMessage('已下載 JSON 備份檔案');
  };

  const handleCopyJson = async () => {
    const jsonText = JSON.stringify(dataset);
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(jsonText);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = jsonText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setExportedJsonPreview(null);
      setBackupMessage('已複製目前完整報表 JSON 至剪貼簿，可直接貼上使用');
    } else {
      setExportedJsonPreview(jsonText);
      setBackupMessage('請全選並複製下方欄位中的 JSON 內容');
    }
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AdsDataset;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !Array.isArray(parsed.daily) ||
        !Array.isArray(parsed.channels)
      ) {
        setBackupMessage('備份檔案格式不正確，請選擇由本系統匯出的 JSON 檔案');
        return;
      }
      onRestoreBackup({
        ...parsed,
        audiencePerformance: Array.isArray(parsed.audiencePerformance)
          ? parsed.audiencePerformance
          : [],
        audienceSegments: Array.isArray(parsed.audienceSegments)
          ? parsed.audienceSegments
          : [],
        isSample: false,
      });
      setBackupMessage(`已還原備份：${file.name}`);
    } catch {
      setBackupMessage('無法解析 JSON 備份檔案');
    }
  };

  return (
    <div className="space-y-6">
      {/* Smart Multi-File Dropzone */}
      <section aria-label="智慧批次匯入 Google Ads 報表" className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            智慧匯入 Google Ads 報表
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            支援一次拖曳或選取多個 CSV、TSV 或 Excel (.xlsx) 報表，系統會自動辨識繁中／英文欄位並略過表頭與總計列
          </p>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) {
              void processFiles(e.dataTransfer.files);
            }
          }}
          onClick={() => batchInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              batchInputRef.current?.click();
            }
          }}
          className={`mt-5 border-2 border-dashed rounded-xl px-6 py-10 text-center cursor-pointer transition-colors ${
            isDragging
              ? 'border-blue-500 bg-blue-50/60'
              : 'border-slate-300 bg-slate-50/50 hover:border-slate-400 hover:bg-slate-50'
          }`}
        >
          <input
            ref={batchInputRef}
            type="file"
            multiple
            accept=".csv,.tsv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                void processFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <Upload className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="mt-3 text-sm font-medium text-slate-800">
            {isProcessing ? '正在解析報表資料...' : '拖曳 Google Ads 匯出檔案至此，或點擊選擇檔案'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            支援 .csv（含 Google Ads Excel UTF-16 格式）、.tsv、.xlsx · 資料僅儲存在您的本機瀏覽器中
          </p>
        </div>

        {/* Upload result feedback */}
        {recentLogs.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700">最近匯入紀錄</span>
              <button
                type="button"
                onClick={() => setRecentLogs([])}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                清除紀錄
              </button>
            </div>
            <ul className="divide-y divide-slate-100 text-xs">
              {recentLogs.map((log, i) => {
                const isOk = !log.error && log.rowCount > 0;
                return (
                  <li key={`${log.fileName}-${i}`} className="py-2 flex items-start justify-between gap-4">
                    <div className="flex items-start gap-2 min-w-0">
                      {isOk ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <span className="font-medium text-slate-800">{log.fileName}</span>
                        {isOk && log.section ? (
                          <span className="text-slate-500 ml-2">
                            已更新「{SECTION_LABELS[log.section]}」· 共{' '}
                            <span className="font-mono tabular-nums text-slate-800">
                              {log.rowCount}
                            </span>{' '}
                            筆
                          </span>
                        ) : (
                          <span className="text-red-600 ml-2">
                            {log.error || '檔案中無有效數據'}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {/* Per-Section Upload Table & CSV Templates */}
      <section aria-label="各項目報表上傳與範本" className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">分項資料更新與範本下載</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            若需單獨更新某項指標，可直接點選「上傳更新」或下載標準 CSV 範本填寫後匯入
          </p>
        </div>

        <div className="divide-y divide-slate-100 mt-2">
          {SECTION_METADATA.map((sec) => {
            const count = getSectionCount(sec.key);
            const updatedAt = dataset.sectionUpdatedAt[sec.key];
            const isHighlighted = focusedSection === sec.key;
            const isPasteOpen = pasteTarget === sec.key;

            return (
              <div
                key={sec.key}
                className={`py-4 transition-colors ${
                  isHighlighted ? 'bg-blue-50/40 -mx-6 px-6' : ''
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <h3 className="text-sm font-semibold text-slate-900">{sec.label}</h3>
                      <span className="text-xs text-slate-500 font-mono tabular-nums">
                        {count} 筆資料
                      </span>
                      <span aria-hidden="true" className="text-slate-300 text-xs">·</span>
                      <span className="text-xs text-slate-400">
                        {updatedAt
                          ? `更新於 ${formatTimestamp(updatedAt)}`
                          : dataset.isSample
                          ? '範例資料'
                          : '尚未更新'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Google Ads 匯出路徑：{sec.googleAdsPath}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadCsvTemplate(sec.key)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-400" />
                      下載範本
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPasteTarget(isPasteOpen ? null : sec.key);
                        setPasteContent('');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        isPasteOpen
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" />
                      貼上資料
                    </button>

                    <button
                      type="button"
                      onClick={() => sectionFileRefs.current[sec.key]?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      上傳更新
                    </button>

                    <input
                      ref={(el) => {
                        sectionFileRefs.current[sec.key] = el;
                      }}
                      type="file"
                      accept=".csv,.tsv,.xlsx,.xls"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.length) {
                          void processFiles(e.target.files, sec.key);
                          e.target.value = '';
                        }
                      }}
                    />
                  </div>
                </div>

                {/* Inline paste box */}
                {isPasteOpen && (
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5">
                    <label className="block text-xs text-slate-600">
                      直接從 Excel 或 Google 試算表複製含標題列的表格並貼上（支援逗號或 Tab 分隔）：
                    </label>
                    <textarea
                      rows={5}
                      value={pasteContent}
                      onChange={(e) => setPasteContent(e.target.value)}
                      placeholder="例如：&#10;裝置,點擊,曝光,點閱率,費用,平均單次點擊出價&#10;行動裝置,1200,24000,5.00%,18000,15.00"
                      className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:bg-white focus:border-blue-500"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPasteTarget(null);
                          setPasteContent('');
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={handlePasteSubmit}
                        disabled={!pasteContent.trim()}
                        className="px-4 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 rounded-lg transition-colors"
                      >
                        解析並更新「{sec.label}」
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Report Metadata & Local Backup Controls */}
      <section aria-label="報表設定與備份" className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">報表基本設定與資料管理</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            自訂報表名稱、統計區間、幣別與廣告投放基本設定，或匯出備份檔供跨裝置使用
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="report-title" className="block text-xs font-medium text-slate-700 mb-1.5">
              報表名稱
            </label>
            <input
              id="report-title"
              type="text"
              value={dataset.reportTitle}
              onChange={(e) => onUpdateMeta({ reportTitle: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="report-range" className="block text-xs font-medium text-slate-700 mb-1.5">
              統計日期區間
            </label>
            <input
              id="report-range"
              type="text"
              value={dataset.dateRange}
              onChange={(e) => onUpdateMeta({ dateRange: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="report-currency" className="block text-xs font-medium text-slate-700 mb-1.5">
              顯示幣別
            </label>
            <select
              id="report-currency"
              value={dataset.currency}
              onChange={(e) => onUpdateMeta({ currency: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-500"
            >
              <option value="NT$">NT$（新台幣）</option>
              <option value="US$">US$（美元）</option>
              <option value="HK$">HK$（港幣）</option>
              <option value="$">$（通用貨幣）</option>
              <option value="¥">¥（日圓／人民幣）</option>
              <option value="€">€（歐元）</option>
            </select>
          </div>
        </div>

        <div className="mt-5 pt-5 border-t border-slate-100">
          <h3 className="text-xs font-semibold text-slate-800 mb-3">廣告投放基本設定</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="report-goal" className="block text-xs font-medium text-slate-700 mb-1.5">
                廣告目標
              </label>
              <input
                id="report-goal"
                type="text"
                value={dataset.campaignGoal ?? ''}
                onChange={(e) => onUpdateMeta({ campaignGoal: e.target.value })}
                placeholder="例如：增加點擊&曝光"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label htmlFor="report-scope" className="block text-xs font-medium text-slate-700 mb-1.5">
                範圍設定&語言
              </label>
              <input
                id="report-scope"
                type="text"
                value={dataset.targetScope ?? ''}
                onChange={(e) => onUpdateMeta({ targetScope: e.target.value })}
                placeholder="例如：全世界/英文、繁體中文、簡體中文"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label htmlFor="report-budget" className="block text-xs font-medium text-slate-700 mb-1.5">
                金額預算
              </label>
              <input
                id="report-budget"
                type="text"
                value={dataset.budget ?? ''}
                onChange={(e) => onUpdateMeta({ budget: e.target.value })}
                placeholder="例如：150"
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label htmlFor="report-dates" className="block text-xs font-medium text-slate-700 mb-1.5">
                投放日期
              </label>
              <input
                id="report-dates"
                type="text"
                value={dataset.campaignDates ?? ''}
                onChange={(e) => onUpdateMeta({ campaignDates: e.target.value })}
                placeholder="例如：12/11(五)–12/15(二)"
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-slate-400" />
              匯出 JSON 備份
            </button>

            <button
              type="button"
              onClick={() => void handleCopyJson()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Copy className="w-3.5 h-3.5 text-slate-400" />
              複製 JSON 資料
            </button>

            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-slate-400" />
              匯入 JSON 備份
            </button>
            <input
              ref={backupInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleImportJson(file);
                  e.target.value = '';
                }
              }}
            />

            <button
              type="button"
              disabled={isSavingSample}
              onClick={() => {
                setIsSavingSample(true);
                void onSetAsSample()
                  .then(({ savedToServer }) => {
                    setConfirmClear(false);
                    setBackupMessage(
                      savedToServer
                        ? '已將目前匯入的資料設為網站預設與範例資料，重新開啟網頁或點選「還原範例資料」皆會載入此份數據'
                        : '已將目前資料設為本機瀏覽器的預設範例資料'
                    );
                  })
                  .finally(() => setIsSavingSample(false));
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              {isSavingSample ? '儲存中...' : '將目前資料設為範例資料'}
            </button>

            <button
              type="button"
              onClick={() => {
                onResetToSample();
                setConfirmClear(false);
                setBackupMessage(
                  hasCustomSample
                    ? '已還原至您設定的預設範例資料'
                    : '已載入範例報表資料'
                );
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              還原範例資料
            </button>
          </div>

          <div className="flex items-center gap-2">
            {confirmClear ? (
              <>
                <span className="text-xs text-red-600">確定清空所有已匯入資料？</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                    setBackupMessage('已清空所有資料，您現在可以重新上傳 Google Ads 報表');
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  確認清空
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                >
                  取消
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-600 bg-white border border-slate-200 hover:bg-red-50 hover:border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                清空全部資料
              </button>
            )}
          </div>
        </div>

        {backupMessage && (
          <p className="mt-3 text-xs text-slate-600">{backupMessage}</p>
        )}

        {exportedJsonPreview && (
          <div className="mt-3 space-y-1.5">
            <textarea
              readOnly
              rows={4}
              value={exportedJsonPreview}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-500"
            />
          </div>
        )}
      </section>
    </div>
  );
}
