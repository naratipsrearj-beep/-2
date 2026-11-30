import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Scale,
  Calendar,
  CheckCircle2,
  AlertCircle,
  FileText,
  Trash2,
  Image as ImageIcon,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Sliders,
  Upload,
  Check,
  Search,
  Maximize2,
  Columns,
  Eye,
  ShieldCheck,
  Sparkles,
  Loader2,
  Printer,
  AlertTriangle
} from 'lucide-react';
import { AppealCase } from '../types/appeal';
import { calculateAppealDeadline, checkFilingAfterJudgmentAnomaly, checkJudgmentDelayedAfterFiling, formatThaiDate, getTodayString } from '../utils/dateUtils';
import { isJudgmentRecorded, isCaseTemporarilyDischarged } from '../utils/appointmentUtils';
import { compressImageFile } from '../utils/imageUtils';
import { findCandidateDuplicates } from '../utils/duplicateCaseUtils';

interface RecordJudgmentModalProps {
  isOpen: boolean;
  caseItem: AppealCase | null;
  onClose: () => void;
  onSaveJudgmentDate: (
    caseId: string,
    judgmentData: {
      judgmentDate: string;
      redCaseNo?: string;
      judgmentOutcome: string;
      appealDeadline: string;
      fullJudgmentText?: string;
      judgmentPhotoUrl?: string | null;
      judgmentPhotoName?: string;
      judgmentVerified?: boolean;
      judgmentVerifiedBy?: string;
      judgmentRecheckNotes?: string;
      judgmentDateGapConfirmed?: boolean;
    },
    syncToCalendar: boolean
  ) => void;
  onClearJudgment?: (caseId: string) => void;
  onOpenFullRecheckModal?: (caseItem: AppealCase) => void;
  onOpenCourtPetition?: (caseItem: AppealCase, deadline?: string, count?: number) => void;
  existingCases?: AppealCase[];
}

const QUICK_OUTCOME_SUGGESTIONS = [
  'ลงโทษตามฟ้อง',
  'จำคุก รอการลงโทษ',
  'ยกฟ้อง',
  'รอการกำหนดโทษ',
  'จำคุก ไม่รอลงอาญา',
  'ปรับอย่างเดียว',
  'ยอมความ / ถอนฟ้อง',
];

const SPOT_CHECK_KEYWORDS = [
  'จำคุก',
  'รอการลงโทษ',
  'รอลงอาญา',
  'ปรับ',
  'ยกฟ้อง',
  'ริบทรัพย์สิน',
  'คดีแดง',
  'คืนของกลาง',
  'ค่าฤชาธรรมเนียม'
];

export const RecordJudgmentModal: React.FC<RecordJudgmentModalProps> = ({
  isOpen,
  caseItem,
  onClose,
  onSaveJudgmentDate,
  onClearJudgment,
  onOpenFullRecheckModal,
  onOpenCourtPetition,
  existingCases = [],
}) => {
  const [judgmentDate, setJudgmentDate] = useState<string>(getTodayString());
  const [redCaseNo, setRedCaseNo] = useState<string>('');
  const [judgmentOutcome, setJudgmentOutcome] = useState<string>('');
  const [fullJudgmentText, setFullJudgmentText] = useState<string>('');
  const [syncToCalendar, setSyncToCalendar] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Screenshot image & verification state
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string>('');
  const [isVerified, setIsVerified] = useState<boolean>(false);
  const [verifiedBy, setVerifiedBy] = useState<string>('');
  const [recheckNotes, setRecheckNotes] = useState<string>('');

  // Dual view and image manipulation
  const [isSplitView, setIsSplitView] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [highContrast, setHighContrast] = useState<boolean>(false);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const judgmentDateInputRef = useRef<HTMLInputElement>(null);
  const redCaseNoInputRef = useRef<HTMLInputElement>(null);
  const [showDateAnomalyConfirm, setShowDateAnomalyConfirm] = useState(false);
  const [showJudgmentGapConfirm, setShowJudgmentGapConfirm] = useState(false);
  const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false);

  const redDuplicateMatch = React.useMemo(() => {
    const matches = findCandidateDuplicates({ redCaseNo }, existingCases, caseItem?.id);
    return matches.find((m) => m.field === 'redCaseNo') || null;
  }, [redCaseNo, existingCases, caseItem?.id]);

  // Auto-calculated 1-month appeal deadline whenever judgmentDate changes
  const deadlineInfo = React.useMemo(() => {
    if (!judgmentDate || !judgmentDate.trim()) {
      return { deadlineDate: '', originalDeadline: '', isAdjustedForWeekend: false };
    }
    return calculateAppealDeadline(judgmentDate);
  }, [judgmentDate]);

  // Check if case's filingDate occurs after entered judgmentDate (พิพากษาก่อนฟ้องไม่ได้)
  const filingAfterJudgmentAnomaly = React.useMemo(
    () => checkFilingAfterJudgmentAnomaly(caseItem?.filingDate, judgmentDate),
    [caseItem?.filingDate, judgmentDate]
  );

  // Check if judgmentDate is more than 5 days after filingDate (ป้องกันลืมเปลี่ยนวันพิพากษา)
  const judgmentDelayedAfterFiling = React.useMemo(
    () => checkJudgmentDelayedAfterFiling(caseItem?.filingDate, judgmentDate, 5),
    [caseItem?.filingDate, judgmentDate]
  );

  useEffect(() => {
    setShowDateAnomalyConfirm(false);
    setShowJudgmentGapConfirm(false);
  }, [judgmentDate, caseItem, isOpen]);

  useEffect(() => {
    setShowDuplicateConfirm(false);
  }, [redCaseNo, caseItem, isOpen]);

  useEffect(() => {
    if (caseItem) {
      setJudgmentDate(caseItem.judgmentDate || getTodayString());
      const initialJudgment = caseItem.fullJudgmentText || caseItem.judgmentOutcome || '';
      setJudgmentOutcome(caseItem.judgmentOutcome || initialJudgment);
      setFullJudgmentText(caseItem.fullJudgmentText || initialJudgment);
      setPhotoUrl(caseItem.judgmentPhotoUrl || null);
      setPhotoName(caseItem.judgmentPhotoName || (caseItem.judgmentPhotoUrl ? 'ภาพแคปคำพิพากษา.jpg' : ''));
      setIsVerified(!!caseItem.judgmentVerified);
      setVerifiedBy(caseItem.judgmentVerifiedBy || caseItem.responsiblePerson || '');
      setRecheckNotes(caseItem.judgmentRecheckNotes || '');

      // เชื่อมโยงหมายเลขคดีแดงจากการกรอกข้อมูลสำนวนในตอนแรก
      const initialRedNo =
        caseItem.redCaseNo &&
        caseItem.redCaseNo.trim() &&
        caseItem.redCaseNo.trim() !== 'ยังไม่มีเลขแดง' &&
        caseItem.redCaseNo.trim() !== '-'
          ? caseItem.redCaseNo.trim()
          : '';
      if (initialRedNo) {
        setRedCaseNo(initialRedNo);
      } else {
        // หากในตอนแรกยังไม่ได้ระบุ ให้ลองตรวจหาจากข้อความคำพิพากษาหรือหมายเหตุเดิม
        const textToSearch = `${caseItem.fullJudgmentText || ''} ${caseItem.judgmentOutcome || ''} ${caseItem.notes || ''}`;
        const match = textToSearch.match(
          /(?:คดีหมายเลขแดงที่|เลขคดีแดงที่|เลขคดีแดง|คดีแดงที่|คดีแดง|แดงที่|แดง)\s*([^\s,;()]+)/i
        );
        if (match && match[1]) {
          const extracted = match[1].replace(/^[.:\s]+/, '').trim();
          if (extracted && extracted !== '-' && extracted !== 'ยังไม่มีเลขแดง' && extracted.length >= 2) {
            setRedCaseNo(extracted);
          } else {
            setRedCaseNo('');
          }
        } else {
          setRedCaseNo('');
        }
      }

      // Automatically show split view if an image already exists
      if (caseItem.judgmentPhotoUrl) {
        setIsSplitView(true);
      } else {
        setIsSplitView(false);
      }
      setZoomLevel(1);
      setRotation(0);
      setHighContrast(false);
      setErrorMsg(null);
      setPasteNotice(null);
    }
  }, [caseItem, isOpen]);

  // Handle global clipboard paste of screenshot images with auto-compression
  useEffect(() => {
    if (!isOpen) return;

    const handlePaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            setIsProcessingImage(true);
            setErrorMsg(null);
            try {
              const compressed = await compressImageFile(file, { maxWidth: 1600, maxHeight: 2200, quality: 0.82 });
              setPhotoUrl(compressed.dataUrl);
              const generatedName = `ภาพแคปคำพิพากษา_${caseItem?.blackCaseNo || 'ศาล'}_${new Date().toISOString().slice(0, 10)}.jpg`;
              setPhotoName(generatedName);
              setIsSplitView(true);
              const sizeKb = Math.round(compressed.compressedSize / 1024);
              setPasteNotice(`📸 วางภาพแคปหน้าจอเรียบร้อย (${sizeKb} KB) คมชัดและพร้อมตรวจทาน`);
              setTimeout(() => setPasteNotice(null), 4000);
            } catch (err: any) {
              console.error('Paste image error:', err);
              setErrorMsg(err.message || 'เกิดข้อผิดพลาดในการโหลดภาพจากคลิปบอร์ด');
            } finally {
              setIsProcessingImage(false);
            }
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen, caseItem]);

  if (!isOpen || !caseItem) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input value so same file can be reselected
    e.target.value = '';

    if (!file.type.startsWith('image/')) {
      setErrorMsg('กรุณาเลือกไฟล์ภาพเท่านั้น (JPG, PNG, WebP) ไม่รองรับไฟล์เอกสารในช่องนี้');
      return;
    }

    setIsProcessingImage(true);
    setErrorMsg(null);
    try {
      const compressed = await compressImageFile(file, { maxWidth: 1600, maxHeight: 2200, quality: 0.82 });
      setPhotoName(file.name || 'ภาพแคปคำพิพากษา.jpg');
      setPhotoUrl(compressed.dataUrl);
      setIsSplitView(true);
      const sizeKb = Math.round(compressed.compressedSize / 1024);
      setPasteNotice(`📸 โหลดภาพคำพิพากษาเรียบร้อย (${sizeKb} KB) พร้อมตรวจทาน`);
      setTimeout(() => setPasteNotice(null), 3500);
    } catch (err: any) {
      console.error('File upload error:', err);
      setErrorMsg(err.message || 'ไม่สามารถประมวลผลไฟล์ภาพได้');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setErrorMsg('กรุณาลากเฉพาะไฟล์รูปภาพ (JPG, PNG, WebP)');
        return;
      }
      setIsProcessingImage(true);
      setErrorMsg(null);
      try {
        const compressed = await compressImageFile(file, { maxWidth: 1600, maxHeight: 2200, quality: 0.82 });
        setPhotoName(file.name || 'ภาพแคปคำพิพากษา.jpg');
        setPhotoUrl(compressed.dataUrl);
        setIsSplitView(true);
        const sizeKb = Math.round(compressed.compressedSize / 1024);
        setPasteNotice(`📸 วางภาพแคปหน้าจอเรียบร้อย (${sizeKb} KB)`);
        setTimeout(() => setPasteNotice(null), 3500);
      } catch (err: any) {
        console.error('Drop error:', err);
        setErrorMsg(err.message || 'ไม่สามารถวางไฟล์ภาพได้');
      } finally {
        setIsProcessingImage(false);
      }
    }
  };

  const handleRemovePhoto = () => {
    setPhotoUrl(null);
    setPhotoName('');
    setIsSplitView(false);
    setIsVerified(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!judgmentDate) {
      setErrorMsg('กรุณาระบุวันที่ศาลอ่านคำพิพากษา');
      return;
    }
    const finalJudgment = fullJudgmentText.trim() || judgmentOutcome.trim();
    const effectiveDeadline = deadlineInfo.deadlineDate || (judgmentDate ? calculateAppealDeadline(judgmentDate).deadlineDate : '');

    if (!effectiveDeadline) {
      setErrorMsg('ไม่สามารถคำนวณวันครบกำหนดอุทธรณ์ได้ กรุณาตรวจสอบวันที่');
      return;
    }

    if (filingAfterJudgmentAnomaly.isAnomalous && !showDateAnomalyConfirm) {
      setShowDateAnomalyConfirm(true);
      return;
    }

    const alreadyConfirmedSameDate = Boolean(
      caseItem.judgmentDateGapConfirmed && judgmentDate === caseItem.judgmentDate
    );
    if (
      !filingAfterJudgmentAnomaly.isAnomalous &&
      judgmentDelayedAfterFiling.isDelayed &&
      !alreadyConfirmedSameDate &&
      !showJudgmentGapConfirm
    ) {
      setShowJudgmentGapConfirm(true);
      return;
    }

    if (redDuplicateMatch && !showDuplicateConfirm) {
      setShowDuplicateConfirm(true);
      return;
    }

    onSaveJudgmentDate(
      caseItem.id,
      {
        judgmentDate,
        redCaseNo: redCaseNo.trim() || undefined,
        judgmentOutcome: finalJudgment,
        appealDeadline: effectiveDeadline,
        fullJudgmentText: finalJudgment,
        judgmentPhotoUrl: photoUrl || null,
        judgmentPhotoName: photoName || undefined,
        judgmentVerified: isVerified,
        judgmentVerifiedBy: verifiedBy.trim() || undefined,
        judgmentRecheckNotes: recheckNotes.trim() || undefined,
        judgmentDateGapConfirmed: judgmentDelayedAfterFiling.isDelayed
          ? (showJudgmentGapConfirm || alreadyConfirmedSameDate)
          : false,
      },
      syncToCalendar
    );
    onClose();
  };

  const isEditingExisting = isJudgmentRecorded(caseItem);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div
        className={`bg-white rounded-2xl w-full shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[94vh] flex flex-col transition-all ${
          isSplitView && photoUrl ? 'max-w-6xl' : 'max-w-xl'
        }`}
      >
        {/* Header */}
        <div className="bg-slate-900 px-5 py-3.5 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 flex items-center justify-center text-white flex-shrink-0 shadow-sm">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base font-['Prompt'] text-white">
                  {isEditingExisting ? 'กรอก/แก้ไขคำพิพากษา & คุมอุทธรณ์ 1 เดือน' : 'กรอกคำพิพากษา & เริ่มคุมอุทธรณ์ 1 เดือน'}
                </h3>
                {photoUrl && (
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                      isVerified
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                    }`}
                  >
                    {isVerified ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>ตรวจทานตรงกันแล้ว</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-3 h-3" />
                        <span>รอตรวจทานเทียบภาพ</span>
                      </>
                    )}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300">
                สำนวนคดีดำ {caseItem.blackCaseNo}
                {(redCaseNo.trim() || caseItem.redCaseNo) ? (
                  <span className="text-rose-400 font-semibold ml-1.5">
                    • แดง {redCaseNo.trim() || caseItem.redCaseNo}
                  </span>
                ) : (
                  <span className="text-slate-400 ml-1.5">• (ยังไม่มีเลขแดง)</span>
                )}
                {' '}• {caseItem.court}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {photoUrl && (
              <button
                type="button"
                onClick={() => setIsSplitView(!isSplitView)}
                className="px-2.5 py-1 text-xs rounded-lg font-medium transition cursor-pointer bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 border border-slate-700"
                title={isSplitView ? 'สลับเป็นมุมมองปกติ' : 'เปิดมุมมองตรวจทานเทียบ 2 ฝั่ง'}
              >
                <Columns className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">
                  {isSplitView ? 'มุมมองปกติ' : 'ตรวจทานเทียบ 2 ฝั่ง'}
                </span>
              </button>
            )}

            {onOpenFullRecheckModal && photoUrl && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullRecheckModal(caseItem);
                }}
                className="px-2.5 py-1 text-xs rounded-lg font-medium transition cursor-pointer bg-amber-600 hover:bg-amber-500 text-white flex items-center gap-1 shadow-xs"
                title="ขยายเปิดหน้าต่างตรวจทานเต็มหน้าจอ"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">เต็มจอ</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-lg transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Temporary Discharge notice banner */}
        {caseItem && isCaseTemporarilyDischarged(caseItem) && (
          <div className="bg-slate-100 border-b border-slate-300 px-5 py-2.5 flex items-center justify-between text-xs text-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-base shrink-0">⏸️</span>
              <div>
                <span className="font-bold text-slate-900">สำนวนนี้จำหน่ายคดีชั่วคราวเนื่องจากจำเลยหลบหนี</span>
                <span className="text-slate-600 ml-1">
                  — พักการคุมอุทธรณ์ชั่วคราว สามารถบันทึกหรือแก้ไขคำพิพากษาและข้อมูลคดีแดงได้ตามปกติ
                </span>
                {caseItem.arrestWarrantNo && (
                  <span className="ml-2 font-medium text-slate-700 bg-slate-200 px-1.5 py-0.5 rounded">
                    หมายจับเลขที่: {caseItem.arrestWarrantNo}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Optional Paste notification banner */}
        {pasteNotice && (
          <div className="bg-emerald-600 text-white px-4 py-2 text-xs flex items-center justify-between animate-in fade-in">
            <span className="flex items-center gap-1.5 font-medium">
              <Check className="w-4 h-4" />
              <span>{pasteNotice}</span>
            </span>
            <button
              onClick={() => setPasteNotice(null)}
              className="text-emerald-100 hover:text-white text-[11px] underline cursor-pointer"
            >
              ปิด
            </button>
          </div>
        )}

        {/* Hidden file input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          accept="image/png,image/jpeg,image/webp,image/jpg"
          className="hidden"
        />

        {/* Main Content Area */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* LEFT PANEL: Screenshot Viewer (Shown when in split view with image) */}
          {isSplitView && photoUrl && (
            <div className="w-full md:w-1/2 bg-slate-950 flex flex-col border-b md:border-b-0 md:border-r border-slate-800 max-h-[45vh] md:max-h-none flex-shrink-0">
              {/* Viewer Toolbar */}
              <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs text-white">
                <div className="flex items-center gap-1.5 text-slate-300 truncate max-w-[220px]">
                  <ImageIcon className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="truncate font-medium text-[11px]" title={photoName}>
                    {photoName}
                  </span>
                  <span className="text-[10px] bg-slate-800 px-1 py-0.2 rounded text-slate-400 shrink-0">
                    {Math.round(zoomLevel * 100)}%
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.min(z + 0.25, 3.5))}
                    className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                    title="ซูมเข้า"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.max(z - 0.25, 0.5))}
                    className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                    title="ซูมออก"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoomLevel(1);
                      setRotation(0);
                    }}
                    className="px-1.5 py-0.5 text-[10px] rounded hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                    title="รีเซ็ตขนาดปกติ 100%"
                  >
                    100%
                  </button>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                    title="หมุนภาพ 90 องศา"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setHighContrast(!highContrast)}
                    className={`px-1.5 py-0.5 rounded text-[10px] transition cursor-pointer flex items-center gap-0.5 ${
                      highContrast ? 'bg-amber-500 text-slate-950 font-bold' : 'hover:bg-slate-800 text-slate-300'
                    }`}
                    title="เร่งความคมชัด (ช่วยอ่านหมึกจาง)"
                  >
                    <Sliders className="w-3 h-3" />
                    <span>คมชัด</span>
                  </button>

                  <div className="w-px h-3.5 bg-slate-700 mx-0.5" />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[10px] text-amber-400 hover:text-amber-300 hover:underline px-1 py-0.5 cursor-pointer"
                  >
                    เปลี่ยนภาพ
                  </button>
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="text-[10px] text-rose-400 hover:text-rose-300 hover:underline px-1 py-0.5 cursor-pointer"
                  >
                    ลบ
                  </button>
                </div>
              </div>

              {/* Viewport */}
              <div className="flex-1 overflow-auto p-3 flex items-center justify-center relative select-none bg-slate-950/70">
                <div
                  className="transition-transform duration-100 ease-out origin-center"
                  style={{
                    transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
                    filter: highContrast ? 'contrast(175%) brightness(95%)' : 'none',
                  }}
                >
                  <img
                    src={photoUrl}
                    alt="ภาพแคปคำพิพากษาศาล"
                    className="max-w-full max-h-[70vh] rounded shadow-2xl object-contain border border-slate-800"
                    draggable={false}
                  />
                </div>
              </div>

              {/* Bottom hint */}
              <div className="px-3 py-1.5 bg-slate-900 border-t border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
                <span>💡 ซูมดูคำพิพากษาเทียบกับข้อความฝั่งขวา</span>
                <span className="text-amber-400 font-medium">กด Ctrl+V เพื่อวางภาพใหม่แทนได้</span>
              </div>
            </div>
          )}

          {/* RIGHT PANEL (or Full Panel): Form inputs & Verdict text */}
          <form
            onSubmit={handleSubmit}
            className={`p-5 space-y-4 overflow-y-auto flex-1 ${
              isSplitView && photoUrl ? 'md:w-1/2' : 'w-full'
            }`}
          >
            {/* Summary Box */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 space-y-1.5">
              <div className="flex justify-between font-medium items-center flex-wrap gap-2">
                <span className="text-slate-600">โจทก์: {caseItem.plaintiff}</span>
                <span className="text-slate-600">จำเลย: {caseItem.defendant}</span>
                {caseItem.filingDate && (
                  <span className="text-xs font-semibold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200 tabular-nums">
                    ฟ้องวันที่ {formatThaiDate(caseItem.filingDate)}
                  </span>
                )}
                {(redCaseNo.trim() || caseItem.redCaseNo) ? (
                  <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                    🔴 คดีแดง {redCaseNo.trim() || caseItem.redCaseNo}
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                    ยังไม่มีเลขแดง (กรอกในช่องด้านล่าง)
                  </span>
                )}
              </div>
              {(caseItem.responsiblePerson || caseItem.prosecutorName) && (
                <div className="text-indigo-950 font-medium flex items-center gap-1.5 flex-wrap">
                  <span className="text-indigo-700 font-semibold">👔 อัยการเจ้าของสำนวน:</span>
                  <span className="font-semibold">{caseItem.responsiblePerson || 'รอกำหนด'}</span>
                  {caseItem.prosecutorName && (
                    <span className="text-slate-500 text-[11px]">(⚖️ เวรชี้: {caseItem.prosecutorName})</span>
                  )}
                </div>
              )}
              <div className="text-[11px] text-indigo-700 bg-indigo-50/80 p-1.5 rounded border border-indigo-100 mt-1">
                🛡️ เมื่อบันทึกคำพิพากษาแล้ว ระบบจะเริ่มนับระยะเวลาคุมอุทธรณ์ 1 เดือน (คำนวณวันทำการอัตโนมัติ)
              </div>
            </div>

            {errorMsg && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* DEDICATED IMAGE PASTE / SCREENSHOT DROPZONE (When no image or not split view) */}
            {(!isSplitView || !photoUrl) && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-amber-600" />
                    <span>ช่องสำหรับวางรูปภาพ ที่แคปหน้าจอคำพิพากษา</span>
                  </label>
                  <span className="text-[10px] text-slate-500">สำหรับตรวจทานข้อความ</span>
                </div>

                {isProcessingImage ? (
                  <div className="border-2 border-dashed border-amber-400 bg-amber-50/80 rounded-xl p-5 text-center flex flex-col items-center justify-center space-y-2 animate-pulse">
                    <Loader2 className="w-7 h-7 text-amber-600 animate-spin" />
                    <div className="text-xs font-bold text-amber-950">กำลังปรับขนาดและบีบอัดภาพแคปหน้าจอ...</div>
                    <div className="text-[11px] text-amber-800">ระบบรักษาความคมชัดของตัวอักษรเพื่อให้อ่านง่ายและไม่ทำให้เบราว์เซอร์ค้าง</div>
                  </div>
                ) : photoUrl ? (
                  <div className="bg-amber-50/70 border border-amber-300 rounded-xl p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={photoUrl}
                        alt="ภาพตัวอย่าง"
                        className="w-12 h-12 object-cover rounded-lg border border-amber-200 shadow-2xs"
                      />
                      <div>
                        <div className="text-xs font-bold text-amber-950 truncate max-w-[200px]">
                          {photoName || 'ภาพแคปคำพิพากษา'}
                        </div>
                        <div className="text-[10px] text-emerald-700 font-medium flex items-center gap-1 mt-0.5">
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span>แนบภาพแคปหน้าจอแล้ว</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsSplitView(true)}
                        className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow-2xs transition cursor-pointer flex items-center gap-1"
                      >
                        <Columns className="w-3.5 h-3.5" />
                        <span>เปิดตรวจทานเทียบ 2 ฝั่ง</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                        title="ลบภาพ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition flex flex-col items-center justify-center group ${
                      isDragging
                        ? 'border-amber-500 bg-amber-50/80 scale-[0.99]'
                        : 'border-amber-300 hover:border-amber-500 bg-amber-50/30 hover:bg-amber-50/70'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 group-hover:bg-amber-500 group-hover:text-white flex items-center justify-center mb-2 transition shadow-2xs">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div className="text-xs font-bold text-slate-800 font-['Prompt']">
                      วางภาพแคปหน้าจอคำพิพากษาที่นี่ (กด Ctrl + V)
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                      คัดลอกรูปภาพหรือแคปหน้าจอคำพิพากษา แล้วกด <strong className="text-amber-700 font-bold">Ctrl + V</strong> เพื่อตรวจทานทันที <br />
                      หรือคลิกเพื่อเลือกไฟล์รูปภาพจากเครื่อง
                    </div>
                    <div className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-100/70 group-hover:bg-amber-200/80 px-2.5 py-1 rounded-lg">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>เลือกไฟล์ภาพ หรือลากไฟล์มาวาง</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Judgment Date & Appeal Deadline */}
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-amber-950 flex items-center gap-1">
                      <span>วันที่ศาลอ่านคำพิพากษา *</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setJudgmentDate(getTodayString())}
                      className="text-[10px] text-amber-800 hover:text-amber-950 underline font-semibold cursor-pointer"
                    >
                      ใช้วันนี้
                    </button>
                  </div>
                  <input
                    ref={judgmentDateInputRef}
                    type="date"
                    required
                    value={judgmentDate}
                    onChange={(e) => setJudgmentDate(e.target.value)}
                    className={`w-full text-xs border rounded-xl px-3 py-2 focus:outline-hidden focus:ring-2 font-medium ${
                      filingAfterJudgmentAnomaly.isAnomalous
                        ? 'border-2 border-cyan-600 bg-cyan-50 text-cyan-950 ring-2 ring-cyan-300 focus:ring-cyan-600'
                        : judgmentDelayedAfterFiling.isDelayed
                          ? 'border-2 border-yellow-500 bg-yellow-50 text-yellow-950 ring-2 ring-yellow-300/70 focus:ring-yellow-500'
                          : 'border-amber-300 bg-white focus:ring-amber-500'
                    }`}
                  />
                  {judgmentDate && (
                    <span className="text-[10px] text-amber-900 font-semibold block mt-1">
                      {formatThaiDate(judgmentDate, { short: false })}
                    </span>
                  )}
                  {filingAfterJudgmentAnomaly.isAnomalous && (
                    <div className="flex items-start gap-2 text-xs text-cyan-950 bg-cyan-50 border-2 border-cyan-600 rounded-xl p-2.5 mt-1.5 shadow-2xs animate-in fade-in">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-cyan-700 mt-0.5" />
                      <div>
                        <span className="font-bold text-cyan-900 block">
                          แจ้งเตือนข้อมูลผิดปกติ: วันที่ฟ้อง ({formatThaiDate(caseItem.filingDate, { short: true })}) เกิดหลังวันพิพากษา ({filingAfterJudgmentAnomaly.daysDifference} วัน)
                        </span>
                        <span className="text-[11px] text-cyan-900">
                          เพราะจะพิพากษาก่อนฟ้องไม่ได้ กรุณาแก้ไขวันพิพากษา หรือแก้ไขวันที่ฟ้องในหน้าแก้ไขสำนวน
                        </span>
                      </div>
                    </div>
                  )}
                  {!filingAfterJudgmentAnomaly.isAnomalous && judgmentDelayedAfterFiling.isDelayed && (
                    <div className="text-xs text-yellow-950 bg-yellow-50 border-2 border-yellow-500 rounded-xl p-2.5 mt-1.5 shadow-2xs space-y-1.5 animate-in fade-in">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
                        <div>
                          <span className="font-bold text-yellow-950 block tabular-nums">
                            ตรวจสอบวันพิพากษา: ห่างจากวันฟ้อง {judgmentDelayedAfterFiling.daysDifference} วัน (เกิน 5 วัน)
                          </span>
                          <span className="text-[11px] text-yellow-900 leading-snug block mt-0.5">
                            วันที่ฟ้อง {formatThaiDate(caseItem.filingDate, { short: true })} — กรุณาตรวจสอบว่าไม่ได้ลืมเปลี่ยนวันพิพากษา เพราะอาจทำให้วันครบกำหนดอุทธรณ์ 1 เดือนคลาดเคลื่อน
                          </span>
                        </div>
                      </div>
                      {caseItem.filingDate && (
                        <button
                          type="button"
                          onClick={() => setJudgmentDate(caseItem.filingDate)}
                          className="text-[11px] font-bold text-amber-950 bg-yellow-200 hover:bg-yellow-300 border border-yellow-500 px-2.5 py-1 rounded-lg transition cursor-pointer whitespace-nowrap"
                        >
                          ใช้วันเดียวกับวันที่ฟ้อง ({formatThaiDate(caseItem.filingDate, { short: true })})
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-rose-950">
                      วันครบกำหนดอุทธรณ์ 1 เดือน (อัตโนมัติ)
                    </label>
                    {onOpenCourtPetition && caseItem && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetDeadline = deadlineInfo.deadlineDate || (judgmentDate ? calculateAppealDeadline(judgmentDate).deadlineDate : '');
                          onOpenCourtPetition(caseItem, targetDeadline, 1);
                        }}
                        className="text-[11px] font-bold text-slate-950 bg-amber-200 hover:bg-amber-300 border border-amber-400 px-2.5 py-0.5 rounded-lg flex items-center gap-1 transition cursor-pointer shadow-2xs active:scale-95"
                        title="พิมพ์คำร้องขอขยายอุทธรณ์ (แบบพิมพ์ศาล ๗ ใส่ข้อมูลใน ( ) พร้อมไฮไลท์สีเหลือง)"
                      >
                        <Printer className="w-3 h-3 text-slate-950" />
                        <span>พิมพ์ขยายอุทธรณ์</span>
                      </button>
                    )}
                  </div>
                  <div className="text-xs font-bold text-rose-700 bg-white border border-rose-300 rounded-xl px-3 py-2 min-h-[38px] flex items-center justify-between">
                    <span>
                      {deadlineInfo.deadlineDate
                        ? formatThaiDate(deadlineInfo.deadlineDate, { short: false })
                        : (judgmentDate && judgmentDate.trim())
                          ? formatThaiDate(calculateAppealDeadline(judgmentDate.trim()).deadlineDate, { short: false })
                          : 'กรุณาระบุวันพิพากษา'}
                    </span>
                    {(deadlineInfo.deadlineDate || judgmentDate) && (
                      <span className="text-[10px] font-normal text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                        1 เดือน
                      </span>
                    )}
                  </div>
                  {(deadlineInfo.isAdjustedForWeekend || (judgmentDate && calculateAppealDeadline(judgmentDate).isAdjustedForWeekend)) && (
                    <span className="text-[10px] text-amber-700 font-medium block mt-1">
                      ⚡ เลื่อนเป็นวันทำการถัดไป (ป.พ.พ. 193/8)
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Red Case No. */}
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1 flex items-center justify-between">
                <span>หมายเลขคดีแดง</span>
                <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 font-medium">
                  {caseItem.redCaseNo ? '🔗 ดึงจากข้อมูลสำนวนที่กรอกไว้ตอนแรก' : 'กรอกเลขแดงเมื่อศาลมีคำพิพากษา'}
                </span>
              </label>
              <div className="relative">
                <input
                  ref={redCaseNoInputRef}
                  type="text"
                  placeholder="เช่น อ.891/2569 หรือ แดง 124/2569"
                  value={redCaseNo}
                  onChange={(e) => setRedCaseNo(e.target.value)}
                  className={`w-full text-xs px-3 py-2 pr-24 border rounded-xl focus:outline-hidden focus:ring-2 font-bold ${
                    redDuplicateMatch
                      ? 'border-2 border-indigo-500 bg-indigo-50/40 text-indigo-950 focus:ring-indigo-500'
                      : 'border-slate-300 focus:ring-amber-500 text-rose-800'
                  }`}
                />
                {redCaseNo && (
                  <button
                    type="button"
                    onClick={() => setRedCaseNo('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-rose-700 hover:text-white bg-rose-100 hover:bg-rose-600 border border-rose-300 px-2 py-0.5 rounded-lg transition cursor-pointer flex items-center gap-1 shadow-2xs active:scale-95"
                    title="คลิกลบหมายเลขคดีแดงออก"
                  >
                    <X className="w-3 h-3" />
                    <span>ลบเลขแดง</span>
                  </button>
                )}
              </div>
              {redDuplicateMatch && (
                <div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-indigo-900 bg-indigo-50 border border-indigo-300 rounded-lg px-2.5 py-1.5 leading-snug">
                  <AlertTriangle className="w-3.5 h-3.5 text-indigo-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>พบหมายเลขคดีแดงซ้ำ ({redDuplicateMatch.matchedCases.length} สำนวน):</strong>{' '}
                    {redDuplicateMatch.matchedCases
                      .slice(0, 2)
                      .map((m) => `ดำ ${m.blackCaseNo} / แดง ${m.redCaseNo} (จำเลย: ${m.defendant || '-'})`)
                      .join(', ')}
                    {redDuplicateMatch.matchedCases.length > 2
                      ? ` และอีก ${redDuplicateMatch.matchedCases.length - 2} สำนวน`
                      : ''}
                  </span>
                </div>
              )}
            </div>

            {/* ช่องกรอกคำพิพากษาเป็นช่องเดียว (ตามที่ผู้ใช้ร้องขอ) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5 font-['Prompt']">
                  <FileText className="w-3.5 h-3.5 text-amber-600" />
                  <span>คำพิพากษา / ผลการตัดสินของศาล</span>
                  <span className="text-[10px] font-normal text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded border border-amber-200">
                    กรอกทีหลังได้
                  </span>
                </label>
                <span className="text-[10px] text-slate-400">เว้นว่างไว้ได้ เพื่อเริ่มคุมระยะเวลาอุทธรณ์ 1 เดือนทันที</span>
              </div>

              {/* Quick Chips */}
              <div className="flex flex-wrap gap-1 mb-2">
                {QUICK_OUTCOME_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setJudgmentOutcome(suggestion);
                      setFullJudgmentText(suggestion);
                    }}
                    className={`text-[10px] px-2.5 py-0.5 rounded-full border transition cursor-pointer ${
                      (judgmentOutcome === suggestion || fullJudgmentText === suggestion)
                        ? 'bg-amber-600 text-white border-amber-600 font-semibold shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300'
                    }`}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>

              {/* Single Judgment Input */}
              <textarea
                rows={isSplitView ? 6 : 4}
                placeholder="ระบุหรือวางข้อความคำพิพากษา เช่น ลงโทษตามฟ้อง จำคุก 2 ปี ปรับ 50,000 บาท หรือเว้นว่างไว้ก่อนเพื่อมากรอกทีหลัง โดยระบบจะเริ่มคุมระยะเวลาอุทธรณ์ 1 เดือนให้ทันที..."
                value={fullJudgmentText || judgmentOutcome}
                onChange={(e) => {
                  const val = e.target.value;
                  setJudgmentOutcome(val);
                  setFullJudgmentText(val);
                  if (!redCaseNo.trim()) {
                    const match = val.match(
                      /(?:คดีหมายเลขแดงที่|เลขคดีแดงที่|เลขคดีแดง|คดีแดงที่|คดีแดง|แดงที่|แดง)\s*([^\s,;()]+)/i
                    );
                    if (match && match[1]) {
                      const extracted = match[1].replace(/^[.:\s]+/, '').trim();
                      if (extracted && extracted !== '-' && extracted !== 'ยังไม่มีเลขแดง' && extracted.length >= 2) {
                        setRedCaseNo(extracted);
                      }
                    }
                  }
                }}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-sans leading-relaxed bg-white"
              />

              {/* Spot-Check Keyword Indicators */}
              <div className="mt-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                <div className="flex items-center justify-between text-[11px] text-slate-600 font-medium mb-1.5">
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>ตัวช่วยตรวจทานคำสำคัญในคำพิพากษา (Spot-Check):</span>
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {(fullJudgmentText || judgmentOutcome).length} ตัวอักษร
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {SPOT_CHECK_KEYWORDS.map((kw) => {
                    const combined = `${judgmentOutcome} ${fullJudgmentText}`;
                    const isFound = combined.includes(kw);
                    return (
                      <span
                        key={kw}
                        className={`text-[10px] px-2 py-0.5 rounded-full border transition flex items-center gap-1 ${
                          isFound
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold'
                            : 'bg-white text-slate-400 border-slate-200'
                        }`}
                        title={isFound ? `พบคำว่า "${kw}" ในข้อความ` : `ไม่พบคำว่า "${kw}"`}
                      >
                        {isFound ? <Check className="w-2.5 h-2.5 text-emerald-600" /> : null}
                        <span>{kw}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Verification Checkbox (เมื่อตรวจทานเทียบภาพแล้ว) */}
            <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-2">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isVerified}
                  onChange={(e) => setIsVerified(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 mt-0.5 cursor-pointer"
                />
                <div>
                  <span className="text-xs font-bold text-emerald-950 block">
                    ยืนยันการตรวจทาน: คัดลอกข้อความคำพิพากษามาวางตรงกับภาพแคปหน้าจอแล้ว
                  </span>
                  <span className="text-[11px] text-emerald-800 block">
                    ตรวจสอบแล้วว่ารายละเอียดโทษ, ข้อหา, และสาระสำคัญถูกต้องตรงกับคำพิพากษาจริง
                  </span>
                </div>
              </label>

              {isVerified && (
                <div className="pt-2 border-t border-emerald-200/80 flex items-center gap-2">
                  <span className="text-[11px] text-slate-600 shrink-0 font-medium">ชื่อผู้ตรวจทาน:</span>
                  <input
                    type="text"
                    placeholder="เช่น นิติกร / เจ้าหน้าที่ประจำวัน"
                    value={verifiedBy}
                    onChange={(e) => setVerifiedBy(e.target.value)}
                    className="flex-1 text-xs border border-emerald-300 rounded-lg px-2.5 py-1 bg-white focus:outline-hidden focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              )}
            </div>

            {/* Google Calendar option */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-amber-600" />
                <div>
                  <span className="text-xs font-semibold text-slate-800 block">
                    เพิ่มการแจ้งเตือนลงใน Google Calendar
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    เตือนก่อนวันครบกำหนดอุทธรณ์ 1 เดือน (7 วัน, 3 วัน และ 1 วัน)
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={syncToCalendar}
                onChange={(e) => setSyncToCalendar(e.target.checked)}
                className="w-4 h-4 text-amber-600 rounded border-slate-300 focus:ring-amber-500 cursor-pointer"
              />
            </div>

            {/* Anomaly Confirmation Guard when filingDate > judgmentDate */}
            {showDateAnomalyConfirm && filingAfterJudgmentAnomaly.isAnomalous && (
              <div className="bg-cyan-50 border-2 border-cyan-600 rounded-xl p-4 space-y-3 animate-in fade-in">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-cyan-700 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs text-cyan-950">
                    <div className="font-bold text-sm text-cyan-900 font-['Prompt']">
                      ไม่สามารถบันทึกทันทีได้: ตรวจพบข้อมูลวันที่ผิดปกติ (พิพากษาก่อนฟ้อง)
                    </div>
                    <p className="leading-relaxed">
                      วันที่ยื่นฟ้อง (<strong>{formatThaiDate(caseItem.filingDate)}</strong>) เกิดขึ้นหลังวันที่อ่านคำพิพากษา (<strong>{formatThaiDate(judgmentDate)}</strong>) ห่างกัน <strong className="tabular-nums">{filingAfterJudgmentAnomaly.daysDifference}</strong> วัน เพราะจะพิพากษาก่อนฟ้องไม่ได้
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDateAnomalyConfirm(false);
                      judgmentDateInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      judgmentDateInputRef.current?.focus();
                    }}
                    className="px-4 py-2 text-xs font-bold text-white bg-cyan-700 hover:bg-cyan-800 rounded-lg transition cursor-pointer"
                  >
                    กลับไปแก้ไขวันที่พิพากษา
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-2 text-xs font-semibold text-cyan-900 bg-white hover:bg-cyan-100 border border-cyan-400 rounded-lg transition cursor-pointer"
                  >
                    ยืนยันบันทึกทั้งที่วันที่ผิดปกติ
                  </button>
                </div>
              </div>
            )}

            {/* Delayed Judgment (>5 days after filing) Confirmation Guard */}
            {showJudgmentGapConfirm && !filingAfterJudgmentAnomaly.isAnomalous && judgmentDelayedAfterFiling.isDelayed && (
              <div className="bg-yellow-50 border-2 border-yellow-500 rounded-xl p-4 space-y-3 animate-in fade-in">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs text-yellow-950">
                    <div className="font-bold text-sm text-yellow-950 font-['Prompt']">
                      แจ้งเตือนตรวจสอบวันพิพากษา: ห่างจากวันที่ฟ้อง {judgmentDelayedAfterFiling.daysDifference} วัน (เกิน 5 วัน)
                    </div>
                    <p className="leading-relaxed">
                      วันที่ฟ้องคือ <strong>{formatThaiDate(caseItem.filingDate)}</strong> แต่วันพิพากษาที่ระบุคือ <strong>{formatThaiDate(judgmentDate)}</strong> กรุณาตรวจสอบว่าไม่ได้ลืมเลือกวันพิพากษา เพราะจะทำให้วันครบกำหนดอุทธรณ์ 1 เดือนคลาดเคลื่อน
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {caseItem.filingDate && (
                    <button
                      type="button"
                      onClick={() => {
                        setJudgmentDate(caseItem.filingDate);
                        setShowJudgmentGapConfirm(false);
                      }}
                      className="px-3 py-2 text-xs font-bold text-amber-950 bg-yellow-200 hover:bg-yellow-300 border border-yellow-500 rounded-lg transition cursor-pointer whitespace-nowrap"
                    >
                      ใช้วันเดียวกับวันที่ฟ้อง ({formatThaiDate(caseItem.filingDate, { short: true })})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowJudgmentGapConfirm(false);
                      judgmentDateInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      judgmentDateInputRef.current?.focus();
                    }}
                    className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition cursor-pointer whitespace-nowrap"
                  >
                    กลับไปแก้วันพิพากษา
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-2 text-xs font-semibold text-yellow-950 bg-white hover:bg-yellow-100 border border-yellow-500 rounded-lg transition cursor-pointer whitespace-nowrap"
                  >
                    ยืนยันวันพิพากษาถูกต้อง (บันทึก)
                  </button>
                </div>
              </div>
            )}

            {/* Duplicate Red Case No Confirmation Guard */}
            {showDuplicateConfirm && redDuplicateMatch && (
              <div className="bg-indigo-50 border-2 border-indigo-500 rounded-xl p-4 space-y-3 animate-in fade-in">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs text-indigo-950">
                    <div className="font-bold text-sm text-indigo-900 font-['Prompt']">
                      แจ้งเตือนตรวจสอบหมายเลขคดีแดงซ้ำ
                    </div>
                    <p className="leading-relaxed">
                      หมายเลขคดีแดง <strong>{redDuplicateMatch.inputValue}</strong> ซ้ำกับสำนวน{' '}
                      {redDuplicateMatch.matchedCases
                        .slice(0, 3)
                        .map((m) => `ดำ ${m.blackCaseNo} (จำเลย: ${m.defendant || '-'})`)
                        .join(', ')}
                      {redDuplicateMatch.matchedCases.length > 3
                        ? ` และอีก ${redDuplicateMatch.matchedCases.length - 3} สำนวน`
                        : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDuplicateConfirm(false);
                      redCaseNoInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      redCaseNoInputRef.current?.focus();
                    }}
                    className="px-4 py-2 text-xs font-bold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition cursor-pointer"
                  >
                    กลับไปตรวจสอบหมายเลขคดีแดง
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-2 text-xs font-semibold text-indigo-900 bg-white hover:bg-indigo-100 border border-indigo-400 rounded-lg transition cursor-pointer"
                  >
                    ยืนยันบันทึก (ตรวจสอบแล้ว)
                  </button>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2.5 flex-shrink-0">
              <div>
                {onClearJudgment && (caseItem.judgmentDate || caseItem.hasJudgment || caseItem.judgmentOutcome) && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearJudgment(caseItem.id);
                      onClose();
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition cursor-pointer flex items-center gap-1 active:scale-95"
                    title="ยกเลิกคำพิพากษา และตั้งสถานะสำนวนเป็นยังไม่กรอกคำพิพากษา"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>ล้างคำพิพากษา</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isEditingExisting ? 'บันทึกคำพิพากษา' : 'บันทึกคำพิพากษาและเริ่มคุมอุทธรณ์ 1 เดือน'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
