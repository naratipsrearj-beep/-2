import React, { useState } from 'react';
import {
  FileSpreadsheet,
  X,
  Copy,
  Check,
  ExternalLink,
  Download,
  Sparkles,
  ArrowRight,
  AlertCircle,
  HelpCircle,
  FolderPlus,
  CalendarCheck,
  Table,
  Hash
} from 'lucide-react';
import { AppealCase, SheetConfig } from '../types/appeal';
import { formatThaiDate } from '../utils/dateUtils';
import {
  DAILY_EXPORT_HEADERS,
  getDailyExportRows,
  formatDailyCasesTsv,
  formatDailyCasesHtml,
  downloadDailyCasesCsv,
  getProcedureStyleInfo,
} from '../utils/dailyExportUtils';
import { exportDailyFilingCasesToGoogleSheet } from '../services/sheetsService';

interface DailyCasesToSheetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  filingDate: string;
  cases: AppealCase[];
  token?: string | null;
  sheetConfig?: SheetConfig | null;
  onToast?: (message: string) => void;
}

export const DailyCasesToSheetsModal: React.FC<DailyCasesToSheetsModalProps> = ({
  isOpen,
  onClose,
  filingDate,
  cases,
  token,
  sheetConfig,
  onToast,
}) => {
  const [conciseProcedure, setConciseProcedure] = useState(false);
  const [shortProsecutorName, setShortProsecutorName] = useState(true);
  const [includeTitleRow, setIncludeTitleRow] = useState(false);
  const [includeIndexInS1S4, setIncludeIndexInS1S4] = useState(true);
  const [includeIndexColumn, setIncludeIndexColumn] = useState(false);
  const [includeSummaryRow, setIncludeSummaryRow] = useState(false);
  const [copiedMode, setCopiedMode] = useState<'form' | 'table' | 'plain' | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccessUrl, setExportSuccessUrl] = useState<string | null>(null);

  if (!isOpen) return null;

  const rows = getDailyExportRows(cases, conciseProcedure, filingDate, includeIndexInS1S4, shortProsecutorName);
  const totalColsCount = includeIndexColumn ? 8 : 7;
  const completedCount = cases.filter((c) => c.isCompleted).length;
  const confessedCount = cases.filter((c, i) => getProcedureStyleInfo(c, rows[i]?.[5]).category === 'confessed').length;
  const deniedCount = cases.filter((c, i) => getProcedureStyleInfo(c, rows[i]?.[5]).category === 'denied').length;
  const reqCount = cases.filter((c, i) => getProcedureStyleInfo(c, rows[i]?.[5]).category === 'requisition').length;

  // คัดลอกข้อมูลสำหรับกดวางใน Google Sheets / Excel (Ctrl+V) พร้อมสีพื้นหลังช่องการดำเนินการ และเลขลำดับในช่อง ส.1/ส.4
  const handleCopy = async (forExistingForm: boolean) => {
    try {
      const tsvText = formatDailyCasesTsv(filingDate, cases, {
        conciseProcedure,
        shortProsecutorName,
        includeTitleRow: !forExistingForm && includeTitleRow,
        includeHeaderRow: !forExistingForm,
        includeIndexInS1S4,
        includeIndexColumn,
        includeSummaryRow,
      });
      const htmlText = formatDailyCasesHtml(filingDate, cases, {
        conciseProcedure,
        shortProsecutorName,
        includeTitleRow: !forExistingForm && includeTitleRow,
        includeHeaderRow: !forExistingForm,
        includeIndexInS1S4,
        includeIndexColumn,
        includeSummaryRow,
        asTableFrame: !forExistingForm,
      });

      if (navigator.clipboard && (window as any).ClipboardItem) {
        try {
          const htmlBlob = new Blob([htmlText], { type: 'text/html' });
          const textBlob = new Blob([tsvText], { type: 'text/plain' });
          await navigator.clipboard.write([
            new (window as any).ClipboardItem({
              'text/html': htmlBlob,
              'text/plain': textBlob,
            }),
          ]);
        } catch {
          await navigator.clipboard.writeText(tsvText);
        }
      } else {
        await navigator.clipboard.writeText(tsvText);
      }

      setCopiedMode(forExistingForm ? 'form' : 'table');
      setTimeout(() => setCopiedMode(null), 2500);

      const indexNote = includeIndexInS1S4
        ? ` (ใส่ลำดับ 1–${cases.length} ในช่อง ส.1/ส.4)`
        : includeIndexColumn
        ? ` (มีคอลัมน์ลำดับ 1–${cases.length})`
        : '';
      const msg = forExistingForm
        ? `คัดลอกข้อมูล ${cases.length} สำนวน${indexNote} สำหรับวางลงฟอร์ม Excel แล้ว! (7 คอลัมน์พอดีช่อง)`
        : `คัดลอกตาราง ${totalColsCount} คอลัมน์ รวม ${cases.length} สำนวน${indexNote} แล้ว! (กด Ctrl+V วางได้ทันที)`;
      if (onToast) onToast(msg);
    } catch {
      if (onToast) onToast('ไม่สามารถคัดลอกได้ โปรดลองอีกครั้ง');
    }
  };

  // คัดลอกเฉพาะข้อความล้วน (TSV) เผื่อผู้ใช้ต้องการวางแบบข้อความธรรมดา 100%
  const handleCopyPlainTsv = async () => {
    try {
      const tsvText = formatDailyCasesTsv(filingDate, cases, {
        conciseProcedure,
        shortProsecutorName,
        includeTitleRow: false,
        includeHeaderRow: false,
        includeIndexInS1S4,
        includeIndexColumn,
        includeSummaryRow,
      });
      await navigator.clipboard.writeText(tsvText);
      setCopiedMode('plain');
      setTimeout(() => setCopiedMode(null), 2500);
      if (onToast) {
        const indexNote = includeIndexInS1S4 || includeIndexColumn ? ` (มีลำดับ 1–${cases.length})` : '';
        onToast(`คัดลอกข้อความล้วน (TSV) ${cases.length} สำนวน${indexNote} แล้ว! (วางลง Excel ได้ทันที ไม่เป็นตาราง)`);
      }
    } catch {
      if (onToast) onToast('ไม่สามารถคัดลอกได้ โปรดลองอีกครั้ง');
    }
  };

  // 2. ดาวน์โหลดไฟล์ CSV
  const handleDownloadCsv = () => {
    downloadDailyCasesCsv(filingDate, cases, {
      conciseProcedure,
      shortProsecutorName,
      includeTitleRow,
      includeIndexInS1S4,
      includeIndexColumn,
      includeSummaryRow,
    });
    if (onToast) {
      onToast(`ดาวน์โหลดไฟล์ CSV คดีวันที่ ${formatThaiDate(filingDate, { short: true })} (รวม ${cases.length} สำนวน) เรียบร้อยแล้ว`);
    }
  };

  // 3. ส่งออกผ่าน Google Sheets API
  const handleDirectExport = async (toExistingSheet: boolean = false) => {
    if (!token) {
      setExportError('ไม่พบโทเคนการเข้าสู่ระบบ Google หรือเซสชันหมดอายุ แนะนำให้กดปุ่ม "คัดลอกลงฟอร์ม Excel (Ctrl+V)" ได้ทันทีครับ');
      return;
    }

    setIsExporting(true);
    setExportError(null);
    setExportSuccessUrl(null);

    try {
      const targetId = toExistingSheet && sheetConfig?.spreadsheetId ? sheetConfig.spreadsheetId : undefined;
      const result = await exportDailyFilingCasesToGoogleSheet(
        token,
        filingDate,
        cases,
        {
          spreadsheetId: targetId,
          conciseProcedure,
          shortProsecutorName,
          includeIndexInS1S4,
          includeIndexColumn,
          includeSummaryRow,
        }
      );

      setExportSuccessUrl(result.url);
      const successMsg = toExistingSheet
        ? `เพิ่มแท็บ "${result.sheetName}" (${cases.length} สำนวน) ใน Google Sheet เรียบร้อยแล้ว`
        : `สร้างไฟล์ Google Sheets สำเร็จ (${cases.length} สำนวน)`;

      if (onToast) onToast(successMsg);
      // เปิดแท็บใหม่ไปยัง Google Sheet ทันที
      window.open(result.url, '_blank');
    } catch (err: any) {
      console.error('Google Sheets Export Error:', err);
      const errTxt = err.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ Google Sheets API';
      setExportError(`${errTxt} (คุณสามารถใช้ปุ่ม "คัดลอกตารางสำหรับวางใน Google Sheet" ด้านล่างเพื่อนำข้อมูลไปวางได้โดยตรงทันที)`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 via-teal-900 to-slate-900 text-white p-5 sm:p-6 flex items-start justify-between gap-4 flex-shrink-0">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-emerald-300 shadow-inner flex-shrink-0">
              <FileSpreadsheet className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-2.5 py-0.5 rounded-md whitespace-nowrap">
                  ส่งออกข้อมูล {totalColsCount} คอลัมน์
                </span>
                <span className="text-xs font-bold bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-md tabular-nums whitespace-nowrap shadow-xs">
                  จำนวนฟ้องวันนี้: {cases.length} สำนวน
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-bold font-['Prompt'] text-white mt-1">
                นำออกข้อมูลคดีที่ฟ้องประจำวันไปยัง Google Sheets / Excel
              </h3>
              <p className="text-xs text-emerald-100/90 mt-0.5">
                หัวข้อมูลประจำวัน: <strong className="text-white font-semibold">วันที่ฟ้อง: {formatThaiDate(filingDate)}</strong> (เรียงลำดับคอลัมน์จากซ้ายไปขวา พร้อมเลขลำดับรีเช็คจำนวนฟ้อง)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Column Order Sequence Visualizer */}
        <div className="bg-emerald-50/70 border-b border-emerald-200/80 px-5 py-3 flex-shrink-0">
          <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-emerald-950 font-medium mb-2">
            <span className="font-bold flex items-center gap-1.5 whitespace-nowrap">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>ลำดับข้อมูลจากซ้ายไปขวา ({totalColsCount} คอลัมน์):</span>
            </span>
            <div className="flex items-center gap-x-4 gap-y-1.5 flex-wrap">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 bg-white border border-emerald-300 px-2.5 py-1 rounded-lg cursor-pointer select-none shadow-2xs hover:bg-emerald-50 transition whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={includeIndexInS1S4}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIncludeIndexInS1S4(checked);
                    if (checked) setIncludeIndexColumn(false);
                  }}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <Hash className="w-3.5 h-3.5 text-emerald-700" />
                <span>ใส่เลขลำดับไว้ในช่อง ส.1 / ส.4 (1–{cases.length})</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={includeIndexColumn}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIncludeIndexColumn(checked);
                    if (checked) setIncludeIndexInS1S4(false);
                  }}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>แยกคอลัมน์ลำดับ (#) ต่างหาก</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={includeSummaryRow}
                  onChange={(e) => setIncludeSummaryRow(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>ใส่แถวสรุปยอดรวมด้านล่าง</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={includeTitleRow}
                  onChange={(e) => setIncludeTitleRow(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>ใส่แถวหัวเรื่อง &quot;วันที่ฟ้อง...&quot;</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={conciseProcedure}
                  onChange={(e) => setConciseProcedure(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>ย่อข้อความให้กระชับ</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-900 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={shortProsecutorName}
                  onChange={(e) => setShortProsecutorName(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>ใช้ชื่อย่ออัยการ (เช่น อ.คัทรินทร์)</span>
              </label>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            {includeIndexColumn && (
              <>
                <div className="border rounded-lg px-2.5 py-1 font-bold shadow-2xs whitespace-nowrap flex items-center gap-1 bg-amber-100 border-amber-400 text-amber-950">
                  <span className="w-4 h-4 rounded-full bg-amber-600 text-white text-[10px] font-bold flex items-center justify-center">
                    #
                  </span>
                  <span className="tabular-nums">ลำดับ (1–{cases.length})</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
              </>
            )}
            {DAILY_EXPORT_HEADERS.map((header, idx) => (
              <React.Fragment key={header}>
                <div
                  className={`border rounded-lg px-2.5 py-1 text-slate-800 font-semibold shadow-2xs whitespace-nowrap flex items-center gap-1 ${
                    idx === 6
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-white border-emerald-300/80 text-slate-800'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full text-white text-[10px] font-bold flex items-center justify-center ${
                      idx === 6 ? 'bg-amber-600' : 'bg-emerald-600'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span>
                    {idx === 0 && includeIndexInS1S4 ? `ลำดับ + ${header}` : header}
                  </span>
                </div>
                {idx < DAILY_EXPORT_HEADERS.length - 1 && (
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Color Legend according to user request */}
          <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-emerald-200/60 text-[11px] text-slate-700 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-emerald-950 flex items-center gap-1 whitespace-nowrap">
                <span>🎨</span>
                <span>สีในช่องการดำเนินการ:</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-yellow-100 text-yellow-950 border border-yellow-300 font-semibold shadow-2xs tabular-nums whitespace-nowrap">
                <span>⚖️</span>
                <span>รับสารภาพ ({confessedCount})</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-100 text-orange-950 border border-orange-300 font-semibold shadow-2xs tabular-nums whitespace-nowrap">
                <span>🛡️</span>
                <span>ปฏิเสธ ({deniedCount})</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-950 border border-emerald-300 font-semibold shadow-2xs tabular-nums whitespace-nowrap">
                <span>🚚</span>
                <span>เบิกฟ้อง ({reqCount})</span>
              </span>
            </div>
            <span className="text-[11px] font-semibold text-emerald-900 tabular-nums whitespace-nowrap">
              เสร็จสิ้นแล้ว {completedCount} / {cases.length} สำนวน
            </span>
          </div>
        </div>

        {/* Modal Body / Table Preview */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {/* Notification / Success / Error Alert */}
          {exportSuccessUrl && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-emerald-900 animate-in fade-in">
              <div className="flex items-center gap-2.5">
                <Check className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                <div>
                  <span className="font-bold block text-sm">ส่งออกไปยัง Google Sheet สำเร็จแล้ว!</span>
                  <span className="text-slate-600">คุณสามารถเปิดดูและแก้ไขเอกสารบน Google Sheets ได้ทันที</span>
                </div>
              </div>
              <a
                href={exportSuccessUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition"
              >
                <span>เปิดใน Google Sheets</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {exportError && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-amber-900 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">แจ้งเตือนการเชื่อมต่อ:</span>
                <span className="text-amber-800">{exportError}</span>
              </div>
            </div>
          )}

          {/* Table Preview */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
            {/* Top Title Banner */}
            <div className="bg-emerald-900 text-white px-4 py-2.5 flex items-center justify-between gap-2 flex-wrap text-xs">
              <span className="font-bold flex items-center gap-2 font-['Prompt'] text-sm text-emerald-100">
                <CalendarCheck className="w-4 h-4 text-amber-300" />
                <span>วันที่ฟ้อง: {formatThaiDate(filingDate)}</span>
              </span>
              <span className="font-bold bg-amber-400/20 text-amber-200 border border-amber-300/30 px-2.5 py-0.5 rounded-md text-[11px] tabular-nums whitespace-nowrap">
                รวมทั้งหมด {cases.length} สำนวน ({totalColsCount} คอลัมน์{includeIndexInS1S4 ? ` • เลข 1–${cases.length} ในช่อง ส.1/ส.4` : includeIndexColumn ? ` • มีคอลัมน์ลำดับ 1–${cases.length}` : ''})
              </span>
            </div>

            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-emerald-800 text-white font-semibold sticky top-0 z-10">
                  <tr>
                    <th
                      className={`py-2.5 px-3 border-r border-emerald-700 w-16 text-center whitespace-nowrap ${
                        includeIndexColumn ? 'bg-amber-600/90 text-white' : 'text-emerald-300/70'
                      }`}
                      title={includeIndexColumn ? 'จะคัดลอกและส่งออกคอลัมน์ลำดับนี้ด้วย' : 'กำลังปิดการส่งออกคอลัมน์ลำดับ (แสดงเฉพาะในตัวอย่าง)'}
                    >
                      {includeIndexColumn ? '# ลำดับ' : '#'}
                    </th>
                    <th className="py-2.5 px-3 border-r border-emerald-700 whitespace-nowrap">1. ส.1 และ ส.4</th>
                    <th className="py-2.5 px-3 border-r border-emerald-700 whitespace-nowrap">2. เลขคดีดำ</th>
                    <th className="py-2.5 px-3 border-r border-emerald-700 whitespace-nowrap">3. เลขคดีแดง</th>
                    <th className="py-2.5 px-3 border-r border-emerald-700 whitespace-nowrap">4. ชื่ออัยการเจ้าของสำนวน</th>
                    <th className="py-2.5 px-3 border-r border-emerald-700 whitespace-nowrap">5. ชื่อผู้ต้องหา</th>
                    <th className="py-2.5 px-3 border-r border-emerald-700 whitespace-nowrap">6. การดำเนินการ</th>
                    <th className="py-2.5 px-3 whitespace-nowrap bg-emerald-850">7. วันที่เสร็จสิ้นสำนวน</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {rows.length > 0 ? (
                    <>
                      {rows.map((row, rIdx) => {
                        const caseItem = cases[rIdx];
                        const procedure = row[5] || '';
                        const procStyle = getProcedureStyleInfo(caseItem, procedure);
                        const completedStr = row[6] || '';
                        const isDone = completedStr.includes('เสร็จสิ้น');

                        return (
                          <tr key={rIdx} className="hover:bg-slate-50/80 transition">
                            <td
                              className={`py-2 px-3 text-center font-mono tabular-nums text-[11px] border-r border-slate-100 ${
                                includeIndexColumn
                                  ? 'font-bold text-slate-800 bg-amber-50/50'
                                  : 'text-slate-400'
                              }`}
                            >
                              {rIdx + 1}
                            </td>
                            <td className="py-2 px-3 font-medium text-blue-900 whitespace-nowrap">
                              {row[0]}
                            </td>
                            <td className="py-2 px-3 font-bold text-slate-900 whitespace-nowrap">
                              {row[1]}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              {row[2] !== 'ยังไม่มีเลขแดง' && row[2] !== '-' ? (
                                <span className="font-semibold text-rose-700">{row[2]}</span>
                              ) : (
                                <span className="text-slate-400">{row[2]}</span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-800 font-medium whitespace-nowrap">
                              👔 {row[3]}
                            </td>
                            <td className="py-2 px-3 text-slate-800">
                              {row[4]}
                            </td>
                            <td
                              className="py-2 px-3 whitespace-nowrap text-center font-bold text-xs border-r border-slate-200 transition"
                              style={{ backgroundColor: procStyle.hexBg, color: procStyle.hexText }}
                            >
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] border shadow-2xs ${procStyle.badgeClass}`}
                                title={procStyle.name}
                              >
                                <span>{procStyle.icon}</span>
                                <span>{procedure}</span>
                              </span>
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                  isDone
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                    : 'bg-slate-100 text-slate-500 border-slate-200'
                                }`}
                              >
                                <span>{isDone ? '✓' : '•'}</span>
                                <span>{completedStr}</span>
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      {includeSummaryRow && (
                        <tr className="bg-emerald-50 font-bold text-emerald-950 border-t-2 border-emerald-300">
                          <td className="py-2 px-3 text-center text-xs border-r border-emerald-200">
                            รวม
                          </td>
                          <td colSpan={7} className="py-2 px-3 text-xs tabular-nums">
                            จำนวนสำนวนที่ฟ้องประจำวัน: {cases.length} สำนวน
                          </td>
                        </tr>
                      )}
                    </>
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400 text-xs">
                        ไม่พบคดีในวันที่เลือก
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Quick Tip Box */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3.5 text-xs text-emerald-950 flex items-start gap-2.5">
            <HelpCircle className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <strong className="text-emerald-900 block font-bold">💡 มีแบบฟอร์มใน Excel อยู่แล้ว (แนะนำ):</strong>
              <span className="text-emerald-800 leading-relaxed block">
                หากคุณกดปุ่ม{' '}
                <strong className="text-emerald-950 underline font-bold">“คัดลอกลงฟอร์ม Excel (Ctrl+V)”</strong>{' '}
                แล้วคลิกช่องแรกในฟอร์ม จากนั้นกด <kbd className="bg-white border px-1.5 py-0.5 rounded text-[11px] font-mono shadow-2xs font-semibold">Ctrl + V</kbd>{' '}
                {includeIndexInS1S4 ? (
                  <>
                    ระบบจะใส่ <strong>เลขลำดับ (1., 2., ..., {cases.length}.) รวมไว้ในช่อง ส.1 และ ส.4</strong> โดยยังคงจำนวน <strong>7 คอลัมน์</strong> ให้ตรงกับช่องในฟอร์มเดิม 100% เพื่อรีเช็คจำนวนสำนวนกับศาลได้ทันที
                  </>
                ) : includeIndexColumn ? (
                  <>
                    ระบบจะใส่ <strong>เลขลำดับที่ 1–{cases.length} ในคอลัมน์แรก</strong> พร้อมข้อมูล 7 คอลัมน์ (รวม 8 คอลัมน์) เพื่อใช้รีเช็คจำนวนสำนวนกับยอดที่ฟ้องต่อศาล
                  </>
                ) : (
                  <>
                    ข้อมูลทั้ง 7 คอลัมน์จะแยกคอลัมน์ลงในช่องของฟอร์มเดิมได้พอดี 100% โดยไม่ติดโครงสร้างตารางหรือหัวตารางซ้อนทับ
                  </>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons Footer */}
        <div className="bg-slate-50 border-t border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 flex-shrink-0">
          {/* Secondary Shortcuts (CSV, TSV & Open Blank Sheet) */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-start flex-wrap">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition flex items-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
              title="ดาวน์โหลดเป็นไฟล์ CSV (เปิดได้ทั้ง Google Sheets และ Excel ภาษาไทยไม่เพี้ยน)"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>ดาวน์โหลด CSV</span>
            </button>

            <button
              type="button"
              onClick={handleCopyPlainTsv}
              className={`px-3 py-2 text-xs font-semibold rounded-xl transition flex items-center gap-1.5 shadow-2xs cursor-pointer border whitespace-nowrap ${
                copiedMode === 'plain'
                  ? 'bg-amber-100 border-amber-300 text-amber-900 font-bold'
                  : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
              }`}
              title="คัดลอกเป็นข้อความธรรมดาคั่นด้วยแท็บ (TSV) ไม่มีสีและไม่เป็นตาราง นำไปวางลงช่อง Excel ได้ทันที"
            >
              {copiedMode === 'plain' ? <Check className="w-3.5 h-3.5 text-amber-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>{copiedMode === 'plain' ? 'คัดลอก TSV ล้วนแล้ว!' : 'คัดลอกข้อความล้วน (TSV)'}</span>
            </button>

            <a
              href="https://sheets.new"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
              title="เปิดแท็บ Google Sheets เปล่าใหม่เพื่อรอกดวาง (Ctrl+V)"
            >
              <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
              <span>เปิด sheets.new ↗</span>
            </a>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
            {/* Option to Copy Full Table (with header) */}
            <button
              type="button"
              onClick={() => handleCopy(false)}
              className={`px-3 py-2.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-2xs cursor-pointer border whitespace-nowrap ${
                copiedMode === 'table'
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-950 font-bold'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
              }`}
              title={`คัดลอกตาราง ${totalColsCount} คอลัมน์ครบชุด พร้อมแถวหัวตารางและเส้นขอบตาราง สำหรับสร้างตารางใหม่`}
            >
              {copiedMode === 'table' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>คัดลอกพร้อมหัวตารางแล้ว!</span>
                </>
              ) : (
                <>
                  <Table className="w-3.5 h-3.5 text-slate-500" />
                  <span>คัดลอกพร้อมหัวตาราง</span>
                </>
              )}
            </button>

            {/* Primary Action: Copy for Existing Excel Form (no table frame/header, keeps color) */}
            <button
              type="button"
              onClick={() => handleCopy(true)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap tabular-nums ${
                copiedMode === 'form'
                  ? 'bg-emerald-700 text-white ring-2 ring-emerald-400'
                  : 'bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white shadow-md shadow-emerald-700/20'
              }`}
              title="คัดลอกข้อมูลเฉพาะแถว ไม่ติดโครงสร้างตาราง ไม่ติดหัวตาราง สำหรับวางลงในแบบฟอร์ม Excel ที่มีอยู่แล้ว พร้อมสีช่องการดำเนินการ"
            >
              {copiedMode === 'form' ? (
                <>
                  <Check className="w-4 h-4 text-white" />
                  <span>คัดลอก {cases.length} สำนวนแล้ว! (Ctrl+V)</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-emerald-100" />
                  <span>คัดลอกลงฟอร์ม Excel ({cases.length} สำนวน)</span>
                </>
              )}
            </button>

            {/* Direct Export to Google Drive */}
            {sheetConfig && (
              <button
                type="button"
                onClick={() => handleDirectExport(true)}
                disabled={isExporting || cases.length === 0}
                className="px-3.5 py-2.5 bg-teal-800 hover:bg-teal-900 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
                title="เพิ่มเป็นแผ่นงานใหม่ใน Google Sheet ที่เชื่อมต่อไว้แล้ว"
              >
                <FolderPlus className="w-4 h-4" />
                <span>เพิ่มแท็บใน Sheet เดิม</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleDirectExport(false)}
              disabled={isExporting || cases.length === 0}
              className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
              title="สร้างไฟล์ Google Sheets ใหม่บน Google Drive"
            >
              {isExporting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>กำลังส่งออก...</span>
                </>
              ) : (
                <>
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>สร้าง Sheet ใหม่ ↗</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
