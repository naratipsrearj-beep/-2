import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  FileText,
  Upload,
  Download,
  Copy,
  Check,
  Search,
  Trash2,
  Edit3,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  FileDown,
  FolderOpen,
  Plus,
  Users,
  UserCheck,
} from 'lucide-react';
import { AppealCase, WordTemplate, ProsecutorProfile, LegalOfficerProfile } from '../types/appeal';
import { formatThaiDate } from '../utils/dateUtils';
import { isProsecutorPlaceholderTag, isLegalOfficerPlaceholderTag } from '../utils/prosecutorUtils';
import { ProsecutorSmartInput } from './ProsecutorSmartInput';
import {
  MAX_WORD_TEMPLATE_BYTES,
  WORD_TEMPLATE_CATEGORIES,
  WORD_TEMPLATE_PLACEHOLDER_DOCS,
  arrayBufferToBase64,
  inspectWordDocxBase64,
  buildCaseTemplateData,
  generateFilledWordBlob,
  downloadBlob,
  downloadStarterSampleDocx,
  formatFileSizeBytes,
  sanitizeDocxFilename,
} from '../utils/wordTemplateUtils';

interface WordTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  templates: WordTemplate[];
  cases: AppealCase[];
  initialCaseItem?: AppealCase | null;
  initialTab?: 'export' | 'manage' | 'guide';
  canManageTemplates: boolean;
  uploaderName: string;
  onSaveTemplate: (template: WordTemplate, isNew: boolean) => Promise<void> | void;
  onDeleteTemplate: (template: WordTemplate) => Promise<void> | void;
  prosecutors?: ProsecutorProfile[];
  canManageProsecutors?: boolean;
  onSaveProsecutor?: (input: { id?: string; fullName: string; shortName?: string; position?: string }) => Promise<ProsecutorProfile | void>;
  onDeleteProsecutor?: (prosecutor: ProsecutorProfile) => Promise<void> | void;
  onOpenProsecutorDirectory?: () => void;
  legalOfficers?: LegalOfficerProfile[];
  canManageLegalOfficers?: boolean;
  onSaveLegalOfficer?: (input: { id?: string; fullName: string; shortName?: string; position?: string }) => Promise<LegalOfficerProfile | void>;
  onDeleteLegalOfficer?: (officer: LegalOfficerProfile) => Promise<void> | void;
  onOpenLegalOfficerDirectory?: () => void;
  onToast?: (message: string) => void;
}

const PLACEHOLDER_CATEGORY_LABELS: Record<string, string> = {
  case: 'เลขคดีและสารบบ',
  parties: 'คู่ความและผู้รับผิดชอบ',
  dates: 'วันที่และกำหนดเวลา',
  judgment: 'คำพิพากษา นัด และสถานะ',
  today: 'วันที่ออกเอกสารปัจจุบัน',
};

export const WordTemplateModal: React.FC<WordTemplateModalProps> = ({
  isOpen,
  onClose,
  templates,
  cases,
  initialCaseItem = null,
  initialTab = 'export',
  canManageTemplates,
  uploaderName,
  onSaveTemplate,
  onDeleteTemplate,
  prosecutors = [],
  canManageProsecutors = false,
  onSaveProsecutor,
  onDeleteProsecutor,
  onOpenProsecutorDirectory,
  legalOfficers = [],
  canManageLegalOfficers = false,
  onSaveLegalOfficer,
  onDeleteLegalOfficer,
  onOpenLegalOfficerDirectory,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<'export' | 'manage' | 'guide'>(initialTab);

  // Export tab states
  const [selectedCaseId, setSelectedCaseId] = useState<string>('');
  const [caseSearchQuery, setCaseSearchQuery] = useState<string>('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [fieldOverrides, setFieldOverrides] = useState<Record<string, string>>({});
  const [outputFilename, setOutputFilename] = useState<string>('');
  const [exportError, setExportError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Manage tab states
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [formName, setFormName] = useState<string>('');
  const [formCategory, setFormCategory] = useState<string>(WORD_TEMPLATE_CATEGORIES[0]);
  const [formDescription, setFormDescription] = useState<string>('');
  const [formFileName, setFormFileName] = useState<string>('');
  const [formFileSize, setFormFileSize] = useState<number>(0);
  const [formContentBase64, setFormContentBase64] = useState<string>('');
  const [formPlaceholders, setFormPlaceholders] = useState<string[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSavingTemplate, setIsSavingTemplate] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Guide tab states
  const [guideSearch, setGuideSearch] = useState<string>('');
  const [copiedTag, setCopiedTag] = useState<string | null>(null);

  // Sync initial props on open
  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setExportError(null);
    setUploadError(null);
    setConfirmDeleteId(null);

    if (initialCaseItem) {
      setSelectedCaseId(initialCaseItem.id);
    } else if (!selectedCaseId && cases.length > 0) {
      setSelectedCaseId(cases[0].id);
    }
  }, [isOpen, initialTab, initialCaseItem]);

  // Keep valid selectedTemplateId
  useEffect(() => {
    if (templates.length === 0) {
      setSelectedTemplateId('');
      return;
    }
    if (!selectedTemplateId || !templates.some((t) => t.id === selectedTemplateId)) {
      setSelectedTemplateId(templates[0].id);
    }
  }, [templates, selectedTemplateId]);

  // Escape key handler
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const selectedCase = useMemo(() => {
    if (!selectedCaseId) return null;
    return cases.find((c) => c.id === selectedCaseId) || (initialCaseItem?.id === selectedCaseId ? initialCaseItem : null);
  }, [cases, selectedCaseId, initialCaseItem]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) || null,
    [templates, selectedTemplateId]
  );

  // Auto-computed dictionary for active case (including resolving "อ.<ชื่อ>" -> full prosecutor name and {นิติกร} from legalOfficers)
  const baseCaseData = useMemo(
    () => buildCaseTemplateData(selectedCase, undefined, prosecutors, legalOfficers),
    [selectedCase, prosecutors, legalOfficers]
  );

  // Reset overrides and output filename when case or template changes
  useEffect(() => {
    setFieldOverrides({});
    setExportError(null);
    if (selectedTemplate) {
      const casePart = selectedCase?.blackCaseNo ? `_${selectedCase.blackCaseNo}` : '';
      setOutputFilename(sanitizeDocxFilename(`${selectedTemplate.name}${casePart}.docx`));
    } else {
      setOutputFilename('');
    }
  }, [selectedCase?.id, selectedTemplate?.id]);

  // Filter cases for searchable dropdown
  const filteredCases = useMemo(() => {
    const q = caseSearchQuery.trim().toLowerCase();
    if (!q) return cases.slice(0, 80);
    return cases
      .filter((c) => {
        return (
          (c.blackCaseNo || '').toLowerCase().includes(q) ||
          (c.redCaseNo || '').toLowerCase().includes(q) ||
          (c.defendant || '').toLowerCase().includes(q) ||
          (c.receivedNumberS1 || '').toLowerCase().includes(q) ||
          (c.filingNumberS4 || '').toLowerCase().includes(q) ||
          (c.responsiblePerson || '').toLowerCase().includes(q) ||
          (c.prosecutorName || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 80);
  }, [cases, caseSearchQuery]);

  // Split template placeholders into auto-filled vs custom manual tags
  const { knownPlaceholders, customPlaceholders } = useMemo(() => {
    if (!selectedTemplate) {
      return { knownPlaceholders: [] as string[], customPlaceholders: [] as string[] };
    }
    const known: string[] = [];
    const custom: string[] = [];
    for (const tag of selectedTemplate.detectedPlaceholders || []) {
      const normalized = tag.trim().replace(/\s+/g, ' ');
      if (
        Object.prototype.hasOwnProperty.call(baseCaseData, tag) ||
        Object.prototype.hasOwnProperty.call(baseCaseData, normalized)
      ) {
        known.push(tag);
      } else {
        custom.push(tag);
      }
    }
    return { knownPlaceholders: known, customPlaceholders: custom };
  }, [selectedTemplate, baseCaseData]);

  const filteredGuideDocs = useMemo(() => {
    const q = guideSearch.trim().toLowerCase();
    if (!q) return WORD_TEMPLATE_PLACEHOLDER_DOCS;
    return WORD_TEMPLATE_PLACEHOLDER_DOCS.filter(
      (item) =>
        item.tag.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }, [guideSearch]);

  if (!isOpen) return null;

  const resetManageForm = () => {
    setEditingTemplateId(null);
    setFormName('');
    setFormCategory(WORD_TEMPLATE_CATEGORIES[0]);
    setFormDescription('');
    setFormFileName('');
    setFormFileSize(0);
    setFormContentBase64('');
    setFormPlaceholders([]);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadError(null);

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.doc') && !lowerName.endsWith('.docx')) {
      setUploadError('ไฟล์นามสกุล .doc เป็นรูปแบบเก่า กรุณาเปิดใน Microsoft Word แล้วเลือก "บันทึกเป็น (Save As)" เป็นไฟล์ .docx ก่อนอัปโหลด');
      return;
    }
    if (!lowerName.endsWith('.docx')) {
      setUploadError('รองรับเฉพาะไฟล์ Microsoft Word นามสกุล .docx เท่านั้น');
      return;
    }
    if (file.size > MAX_WORD_TEMPLATE_BYTES) {
      setUploadError(
        `ขนาดไฟล์ ${formatFileSizeBytes(file.size)} เกินกำหนดสูงสุด 600 KB (เพื่อซิงค์ผ่านระบบ Cloud) กรุณาลดขนาดรูปภาพ/โลโก้ในไฟล์ Word แล้วลองใหม่`
      );
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const base64 = arrayBufferToBase64(buffer);
      const inspection = inspectWordDocxBase64(base64);

      if (!inspection.isValid) {
        setUploadError(inspection.error || 'ไม่สามารถอ่านโครงสร้างไฟล์ .docx ได้');
        return;
      }

      setFormFileName(file.name);
      setFormFileSize(file.size);
      setFormContentBase64(base64);
      setFormPlaceholders(inspection.placeholders);

      if (!formName.trim()) {
        const cleanBase = file.name.replace(/\.docx$/i, '').trim();
        setFormName(cleanBase);
      }
    } catch {
      setUploadError('เกิดข้อผิดพลาดระหว่างอ่านไฟล์ .docx กรุณาลองใหม่อีกครั้ง');
    }
  };

  const handleSaveTemplateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    const trimmedName = formName.trim();
    if (!trimmedName) {
      setUploadError('กรุณากรอกชื่อแม่แบบเอกสาร');
      return;
    }
    if (!formContentBase64 || !formFileName) {
      setUploadError('กรุณาเลือกไฟล์แม่แบบ Word (.docx) ที่ต้องการอัปโหลด');
      return;
    }

    const now = new Date().toISOString();
    const existing = editingTemplateId
      ? templates.find((t) => t.id === editingTemplateId)
      : undefined;

    const templateObj: WordTemplate = {
      id: existing ? existing.id : `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: trimmedName,
      category: formCategory || WORD_TEMPLATE_CATEGORIES[0],
      description: formDescription.trim() || '',
      fileName: formFileName,
      fileSize: formFileSize,
      contentBase64: formContentBase64,
      detectedPlaceholders: formPlaceholders,
      uploadedBy: existing?.uploadedBy || uploaderName || 'ผู้ใช้งาน',
      uploadedAt: existing?.uploadedAt || now,
      updatedAt: now,
    };

    try {
      setIsSavingTemplate(true);
      await onSaveTemplate(templateObj, !existing);
      setSelectedTemplateId(templateObj.id);
      resetManageForm();
      onToast?.(existing ? `อัปเดตแม่แบบ "${templateObj.name}" เรียบร้อยแล้ว` : `อัปโหลดแม่แบบ "${templateObj.name}" เรียบร้อยแล้ว`);
    } catch (err: any) {
      setUploadError(err?.message || 'ไม่สามารถบันทึกแม่แบบได้ กรุณาลองใหม่');
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const handleStartEditTemplate = (tpl: WordTemplate) => {
    setEditingTemplateId(tpl.id);
    setFormName(tpl.name);
    setFormCategory(tpl.category || WORD_TEMPLATE_CATEGORIES[0]);
    setFormDescription(tpl.description || '');
    setFormFileName(tpl.fileName);
    setFormFileSize(tpl.fileSize);
    setFormContentBase64(tpl.contentBase64);
    setFormPlaceholders(tpl.detectedPlaceholders || []);
    setUploadError(null);
  };

  const handleGenerateExport = () => {
    if (!selectedTemplate) {
      setExportError('กรุณาเลือกแม่แบบ Word (.docx) ก่อนสร้างเอกสาร');
      return;
    }

    setExportError(null);
    setIsExporting(true);
    try {
      const mergedData = buildCaseTemplateData(selectedCase, fieldOverrides, prosecutors, legalOfficers);
      const blob = generateFilledWordBlob(selectedTemplate, mergedData);
      const finalName =
        outputFilename.trim() ||
        `${selectedTemplate.name}${selectedCase?.blackCaseNo ? `_${selectedCase.blackCaseNo}` : ''}.docx`;
      downloadBlob(blob, finalName);
      onToast?.(`สร้างและดาวน์โหลดเอกสาร "${sanitizeDocxFilename(finalName)}" สำเร็จ`);
    } catch (err: any) {
      setExportError(err?.message || 'ไม่สามารถสร้างไฟล์เอกสาร Word ได้');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyTag = async (tag: string) => {
    const token = `{${tag}}`;
    try {
      await navigator.clipboard.writeText(token);
      setCopiedTag(tag);
      onToast?.(`คัดลอกรหัสตัวแปร ${token} แล้ว พร้อมนำไปวางใน Word`);
      setTimeout(() => {
        setCopiedTag((prev) => (prev === tag ? null : prev));
      }, 1500);
    } catch {
      onToast?.(`รหัสตัวแปร: ${token}`);
    }
  };

  const handleDownloadOriginalTemplate = (tpl: WordTemplate) => {
    try {
      const clean = tpl.contentBase64.includes(',') ? tpl.contentBase64.split(',')[1] : tpl.contentBase64;
      const binary = atob(clean);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      downloadBlob(blob, tpl.fileName || `${tpl.name}.docx`);
    } catch {
      onToast?.('ไม่สามารถดาวน์โหลดไฟล์ต้นฉบับได้');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 font-['Sarabun',sans-serif]"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-600/25 border border-blue-400/40 flex items-center justify-center text-blue-300 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold tracking-tight text-white font-['Prompt',sans-serif] truncate">
                  ฟอร์มคำร้องต่างๆ (Microsoft Word .docx)
                </h2>
                <span className="text-xs text-slate-300 tabular-nums">
                  · {templates.length} แม่แบบในระบบ
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5 truncate">
                อัปโหลดแบบฟอร์ม .docx ต้นฉบับสำนักงาน เติมข้อมูลสำนวนอัตโนมัติ และดาวน์โหลดสั่งพิมพ์ได้ทันที
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer shrink-0"
            title="ปิดหน้าต่าง (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Navigation Tabs */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="inline-flex bg-slate-200/75 p-1 rounded-xl gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('export')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'export'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileDown className="w-3.5 h-3.5 text-blue-600" />
              <span>ออกเอกสาร Word (.docx)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('manage')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'manage'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Upload className="w-3.5 h-3.5 text-emerald-600" />
              <span>อัปโหลด &amp; จัดการแม่แบบ</span>
              <span className="text-[11px] text-slate-500 tabular-nums">({templates.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'guide'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-600" />
              <span>คู่มือรหัสตัวแปร ({WORD_TEMPLATE_PLACEHOLDER_DOCS.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenProsecutorDirectory && (
              <button
                type="button"
                onClick={onOpenProsecutorDirectory}
                className="px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                title="เพิ่ม ลบ และกำหนดชื่อย่อรายชื่ออัยการในระบบ"
              >
                <Users className="w-3.5 h-3.5 text-indigo-600" />
                <span>จัดการรายชื่ออัยการ ({prosecutors.length})</span>
              </button>
            )}

            {onOpenLegalOfficerDirectory && (
              <button
                type="button"
                onClick={onOpenLegalOfficerDirectory}
                className="px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                title="เพิ่ม ลบ และกำหนดชื่อย่อรายชื่อนิติกรในระบบสำหรับตัวแปร {นิติกร}"
              >
                <UserCheck className="w-3.5 h-3.5 text-teal-600" />
                <span>จัดการรายชื่อนิติกร ({legalOfficers.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                downloadStarterSampleDocx();
                onToast?.('ดาวน์โหลดไฟล์แม่แบบตัวอย่าง (.docx) เรียบร้อยแล้ว');
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
              title="ดาวน์โหลดไฟล์ Word (.docx) ตัวอย่างที่มีตัวแปร {เลขดำ}, {ผู้ต้องหา}, {วันครบอุทธรณ์} พร้อมใช้งาน"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>ดาวน์โหลดไฟล์ตัวอย่าง (.docx)</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 bg-white">
          {/* ==================== TAB 1: EXPORT DOCUMENT ==================== */}
          {activeTab === 'export' && (
            <div className="space-y-5">
              {templates.length === 0 ? (
                <div className="border border-slate-200 rounded-xl p-8 text-center bg-slate-50/70">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center mx-auto mb-3">
                    <FolderOpen className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    ยังไม่มีไฟล์แม่แบบ Word (.docx) ในระบบ
                  </h3>
                  <p className="text-xs text-slate-600 max-w-lg mx-auto mt-1 leading-relaxed">
                    นำไฟล์แบบฟอร์ม Microsoft Word (.docx) ต้นฉบับของสำนักงานมาใส่รหัสตัวแปร เช่น{' '}
                    <code className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-800 font-mono">{'{เลขดำ}'}</code>{' '}
                    <code className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-800 font-mono">{'{ผู้ต้องหา}'}</code>{' '}
                    แล้วอัปโหลดขึ้นระบบเพื่อใช้พิมพ์เอกสารได้ทุกเครื่อง
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    {canManageTemplates && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('manage')}
                        className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>อัปโหลดแม่แบบ .docx แรก</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        downloadStarterSampleDocx();
                        onToast?.('ดาวน์โหลดไฟล์แม่แบบตัวอย่าง (.docx) เรียบร้อยแล้ว');
                      }}
                      className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-600" />
                      <span>ดาวน์โหลดไฟล์ตัวอย่าง (.docx)</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Left Column: Select Case & Template */}
                  <div className="lg:col-span-5 space-y-4">
                    {/* Step 1: Select Case */}
                    <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-bold text-slate-900">
                          1. เลือกสำนวนคดีที่จะดึงข้อมูล
                        </label>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {cases.length} สำนวน
                        </span>
                      </div>

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={caseSearchQuery}
                          onChange={(e) => setCaseSearchQuery(e.target.value)}
                          placeholder="ค้นหาเลขดำ, เลขแดง, ส.1/ส.4, ผู้ต้องหา, อัยการ..."
                          className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                        />
                      </div>

                      <select
                        value={selectedCaseId}
                        onChange={(e) => setSelectedCaseId(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                      >
                        <option value="">-- ไม่เลือกสำนวน (กรอกข้อมูลเอง / ใช้วันที่วันนี้) --</option>
                        {filteredCases.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.blackCaseNo || 'ไม่ระบุเลขดำ'}
                            {c.redCaseNo ? ` / แดง ${c.redCaseNo}` : ''} · {c.defendant || '-'}
                          </option>
                        ))}
                      </select>

                      {selectedCase && (
                        <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                          <div className="font-semibold text-slate-900">
                            {selectedCase.blackCaseNo}
                            {selectedCase.redCaseNo && (
                              <span className="text-rose-700"> · แดง {selectedCase.redCaseNo}</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 leading-relaxed">
                            {[
                              selectedCase.receivedNumberS1 ? `ส.1: ${selectedCase.receivedNumberS1}` : '',
                              selectedCase.filingNumberS4 ? `ส.4: ${selectedCase.filingNumberS4}` : '',
                              selectedCase.responsiblePerson || selectedCase.prosecutorName || '',
                              selectedCase.filingDate ? `ฟ้อง ${formatThaiDate(selectedCase.filingDate)}` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                          <div className="text-[11px] text-slate-600 truncate">
                            จำเลย/ผู้ต้องหา: {selectedCase.defendant || '-'}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Step 2: Select Template */}
                    <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-bold text-slate-900">
                          2. เลือกแม่แบบ Word (.docx)
                        </label>
                        {canManageTemplates && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('manage')}
                            className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer whitespace-nowrap"
                          >
                            + เพิ่ม/จัดการแม่แบบ
                          </button>
                        )}
                      </div>

                      <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                        {templates.map((tpl) => {
                          const isSelected = tpl.id === selectedTemplateId;
                          return (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() => setSelectedTemplateId(tpl.id)}
                              className={`w-full text-left px-3 py-2.5 rounded-lg border transition cursor-pointer ${
                                isSelected
                                  ? 'bg-blue-50/70 border-blue-500 text-slate-900'
                                  : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-800'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold truncate">{tpl.name}</span>
                                <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                                  {tpl.category}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 truncate tabular-nums">
                                {tpl.fileName} · {formatFileSizeBytes(tpl.fileSize)} ·{' '}
                                {(tpl.detectedPlaceholders || []).length} ตัวแปร
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Placeholder Preview, Custom Values, and Download */}
                  <div className="lg:col-span-7 border border-slate-200 rounded-xl p-4 flex flex-col justify-between space-y-4">
                    {selectedTemplate ? (
                      <>
                        <div className="space-y-4">
                          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                            <div>
                              <h3 className="text-sm font-bold text-slate-900">
                                3. ตรวจสอบและแก้ไขข้อมูลก่อนสร้างไฟล์ ({selectedTemplate.name})
                              </h3>
                              <p className="text-xs text-slate-500 mt-0.5">
                                คงรูปแบบฟอนต์ ตราครุฑ ตาราง และระยะขอบเดิมของไฟล์สำนักงาน 100%
                              </p>
                            </div>
                            <span className="text-xs font-semibold text-blue-700 tabular-nums whitespace-nowrap shrink-0">
                              พบ {(selectedTemplate.detectedPlaceholders || []).length} ตัวแปร
                            </span>
                          </div>

                          {(selectedTemplate.detectedPlaceholders || []).length === 0 ? (
                            <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/70 text-xs text-amber-900 flex items-start gap-2.5">
                              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                              <div>
                                <div className="font-semibold">
                                  ไฟล์นี้ยังไม่ได้ใส่รหัสตัวแปร {'{...}'}
                                </div>
                                <div className="text-[11px] text-amber-800 mt-0.5">
                                  คุณสามารถดาวน์โหลดเป็นไฟล์ฟอร์มเปล่าได้ทันที หรือใส่{' '}
                                  <code className="font-mono">{'{เลขดำ}'}</code>{' '}
                                  <code className="font-mono">{'{ผู้ต้องหา}'}</code>{' '}
                                  ในไฟล์ Word แล้วอัปโหลดทับเพื่อเติมข้อมูลอัตโนมัติ
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
                              {/* Custom manual tags if any */}
                              {customPlaceholders.length > 0 && (
                                <div className="space-y-2">
                                  <div className="text-xs font-bold text-amber-800">
                                    ตัวแปรเพิ่มเติมในไฟล์ที่กรอกระบุเพิ่มเองได้ ({customPlaceholders.length})
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {customPlaceholders.map((tag) => {
                                      const isProsecutorTag = isProsecutorPlaceholderTag(tag);
                                      const isLegalOfficerTag = isLegalOfficerPlaceholderTag(tag);
                                      const isPersonSmartTag = isProsecutorTag || isLegalOfficerTag;
                                      return (
                                        <div key={tag} className={isPersonSmartTag ? 'sm:col-span-2' : ''}>
                                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                            <code className="font-mono text-amber-800">{`{${tag}}`}</code>
                                          </label>
                                          {isLegalOfficerTag ? (
                                            <ProsecutorSmartInput
                                              value={fieldOverrides[tag] ?? ''}
                                              onChange={(val) =>
                                                setFieldOverrides((prev) => ({
                                                  ...prev,
                                                  [tag]: val,
                                                }))
                                              }
                                              prosecutors={legalOfficers}
                                              roleLabel="นิติกร"
                                              accentTone="teal"
                                              placeholder={`ระบุค่าสำหรับ ${tag} หรือพิมพ์ชื่อย่อ / คลิกเลือกจากแท็บนิติกรด้านล่าง...`}
                                              canManageProsecutors={canManageLegalOfficers}
                                              onQuickAddProsecutor={onSaveLegalOfficer}
                                              onDeleteProsecutor={onDeleteLegalOfficer}
                                              onOpenDirectoryManager={onOpenLegalOfficerDirectory}
                                              compactTabs
                                              inputClassName="w-full px-2.5 py-1.5 text-xs border border-teal-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                                            />
                                          ) : isProsecutorTag ? (
                                            <ProsecutorSmartInput
                                              value={fieldOverrides[tag] ?? ''}
                                              onChange={(val) =>
                                                setFieldOverrides((prev) => ({
                                                  ...prev,
                                                  [tag]: val,
                                                }))
                                              }
                                              prosecutors={prosecutors}
                                              placeholder={`ระบุค่าสำหรับ ${tag} หรือพิมพ์ชื่อย่อ / คลิกเลือกจากแท็บด้านล่าง...`}
                                              canManageProsecutors={canManageProsecutors}
                                              onQuickAddProsecutor={onSaveProsecutor}
                                              onDeleteProsecutor={onDeleteProsecutor}
                                              onOpenDirectoryManager={onOpenProsecutorDirectory}
                                              compactTabs
                                              inputClassName="w-full px-2.5 py-1.5 text-xs border border-amber-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                                            />
                                          ) : (
                                            <input
                                              type="text"
                                              value={fieldOverrides[tag] ?? ''}
                                              onChange={(e) =>
                                                setFieldOverrides((prev) => ({
                                                  ...prev,
                                                  [tag]: e.target.value,
                                                }))
                                              }
                                              placeholder={`ระบุค่าสำหรับ ${tag}...`}
                                              className="w-full px-2.5 py-1.5 text-xs border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                                            />
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {/* Auto-filled tags from case */}
                              {knownPlaceholders.length > 0 && (
                                <div className="space-y-2">
                                  <div className="text-xs font-bold text-slate-800">
                                    ข้อมูลที่ดึงจากสำนวนให้อัตโนมัติ (ปรับแก้เฉพาะเอกสารฉบับนี้ได้)
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {knownPlaceholders.map((tag) => {
                                      const normalized = tag.trim().replace(/\s+/g, ' ');
                                      const rawAuto = baseCaseData[tag] || baseCaseData[normalized] || '';
                                      const val =
                                        fieldOverrides[tag] !== undefined
                                          ? fieldOverrides[tag]
                                          : rawAuto === '-'
                                          ? ''
                                          : rawAuto;
                                      const isProsecutorTag = isProsecutorPlaceholderTag(tag);
                                      const isLegalOfficerTag = isLegalOfficerPlaceholderTag(tag);
                                      const isPersonSmartTag = isProsecutorTag || isLegalOfficerTag;
                                      return (
                                        <div key={tag} className={isPersonSmartTag ? 'sm:col-span-2' : ''}>
                                          <label className="block text-[11px] font-semibold text-slate-600 mb-1 break-words">
                                            <code className="font-mono text-blue-700 break-all">{`{${tag}}`}</code>
                                          </label>
                                          {isLegalOfficerTag ? (
                                            <ProsecutorSmartInput
                                              value={val}
                                              onChange={(nextVal) =>
                                                setFieldOverrides((prev) => ({
                                                  ...prev,
                                                  [tag]: nextVal,
                                                }))
                                              }
                                              prosecutors={legalOfficers}
                                              roleLabel="นิติกร"
                                              accentTone="teal"
                                              placeholder={`พิมพ์ชื่อหรือชื่อย่อนิติกร หรือคลิกแท็บตัวเลือกด้านล่าง...`}
                                              canManageProsecutors={canManageLegalOfficers}
                                              onQuickAddProsecutor={onSaveLegalOfficer}
                                              onDeleteProsecutor={onDeleteLegalOfficer}
                                              onOpenDirectoryManager={onOpenLegalOfficerDirectory}
                                              compactTabs
                                              inputClassName="w-full px-2.5 py-1.5 text-xs border border-teal-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                                            />
                                          ) : isProsecutorTag ? (
                                            <ProsecutorSmartInput
                                              value={val}
                                              onChange={(nextVal) =>
                                                setFieldOverrides((prev) => ({
                                                  ...prev,
                                                  [tag]: nextVal,
                                                }))
                                              }
                                              prosecutors={prosecutors}
                                              placeholder={`พิมพ์ชื่อหรือชื่อย่ออัยการ หรือคลิกแท็บตัวเลือกด้านล่าง...`}
                                              canManageProsecutors={canManageProsecutors}
                                              onQuickAddProsecutor={onSaveProsecutor}
                                              onDeleteProsecutor={onDeleteProsecutor}
                                              onOpenDirectoryManager={onOpenProsecutorDirectory}
                                              compactTabs
                                              inputClassName="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                                            />
                                          ) : (
                                            <input
                                              type="text"
                                              value={val}
                                              onChange={(e) =>
                                                setFieldOverrides((prev) => ({
                                                  ...prev,
                                                  [tag]: e.target.value,
                                                }))
                                              }
                                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                                            />
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Export Footer */}
                        <div className="pt-3 border-t border-slate-200 space-y-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              ชื่อไฟล์ Word (.docx) ที่จะดาวน์โหลด
                            </label>
                            <input
                              type="text"
                              value={outputFilename}
                              onChange={(e) => setOutputFilename(e.target.value)}
                              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                            />
                          </div>

                          {exportError && (
                            <div className="p-2.5 rounded-lg border border-rose-200 bg-rose-50 text-xs text-rose-800 flex items-start gap-2">
                              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                              <span>{exportError}</span>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={handleGenerateExport}
                              disabled={isExporting}
                              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap disabled:opacity-50"
                            >
                              <FileDown className="w-4 h-4" />
                              <span>
                                {isExporting
                                  ? 'กำลังสร้างไฟล์ Word...'
                                  : 'สร้างและดาวน์โหลดไฟล์ Word (.docx)'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="text-center text-xs text-slate-500 py-12">
                        เลือกแม่แบบจากรายการด้านซ้ายเพื่อดูตัวอย่างและสร้างไฟล์เอกสาร
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 2: UPLOAD & MANAGE TEMPLATES ==================== */}
          {activeTab === 'manage' && (
            <div className="space-y-5">
              {!canManageTemplates ? (
                <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 text-xs text-amber-900 flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    สิทธิ์ปัจจุบันของคุณสามารถใช้งานและออกเอกสารจากแม่แบบที่มีอยู่ได้ (เฉพาะผู้ดูแลระบบหรือผู้ร่วมแก้ไขเท่านั้นที่สามารถอัปโหลด แก้ไข หรือลบแม่แบบ)
                  </span>
                </div>
              ) : (
                <form
                  onSubmit={handleSaveTemplateSubmit}
                  className="border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 bg-slate-50/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {editingTemplateId
                          ? 'แก้ไข / เปลี่ยนไฟล์แม่แบบ Word (.docx)'
                          : 'อัปโหลดแม่แบบ Word (.docx) ต้นฉบับของสำนักงาน'}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        รองรับไฟล์ .docx ขนาดไม่เกิน 600 KB เพื่อซิงค์ใช้งานร่วมกันทุกเครื่องแบบเรียลไทม์
                      </p>
                    </div>
                    {editingTemplateId && (
                      <button
                        type="button"
                        onClick={resetManageForm}
                        className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
                      >
                        ยกเลิกการแก้ไข (สร้างรายการใหม่)
                      </button>
                    )}
                  </div>

                  {/* File Dropzone */}
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      className="hidden"
                      onChange={(e) => handleFileChange(e.target.files?.[0])}
                    />
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleFileChange(e.dataTransfer.files?.[0]);
                      }}
                      className="border border-dashed border-slate-300 hover:border-blue-500 bg-white rounded-xl p-5 text-center cursor-pointer transition"
                    >
                      <Upload className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                      {formFileName ? (
                        <div className="space-y-1">
                          <div className="text-xs font-bold text-slate-900">
                            ไฟล์ที่เลือก: {formFileName} ({formatFileSizeBytes(formFileSize)})
                          </div>
                          <div className="text-[11px] text-emerald-700 font-semibold flex items-center justify-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              ตรวจสอบโครงสร้าง .docx ผ่านแล้ว · พบ {formPlaceholders.length} ตัวแปร
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            คลิกหรือลากไฟล์ใหม่มาวางเพื่อเปลี่ยนไฟล์
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <div className="text-xs font-semibold text-slate-800">
                            คลิกเลือกไฟล์ Word (.docx) หรือลากไฟล์มาวางที่นี่
                          </div>
                          <div className="text-[11px] text-slate-500">
                            รองรับเฉพาะ .docx ขนาดไม่เกิน 600 KB (หากเป็นไฟล์ .doc เก่า ให้ Save As เป็น .docx ก่อน)
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Detected placeholders preview */}
                  {formFileName && (
                    <div className="bg-white border border-slate-200 rounded-lg p-3">
                      <div className="text-[11px] font-bold text-slate-700 mb-1.5">
                        ตัวแปร {'{...}'} ที่ตรวจพบในไฟล์นี้ ({formPlaceholders.length}):
                      </div>
                      {formPlaceholders.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {formPlaceholders.map((tag) => (
                            <code
                              key={tag}
                              className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800 text-[11px] font-mono"
                            >
                              {`{${tag}}`}
                            </code>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500">
                          ยังไม่พบ {'{ตัวแปร}'} ในไฟล์ — สามารถบันทึกเป็นแม่แบบฟอร์มเปล่า หรือดูแท็บ &ldquo;คู่มือรหัสตัวแปร&rdquo; เพื่อนำไปวางใน Word
                        </div>
                      )}
                    </div>
                  )}

                  {/* Metadata inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        ชื่อแบบฟอร์ม / แม่แบบ *
                      </label>
                      <input
                        type="text"
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        placeholder="เช่น บันทึกข้อความเสนอเวรชี้, ปะหน้าสำนวนอุทธรณ์"
                        className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        หมวดหมู่เอกสาร
                      </label>
                      <select
                        value={formCategory}
                        onChange={(e) => setFormCategory(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                      >
                        {WORD_TEMPLATE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      คำอธิบายเพิ่มเติม (ไม่บังคับ)
                    </label>
                    <input
                      type="text"
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      placeholder="เช่น ใช้สำหรับพิมพ์เสนออัยการเวรชี้ประจำวัน"
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                    />
                  </div>

                  {uploadError && (
                    <div className="p-2.5 rounded-lg border border-rose-200 bg-rose-50 text-xs text-rose-800 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="submit"
                      disabled={isSavingTemplate}
                      className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {isSavingTemplate
                          ? 'กำลังบันทึก...'
                          : editingTemplateId
                          ? 'บันทึกการแก้ไขแม่แบบ'
                          : 'บันทึกแม่แบบขึ้นระบบ'}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* Saved Templates List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    รายการแม่แบบในสำนักงาน ({templates.length})
                  </h3>
                </div>

                {templates.length === 0 ? (
                  <div className="border border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
                    ยังไม่มีแม่แบบที่บันทึกไว้ในระบบ
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
                    {templates.map((tpl) => {
                      const isDeletingThis = confirmDeleteId === tpl.id;
                      return (
                        <div
                          key={tpl.id}
                          className="p-3.5 bg-white hover:bg-slate-50/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-900">{tpl.name}</span>
                              <span className="text-[11px] font-medium text-blue-700">
                                {tpl.category}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              {tpl.fileName} · {formatFileSizeBytes(tpl.fileSize)} ·{' '}
                              {(tpl.detectedPlaceholders || []).length} ตัวแปร
                              {tpl.uploadedBy ? ` · โดย ${tpl.uploadedBy}` : ''}
                            </div>
                            {tpl.description && (
                              <div className="text-[11px] text-slate-600">{tpl.description}</div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTemplateId(tpl.id);
                                setActiveTab('export');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              <span>ใช้งาน</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDownloadOriginalTemplate(tpl)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                              title="ดาวน์โหลดไฟล์ .docx ต้นฉบับ"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>โหลดต้นฉบับ</span>
                            </button>

                            {canManageTemplates && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleStartEditTemplate(tpl)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>แก้ไข</span>
                                </button>

                                {isDeletingThis ? (
                                  <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await onDeleteTemplate(tpl);
                                        setConfirmDeleteId(null);
                                        onToast?.(`ลบแม่แบบ "${tpl.name}" แล้ว`);
                                      }}
                                      className="text-[11px] font-bold text-rose-700 hover:text-rose-900 cursor-pointer whitespace-nowrap"
                                    >
                                      ยืนยันลบ
                                    </button>
                                    <span className="text-slate-300">|</span>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                                    >
                                      ยกเลิก
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(tpl.id)}
                                    className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition cursor-pointer"
                                    title="ลบแม่แบบ"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== TAB 3: PLACEHOLDER GUIDE ==================== */}
          {activeTab === 'guide' && (
            <div className="space-y-4">
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-2">
                <h3 className="text-xs font-bold text-slate-900">
                  วิธีเตรียมไฟล์แบบฟอร์ม Word (.docx) ของสำนักงานใน 3 ขั้นตอน
                </h3>
                <ol className="text-xs text-slate-700 space-y-1 list-decimal list-inside leading-relaxed">
                  <li>
                    เปิดไฟล์แบบฟอร์ม Word เดิมของสำนักงาน (หรือกด{' '}
                    <strong>ดาวน์โหลดไฟล์ตัวอย่าง (.docx)</strong> ด้านบนไปแก้ไข)
                  </li>
                  <li>
                    คัดลอกรหัสตัวแปรในวงเล็บปีกกาด้านล่าง เช่น{' '}
                    <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">{'{เลขดำ}'}</code>{' '}
                    ไปวางในตำแหน่งที่ต้องการให้ระบบเติมข้อมูล (จัดฟอนต์ TH Sarabun / ตัวหนา / สี ได้ตามปกติ)
                  </li>
                  <li>
                    บันทึกเป็นไฟล์ <strong>.docx</strong> แล้วนำไปอัปโหลดในแท็บ{' '}
                    <strong>อัปโหลด &amp; จัดการแม่แบบ</strong>
                  </li>
                </ol>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={guideSearch}
                  onChange={(e) => setGuideSearch(e.target.value)}
                  placeholder="ค้นหารหัสตัวแปร เช่น เลขดำ, ส.1, ผู้ต้องหา, อุทธรณ์, วันนี้..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>

              {(['case', 'parties', 'dates', 'judgment', 'today'] as const).map((catKey) => {
                const items = filteredGuideDocs.filter((d) => d.category === catKey);
                if (items.length === 0) return null;

                return (
                  <div key={catKey} className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-800">
                      {PLACEHOLDER_CATEGORY_LABELS[catKey]}
                    </div>
                    <div className="divide-y divide-slate-100">
                      {items.map((item) => {
                        const liveSample = baseCaseData[item.tag];
                        const isCopied = copiedTag === item.tag;
                        return (
                          <div
                            key={item.tag}
                            className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <code className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800 text-xs font-mono font-semibold break-all">
                                  {`{${item.tag}}`}
                                </code>
                                <span className="text-xs font-semibold text-slate-800">
                                  {item.label}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                {item.description}
                                {selectedCase && liveSample && liveSample !== '-' && (
                                  <span className="text-emerald-700 font-medium">
                                    {' '}
                                    · ตัวอย่างคดีที่เลือก: {liveSample}
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleCopyTag(item.tag)}
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0 ${
                                isCopied
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                  : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
                              }`}
                            >
                              {isCopied ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>คัดลอกแล้ว</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>คัดลอก</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="text-[11px] text-slate-500">
            แม่แบบทั้งหมดถูกซิงค์ร่วมกันผ่าน Cloud Firestore สำหรับทุกเครื่องในสำนักงาน
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
