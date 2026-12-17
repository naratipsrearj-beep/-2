import React, { useState, useEffect } from 'react';
import {
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Calendar,
  MoreVertical,
  Plus,
  ArrowUpDown,
  Download,
  Trash2,
  Edit2,
  Mic,
  MicOff,
  X,
  Volume2,
  FileText,
  ExternalLink,
  Mail,
  Copy,
  QrCode,
  Scale,
  Palette,
  Truck,
  Shield,
  Image as ImageIcon,
  Send,
  Eye,
  History,
  RotateCcw,
  Check,
  Users,
  UserCheck,
  ChevronDown,
  FileDown,
  Link2
} from 'lucide-react';
import { AppealCase, CaseAppointment, ProsecutorProfile } from '../types/appeal';
import { createCaseProsecutorCanonicalizer } from '../utils/prosecutorUtils';
import { formatThaiDate, getDaysRemaining, getAppealUrgency, isKunchartCase, isKunchartCompletedPendingNoAppealAlert, getSeveredFilingAlertInfo, hasCaseFilingAfterJudgmentAnomaly } from '../utils/dateUtils';
import { useVoiceSearch, VoiceSearchResult } from '../hooks/useVoiceSearch';
import {
  getAppointmentLabel,
  getAppointmentBadgeStyle,
  isCaseConfessed,
  isCaseDenied,
  isCaseRequisition,
  getRequisitionStatus,
  isJudgmentRecorded,
  shouldAlertMissingJudgment,
  isPendingRequisitionCase,
  getRequisitionAlertInfo,
  isCaseUnspecifiedStage,
  getUnspecifiedStageAlertInfo,
  getMissingJudgmentAlertInfo,
  isCaseTemporarilyDischarged,
} from '../utils/appointmentUtils';
import { CopyCaseDropdown } from './CopyCaseDropdown';
import { formatJudgmentForClipboard, copyTextToClipboard } from '../utils/copyCaseUtils';
import { getCaseCardStyle } from './DailyFilingByDateView';
import { LinkedCasesModal } from './LinkedCasesModal';
import { buildLinkedCasesMap, caseMatchesWithLinkedSearch, baseCaseMatcher, cleanBlackCaseNo } from '../utils/linkedCaseUtils';
import { getSeveredFirstCaseAppealInfo, getSeveredFirstCasesUnderAppealControl } from '../utils/severedAppealUtils';
import { CaseNoteHighlight } from './CaseNoteHighlight';

export interface CaseStatusBadgeProps {
  caseItem: AppealCase;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  showIcon?: boolean;
}

/**
 * Color-coded status badges for 'Confessed', 'Denied', 'Requisition', and 'Temporarily Discharged'
 * matching the visual styles used in the sidebar and daily procedure filters.
 */
export const CaseStatusBadge: React.FC<CaseStatusBadgeProps> = ({
  caseItem,
  size = 'xs',
  className = '',
  showIcon = true,
}) => {
  const isDischarged = isCaseTemporarilyDischarged(caseItem);
  const isReq = isCaseRequisition(caseItem);
  const isDenied = isCaseDenied(caseItem);
  const isConfessed = isCaseConfessed(caseItem);
  const isUnspecified = isCaseUnspecifiedStage(caseItem);

  const paddingClass = size === 'md' ? 'px-2.5 py-1 text-xs' : size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-1.5 py-0.5 text-[10px]';
  const dotSize = size === 'md' ? 'w-2 h-2' : 'w-1.5 h-1.5';

  if (isDischarged) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-bold text-slate-800 bg-slate-200 border border-slate-400 rounded-md shadow-2xs ${paddingClass} ${className}`}
        title={`สำนวนจำหน่ายคดีชั่วคราว (จำเลยหลบหนี)${caseItem.temporaryDischargeDate ? ` เมื่อ ${formatThaiDate(caseItem.temporaryDischargeDate)}` : ''} - ไม่ต้องคุมอุทธรณ์`}
      >
        <span className={`${dotSize} rounded-full bg-slate-600 shrink-0`}></span>
        {showIcon && <span>⏸️</span>}
        <span>จำหน่ายชั่วคราว (จำเลยหลบหนี)</span>
      </span>
    );
  }

  if (isUnspecified) {
    const unspecifiedAlert = getUnspecifiedStageAlertInfo(caseItem);
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-bold text-rose-950 bg-rose-100 border border-rose-300 rounded-md shadow-2xs animate-pulse ${paddingClass} ${className}`}
        title={`ยังไม่ได้เลือกสถานะสำนวน (เตือนทุกๆ 5 วัน ให้ตรวจสอบว่าจำเลยให้การอย่างไร สถานะไหน)${unspecifiedAlert.isAlertDue ? ` - 🔔 เตือนรอบที่ ${unspecifiedAlert.cycle} (ครบ ${unspecifiedAlert.daysElapsed} วัน)` : ` (ฟ้องมา ${unspecifiedAlert.daysElapsed} วัน)`}`}
      >
        <span className={`${dotSize} rounded-full bg-rose-600 shrink-0`}></span>
        {showIcon && <span>🚨</span>}
        <span>{unspecifiedAlert.isAlertDue ? `ยังไม่เลือกสถานะ (เตือนรอบ ${unspecifiedAlert.cycle})` : 'ยังไม่เลือกสถานะ'}</span>
      </span>
    );
  }

  if (isConfessed) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-bold text-yellow-950 bg-yellow-100 border border-yellow-300 rounded-md shadow-2xs ${paddingClass} ${className}`}
        title="จำเลยรับสารภาพ (แถวสีเหลือง)"
      >
        <span className={`${dotSize} rounded-full bg-yellow-500 shrink-0`}></span>
        {showIcon && <span>🟡</span>}
        <span>จำเลยรับสารภาพ</span>
      </span>
    );
  }

  if (isDenied) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-bold text-orange-950 bg-orange-100 border border-orange-300 rounded-md shadow-2xs ${paddingClass} ${className}`}
        title="จำเลยให้การปฏิเสธ / มีนัดต่อ (แถวสีส้ม)"
      >
        <span className={`${dotSize} rounded-full bg-orange-500 shrink-0`}></span>
        {showIcon && <span>🟠</span>}
        <span>จำเลยปฏิเสธ</span>
      </span>
    );
  }

  if (isReq) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-bold text-emerald-950 bg-emerald-100 border border-emerald-300 rounded-md shadow-2xs ${paddingClass} ${className}`}
        title={`สำนวนเบิกฟ้อง ${caseItem.requisitionDate || caseItem.appointmentDate ? formatThaiDate(caseItem.requisitionDate || caseItem.appointmentDate) : ''} (แถวสีเขียว)`}
      >
        <span className={`${dotSize} rounded-full bg-emerald-500 shrink-0`}></span>
        {showIcon && <span>🟢</span>}
        <span>สำนวนเบิกฟ้อง</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold text-sky-950 bg-sky-100 border border-sky-300 rounded-md shadow-2xs ${paddingClass} ${className}`}
      title="มีนัดอื่นๆ / รอนัดพิจารณา (แถวสีฟ้า)"
    >
      <span className={`${dotSize} rounded-full bg-sky-500 shrink-0`}></span>
      {showIcon && <span>🔵</span>}
      <span>มีนัดอื่นๆ</span>
    </span>
  );
};

interface CaseTableProps {
  cases: AppealCase[];
  canEdit?: boolean;
  canComplete?: boolean;
  onMarkComplete: (caseItem: AppealCase) => void;
  onExtendDeadline: (caseItem: AppealCase) => void;
  onConfirmNoAppeal?: (caseId: string) => void;
  onRecordJudgment?: (caseItem: AppealCase) => void;
  onOpenJudgmentRecheck?: (caseItem: AppealCase) => void;
  onEditCase?: (caseItem: AppealCase) => void;
  onCreateSeveredCase?: (parentCase: AppealCase) => void;
  onSyncCalendar?: (caseItem: AppealCase) => void;
  onOpenJudgmentDoc?: (caseItem: AppealCase) => void;
  onSendEmailAlert?: (caseItem: AppealCase) => void;
  onOpenAppointmentModal?: (caseItem: AppealCase) => void;
  onQuickChangeRequisitionStatus?: (caseItem: AppealCase, newStatus: 'confessed' | 'denied') => void;
  onQuickChangePleaStatus?: (caseItem: AppealCase, newPlea: 'confessed' | 'denied' | 'pending' | 'requisition' | 'unspecified') => void;
  onDeleteCase: (id: string) => void;
  onAddNewCase: () => void;
  onOpenFileLabel?: (caseItem: AppealCase) => void;
  onOpenCourtPetition?: (caseItem: AppealCase, deadline?: string, count?: number) => void;
  onOpenWordTemplateExport?: (caseItem: AppealCase) => void;
  onOpenSubmitToDuty?: (caseItem: AppealCase) => void;
  onToggleTemporaryDischarge?: (caseItem: AppealCase, isDischarged: boolean, recapturedDate?: string) => void;
  onOpenActivityLog?: (blackCaseNo?: string) => void;
  onOpenCaseRevisions?: (caseId: string, blackCaseNo: string) => void;
  onOpenMonthlyPdfExport?: (options?: { prosecutorName?: string }) => void;
  onToast?: (message: string) => void;
  initialFilter?: string;
  externalSearchTerm?: string;
  prosecutors?: ProsecutorProfile[];
}

export const CaseTable: React.FC<CaseTableProps> = ({
  cases,
  canEdit = true,
  canComplete = canEdit,
  onMarkComplete,
  onExtendDeadline,
  onConfirmNoAppeal,
  onRecordJudgment,
  onOpenJudgmentRecheck,
  onEditCase,
  onCreateSeveredCase,
  onSyncCalendar,
  onOpenJudgmentDoc,
  onSendEmailAlert,
  onOpenAppointmentModal,
  onQuickChangeRequisitionStatus,
  onQuickChangePleaStatus,
  onDeleteCase,
  onAddNewCase,
  onOpenFileLabel,
  onOpenCourtPetition,
  onOpenWordTemplateExport,
  onOpenSubmitToDuty,
  onToggleTemporaryDischarge,
  onOpenActivityLog,
  onOpenCaseRevisions,
  onOpenMonthlyPdfExport,
  onToast,
  initialFilter = 'all',
  externalSearchTerm = '',
  prosecutors = [],
}) => {
  const [searchTerm, setSearchTerm] = useState(externalSearchTerm);
  const [statusFilter, setStatusFilter] = useState<string>(initialFilter);
  const [sortBy, setSortBy] = useState<'deadline' | 'filing' | 'judgment'>('deadline');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [selectedLinkedModalData, setSelectedLinkedModalData] = useState<{ current: AppealCase; linked: AppealCase[] } | null>(null);
  const [highlightedRowId, setHighlightedRowId] = useState<string | null>(null);

  // แคชความเชื่อมโยงของสำนวนคดีทั้งหมดเพื่อการค้นหาและการแสดงผลที่รวดเร็ว
  const prebuiltLinkedMap = React.useMemo(() => buildLinkedCasesMap(cases), [cases]);

  // เด้งไปยังแถวของสำนวนที่เชื่อมโยงกันทันทีในตาราง
  const jumpToLinkedCase = (targetCase: AppealCase) => {
    setStatusFilter('all');
    setSelectedProsecutor('all');
    setSearchTerm('');
    setHighlightedRowId(targetCase.id);

    setTimeout(() => {
      const el = document.getElementById(`table-case-row-${targetCase.id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 150);

    if (onToast) {
      onToast(`🔗 ไปยังสำนวนที่เชื่อมโยง ดำ ${targetCase.blackCaseNo} แล้ว`);
    }

    setTimeout(() => {
      setHighlightedRowId((prev) => (prev === targetCase.id ? null : prev));
    }, 8000);
  };

  const findLinkedTarget = (current: AppealCase, targetId?: string, targetBlackNo?: string): AppealCase | undefined => {
    if (targetId) {
      const byId = cases.find((c) => c.id === targetId && c.id !== current.id);
      if (byId) return byId;
    }
    const cleanTarget = cleanBlackCaseNo(targetBlackNo);
    if (cleanTarget) {
      const byBlack = cases.find((c) => c.id !== current.id && cleanBlackCaseNo(c.blackCaseNo) === cleanTarget);
      if (byBlack) return byBlack;
    }
    return undefined;
  };

  // Filter by Prosecutor: 'all' or specific prosecutor name
  const [selectedProsecutor, setSelectedProsecutor] = useState<string>('all');
  const [prosecutorActiveOnly, setProsecutorActiveOnly] = useState<boolean>(true);

  const prosecutorCanonicalizer = React.useMemo(
    () => createCaseProsecutorCanonicalizer(cases, prosecutors),
    [cases, prosecutors]
  );

  // สรุปรายชื่ออัยการทั้งหมด (ทั้งอัยการเจ้าของสำนวน, อัยการเวรชี้ และผู้รับเสนอเวรชี้) พร้อมจำนวนสำนวน
  const prosecutorList = React.useMemo(() => {
    const map = new Map<string, { name: string; activeCount: number; totalCount: number }>();

    cases.forEach((c) => {
      const candidates = new Set<string>();
      if (
        c.responsiblePerson &&
        c.responsiblePerson.trim() &&
        c.responsiblePerson !== 'ผู้ดูแลสำนวน' &&
        c.responsiblePerson !== 'รอกำหนด' &&
        c.responsiblePerson !== '-'
      ) {
        candidates.add(prosecutorCanonicalizer.resolveName(c.responsiblePerson.trim(), c.responsiblePerson.trim()));
      }
      if (
        c.prosecutorName &&
        c.prosecutorName.trim() &&
        c.prosecutorName !== 'ผู้ดูแลสำนวน' &&
        c.prosecutorName !== 'รอกำหนด' &&
        c.prosecutorName !== '-'
      ) {
        candidates.add(prosecutorCanonicalizer.resolveName(c.prosecutorName.trim(), c.prosecutorName.trim()));
      }
      if (
        c.submittedToDutyOfficer &&
        c.submittedToDutyOfficer.trim() &&
        c.submittedToDutyOfficer !== '-'
      ) {
        candidates.add(prosecutorCanonicalizer.resolveName(c.submittedToDutyOfficer.trim(), c.submittedToDutyOfficer.trim()));
      }

      const isActive = !c.isCompleted && !isCaseTemporarilyDischarged(c);

      candidates.forEach((name) => {
        const existing = map.get(name) || { name, activeCount: 0, totalCount: 0 };
        existing.totalCount += 1;
        if (isActive) {
          existing.activeCount += 1;
        }
        map.set(name, existing);
      });
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'th'));
  }, [cases, prosecutorCanonicalizer]);

  useEffect(() => {
    if (externalSearchTerm !== undefined) {
      setSearchTerm(externalSearchTerm);
    }
  }, [externalSearchTerm]);

  useEffect(() => {
    if (initialFilter) {
      setStatusFilter(initialFilter);
    }
  }, [initialFilter]);

  const handleVoiceResult = (result: VoiceSearchResult) => {
    const raw = result.rawTranscript;
    setSearchTerm(raw);
    setVoiceNotice(raw);
    setTimeout(() => setVoiceNotice(null), 4000);
  };

  const { isListening, transcript, startListening, stopListening, errorMessage } = useVoiceSearch(handleVoiceResult);

  const filteredCases = cases
    .filter((c) => {
      // Status filter
      if (statusFilter === 'urgent') {
        if (c.isCompleted && !isKunchartCompletedPendingNoAppealAlert(c)) return false;
        const u = getAppealUrgency(c);
        return u === 'overdue' || u === 'critical' || u === 'warning';
      }
      if (statusFilter === 'active') {
        return !c.isCompleted && getAppealUrgency(c) === 'normal';
      }
      if (statusFilter === 'confessed') {
        return isCaseConfessed(c);
      }
      if (statusFilter === 'denied') {
        return isCaseDenied(c);
      }
      if (statusFilter === 'requisition') {
        return !c.isCompleted && isCaseRequisition(c);
      }
      if (statusFilter === 'pending_trial') {
        return !c.isCompleted && !isJudgmentRecorded(c);
      }
      if (statusFilter === 'missing_judgment') {
        const info = getMissingJudgmentAlertInfo(c);
        return info.isEligible;
      }
      if (statusFilter === 'severed') {
        return (
          c.isSeveredCase ||
          Boolean(c.originalBlackCaseNo) ||
          Boolean(c.severedFromCaseId) ||
          Boolean(c.hasPartialDenial) ||
          Boolean(c.hasPendingSeveredFiling)
        );
      }
      if (statusFilter === 'severed_first_appeal') {
        return Boolean(getSeveredFirstCaseAppealInfo(c, cases, new Date(), prebuiltLinkedMap));
      }
      if (statusFilter === 'temporarily_discharged') {
        return isCaseTemporarilyDischarged(c);
      }
      if (statusFilter === 'unspecified') {
        return isCaseUnspecifiedStage(c) && !c.isCompleted && !isCaseTemporarilyDischarged(c);
      }
      if (statusFilter === 'completed') {
        return c.isCompleted;
      }
      if (statusFilter === 'date_anomaly') {
        return hasCaseFilingAfterJudgmentAnomaly(c).isAnomalous;
      }
      return true;
    })
    .filter((c) => {
      // กรองตามอัยการเจ้าของสำนวน หรือ อัยการเวรชี้ (Filter by Prosecutor)
      if (selectedProsecutor && selectedProsecutor !== 'all') {
        const resp = (c.responsiblePerson || '').trim();
        const duty = (c.prosecutorName || '').trim();
        const subDuty = (c.submittedToDutyOfficer || '').trim();
        const resolvedResp = resp ? prosecutorCanonicalizer.resolveName(resp, resp) : '';
        const resolvedDuty = duty ? prosecutorCanonicalizer.resolveName(duty, duty) : '';
        const resolvedSubDuty = subDuty ? prosecutorCanonicalizer.resolveName(subDuty, subDuty) : '';
        const matchesProsecutor =
          resp === selectedProsecutor ||
          duty === selectedProsecutor ||
          subDuty === selectedProsecutor ||
          resolvedResp === selectedProsecutor ||
          resolvedDuty === selectedProsecutor ||
          resolvedSubDuty === selectedProsecutor;

        if (!matchesProsecutor) return false;

        // หากเลือกให้แสดงเฉพาะสำนวนที่ยังไม่เสร็จสิ้น (Active cases only)
        if (prosecutorActiveOnly && (c.isCompleted || isCaseTemporarilyDischarged(c))) {
          return false;
        }
      }
      return true;
    })
    .filter((c) => {
      // ค้นหาโดยรวมสำนวนที่เชื่อมโยงกัน (Linked Cases Search)
      if (!searchTerm) return true;
      const linkedRes = caseMatchesWithLinkedSearch(c, cases, searchTerm, baseCaseMatcher, prebuiltLinkedMap);
      return linkedRes.matches;
    })
    .sort((a, b) => {
      if (statusFilter === 'missing_judgment') {
        const infoA = getMissingJudgmentAlertInfo(a);
        const infoB = getMissingJudgmentAlertInfo(b);
        return infoB.daysElapsed - infoA.daysElapsed;
      }
      if (sortBy === 'deadline') {
        // Active first, then by days remaining
        if (a.isCompleted !== b.isCompleted) {
          return a.isCompleted ? 1 : -1;
        }
        return getDaysRemaining(a) - getDaysRemaining(b);
      }
      if (sortBy === 'filing') {
        return (b.filingDate || '').localeCompare(a.filingDate || '');
      }
      return (b.judgmentDate || '').localeCompare(a.judgmentDate || '');
    });

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
      {/* Search & Filter Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Tabs */}
          <div className="inline-flex p-1 bg-slate-100 rounded-xl text-xs font-medium">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg transition ${
                statusFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ทั้งหมด ({cases.length})
            </button>
            <button
              onClick={() => setStatusFilter('urgent')}
              className={`px-3 py-1.5 rounded-lg transition ${
                statusFilter === 'urgent'
                  ? 'bg-rose-600 text-white font-bold shadow-xs'
                  : 'text-rose-700 hover:bg-rose-50'
              }`}
            >
              🚨 ใกล้ครบเตือนด่วน (
              {
                cases.filter((c) => {
                  if (c.isCompleted && !isKunchartCompletedPendingNoAppealAlert(c)) return false;
                  const u = getAppealUrgency(c);
                  return u === 'overdue' || u === 'critical' || u === 'warning';
                }).length
              }
              )
            </button>
            <button
              onClick={() => setStatusFilter('active')}
              className={`px-3 py-1.5 rounded-lg transition ${
                statusFilter === 'active' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              คุมอยู่ปกติ (
              {cases.filter((c) => !c.isCompleted && getAppealUrgency(c) === 'normal').length}
              )
            </button>
            <button
              onClick={() => setStatusFilter('pending_trial')}
              className={`px-3 py-1.5 rounded-lg transition ${
                statusFilter === 'pending_trial'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              มีนัดพิจารณา/ปฏิเสธ/รอพิพากษา (
              {cases.filter((c) => !c.isCompleted && !isJudgmentRecorded(c)).length}
              )
            </button>
            <button
              onClick={() => setStatusFilter('confessed')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                statusFilter === 'confessed'
                  ? 'bg-yellow-400 text-yellow-950 font-bold shadow-xs'
                  : 'text-yellow-900 hover:bg-yellow-50'
              }`}
            >
              <span>🟡 จำเลยรับสารภาพ</span>
              <span
                className={`text-[11px] px-1.5 py-0.2 rounded-full font-bold ${
                  statusFilter === 'confessed'
                    ? 'bg-yellow-500 text-yellow-950'
                    : 'bg-yellow-100 text-yellow-900 border border-yellow-300'
                }`}
              >
                {cases.filter((c) => isCaseConfessed(c)).length}
              </span>
            </button>
            <button
              onClick={() => setStatusFilter('denied')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                statusFilter === 'denied'
                  ? 'bg-orange-500 text-white font-bold shadow-xs'
                  : 'text-orange-900 hover:bg-orange-50'
              }`}
            >
              <span>🟠 จำเลยปฏิเสธ</span>
              <span
                className={`text-[11px] px-1.5 py-0.2 rounded-full font-bold ${
                  statusFilter === 'denied'
                    ? 'bg-orange-600 text-white'
                    : 'bg-orange-100 text-orange-950 border border-orange-300'
                }`}
              >
                {cases.filter((c) => isCaseDenied(c)).length}
              </span>
            </button>
            <button
              onClick={() => setStatusFilter('requisition')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                statusFilter === 'requisition'
                  ? 'bg-emerald-600 text-white font-bold shadow-xs'
                  : 'text-emerald-900 hover:bg-emerald-50'
              }`}
            >
              <span>🟢 สำนวนเบิกฟ้อง</span>
              <span
                className={`text-[11px] px-1.5 py-0.2 rounded-full font-bold ${
                  statusFilter === 'requisition'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-emerald-100 text-emerald-950 border border-emerald-300'
                }`}
              >
                {cases.filter((c) => !c.isCompleted && isCaseRequisition(c)).length}
              </span>
              {cases.filter((c) => getRequisitionAlertInfo(c).isAlertDue).length > 0 && (
                <span className="bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full animate-pulse" title="ครบกำหนดเตือน 5 วัน">
                  เตือน {cases.filter((c) => getRequisitionAlertInfo(c).isAlertDue).length}
                </span>
              )}
            </button>
            {(() => {
              const severedCount = cases.filter(
                (c) =>
                  c.isSeveredCase ||
                  Boolean(c.originalBlackCaseNo) ||
                  Boolean(c.severedFromCaseId) ||
                  Boolean(c.hasPartialDenial) ||
                  Boolean(c.hasPendingSeveredFiling)
              ).length;
              const pendingSeveredAlertCount = cases.filter((c) => {
                const info = getSeveredFilingAlertInfo(c);
                return info.isAlertDue && info.isPending;
              }).length;

              return (
                <button
                  onClick={() => setStatusFilter('severed')}
                  className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                    statusFilter === 'severed'
                      ? 'bg-purple-700 text-white font-bold shadow-xs'
                      : 'text-purple-800 hover:bg-purple-50'
                  }`}
                >
                  <span>✂️ สำนวนที่ศาลแยกฟ้อง</span>
                  <span className={`text-[11px] px-1.5 py-0.2 rounded-full ${statusFilter === 'severed' ? 'bg-purple-800 text-white' : 'bg-purple-100 text-purple-900 font-bold'}`}>
                    {severedCount}
                  </span>
                  {pendingSeveredAlertCount > 0 && (
                    <span className="bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full animate-pulse" title="ครบกำหนดเตือนแยกฟ้อง 7 วัน">
                      เตือน 7 วัน ({pendingSeveredAlertCount})
                    </span>
                  )}
                </button>
              );
            })()}
            {(() => {
              const severedFirstAppealItems = getSeveredFirstCasesUnderAppealControl(
                cases,
                new Date(),
                prebuiltLinkedMap
              );
              if (severedFirstAppealItems.length === 0) return null;
              const urgentFirstCount = severedFirstAppealItems.filter(
                (i) =>
                  i.riskLevel === 'overdue' ||
                  i.riskLevel === 'critical' ||
                  i.riskLevel === 'missing_judgment'
              ).length;

              return (
                <button
                  onClick={() => setStatusFilter('severed_first_appeal')}
                  className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                    statusFilter === 'severed_first_appeal'
                      ? 'bg-amber-700 text-white font-bold shadow-xs'
                      : 'text-amber-900 bg-amber-50/70 hover:bg-amber-100 border border-amber-200'
                  }`}
                  title="คดีแยกฟ้องที่สำนวนแรก (จำเลยรับสารภาพ) ยังอยู่ระหว่างคุมอุทธรณ์"
                >
                  <span>⚖️ แยกฟ้อง (สำนวนแรกคุมอุทธรณ์)</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                      statusFilter === 'severed_first_appeal'
                        ? 'bg-amber-900 text-white'
                        : 'bg-amber-200 text-amber-950 font-bold'
                    }`}
                  >
                    {severedFirstAppealItems.length}
                  </span>
                  {urgentFirstCount > 0 && (
                    <span className="bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full animate-pulse">
                      ด่วน {urgentFirstCount}
                    </span>
                  )}
                </button>
              );
            })()}
            {(() => {
              const missingCount = cases.filter((c) => getMissingJudgmentAlertInfo(c).isEligible).length;
              const missingAlertDueCount = cases.filter((c) => {
                const info = getMissingJudgmentAlertInfo(c);
                return info.isEligible && info.isAlertDue;
              }).length;

              return (
                <button
                  onClick={() => setStatusFilter('missing_judgment')}
                  className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                    statusFilter === 'missing_judgment'
                      ? 'bg-amber-600 text-white font-bold shadow-xs'
                      : 'text-amber-800 hover:bg-amber-50'
                  }`}
                >
                  <span>⚖️ ขาดวันพิพากษา</span>
                  <span className={`text-[11px] px-1.5 py-0.2 rounded-full ${statusFilter === 'missing_judgment' ? 'bg-amber-800 text-white' : 'bg-amber-100 text-amber-900 font-bold'}`}>
                    {missingCount}
                  </span>
                  {missingAlertDueCount > 0 && (
                    <span className="bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full animate-pulse" title="ครบกำหนดเตือน 15 วัน เพื่อป้องกันการลืมลงบันทึกในระบบ">
                      เตือน 15 วัน ({missingAlertDueCount})
                    </span>
                  )}
                </button>
              );
            })()}
            {(() => {
              const unspecifiedCases = cases.filter((c) => isCaseUnspecifiedStage(c) && !c.isCompleted && !isCaseTemporarilyDischarged(c));
              const unspecifiedAlertCount = cases.filter((c) => getUnspecifiedStageAlertInfo(c).isAlertDue).length;
              if (unspecifiedCases.length === 0) return null;

              return (
                <button
                  onClick={() => setStatusFilter('unspecified')}
                  className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                    statusFilter === 'unspecified'
                      ? 'bg-rose-600 text-white font-bold shadow-xs'
                      : 'text-rose-900 hover:bg-rose-50'
                  }`}
                >
                  <span>🚨 ยังไม่เลือกสถานะ</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.2 rounded-full font-bold ${
                      statusFilter === 'unspecified'
                        ? 'bg-rose-800 text-white'
                        : 'bg-rose-100 text-rose-950 border border-rose-300'
                    }`}
                  >
                    {unspecifiedCases.length}
                  </span>
                  {unspecifiedAlertCount > 0 && (
                    <span
                      className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full animate-pulse"
                      title="ถึงรอบแจ้งเตือน 5 วัน เพื่อตรวจสอบคำให้การจำเลย"
                    >
                      เตือน 5 วัน ({unspecifiedAlertCount})
                    </span>
                  )}
                </button>
              );
            })()}
            <button
              onClick={() => setStatusFilter('temporarily_discharged')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                statusFilter === 'temporarily_discharged'
                  ? 'bg-slate-700 text-white font-bold shadow-xs'
                  : 'text-slate-700 hover:bg-slate-200'
              }`}
              title="สำนวนจำหน่ายคดีออกจากสารบบชั่วคราวเนื่องจากจำเลยหลบหนี (ไม่ต้องคุมอุทธรณ์)"
            >
              <span>⏸️ จำหน่ายชั่วคราว</span>
              <span
                className={`text-[11px] px-1.5 py-0.2 rounded-full font-bold ${
                  statusFilter === 'temporarily_discharged'
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-200 text-slate-800 border border-slate-300'
                }`}
              >
                {cases.filter((c) => isCaseTemporarilyDischarged(c)).length}
              </span>
            </button>
            {(() => {
              const dateAnomalyCount = cases.filter((c) => hasCaseFilingAfterJudgmentAnomaly(c).isAnomalous).length;
              if (dateAnomalyCount === 0 && statusFilter !== 'date_anomaly') return null;

              return (
                <button
                  onClick={() => setStatusFilter('date_anomaly')}
                  className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                    statusFilter === 'date_anomaly'
                      ? 'bg-cyan-700 text-white font-bold shadow-xs'
                      : 'bg-cyan-50 text-cyan-900 hover:bg-cyan-100 font-semibold border-2 border-cyan-500'
                  }`}
                  title="สำนวนที่วันที่ฟ้องเกิดขึ้นหลังวันพิพากษา (จะพิพากษาก่อนฟ้องไม่ได้)"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="tabular-nums">ผิดปกติ: ฟ้องหลังพิพากษา ({dateAnomalyCount})</span>
                </button>
              );
            })()}
            <button
              onClick={() => setStatusFilter('completed')}
              className={`px-3 py-1.5 rounded-lg transition ${
                statusFilter === 'completed'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              เสร็จสิ้นแล้ว ({cases.filter((c) => c.isCompleted).length})
            </button>
          </div>
        </div>

        {/* Search, Filter by Prosecutor & Actions */}
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2">
          {/* Filter by Prosecutor Dropdown */}
          <div className="relative min-w-[210px] sm:w-64 flex-shrink-0">
            <Users className="w-4 h-4 text-amber-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedProsecutor}
              onChange={(e) => setSelectedProsecutor(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 hover:bg-white focus:bg-white focus:ring-2 focus:ring-amber-500 font-semibold text-slate-800 transition cursor-pointer appearance-none shadow-2xs"
              title="กรองตามอัยการเจ้าของสำนวน หรือ อัยการเวรชี้"
            >
              <option value="all">
                👨‍⚖️ อัยการทั้งหมด ({prosecutorList.length} ท่าน)
              </option>
              {prosecutorList.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name} ({p.activeCount} ค้างอยู่ / รวม {p.totalCount})
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative flex-1 min-w-[180px] sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={isListening ? transcript || 'กำลังฟังเสียง...' : 'ค้นหาเลขคดีดำ, คดีแดง, วันที่ฟ้อง...'}
              value={isListening ? transcript : searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full pl-9 pr-16 py-2 text-xs rounded-xl border transition focus:outline-none ${
                isListening
                  ? 'bg-rose-50 border-rose-400 text-rose-900 ring-2 ring-rose-300'
                  : 'bg-slate-50 border-slate-200 focus:bg-white focus:ring-2 focus:ring-amber-500'
              }`}
            />

            {searchTerm && !isListening && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-9 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                title="ล้างคำค้นหา"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Voice-to-Text Button */}
            <button
              type="button"
              onClick={isListening ? stopListening : startListening}
              className={`absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg transition ${
                isListening
                  ? 'bg-rose-600 text-white shadow-xs animate-pulse'
                  : 'bg-amber-100 hover:bg-amber-200 text-amber-800'
              }`}
              title={isListening ? 'หยุดฟัง' : 'กดเพื่อค้นหาด้วยเสียง (พูดเลขคดีดำ, แดง หรือวันฟ้อง)'}
            >
              {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
          </div>

          {onOpenMonthlyPdfExport && (
            <button
              type="button"
              onClick={() =>
                onOpenMonthlyPdfExport({
                  prosecutorName: selectedProsecutor !== 'all' ? selectedProsecutor : undefined,
                })
              }
              className="bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition shadow-xs flex-shrink-0 cursor-pointer active:scale-95 whitespace-nowrap"
              title="ส่งออกรายงานสรุปผลงานอัยการประจำเดือนเป็นไฟล์ PDF ขนาด A4"
            >
              <FileDown className="w-4 h-4" />
              <span>ส่งออก PDF ประจำเดือน</span>
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={onAddNewCase}
              className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition shadow-xs flex-shrink-0 cursor-pointer active:scale-95 whitespace-nowrap"
              title="เพิ่มสำนวนคุมอุทธรณ์ 1 เดือน"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มสำนวนคุมอุทธรณ์</span>
            </button>
          )}
        </div>
      </div>

      {/* Active Prosecutor Filter Banner */}
      {selectedProsecutor !== 'all' && (
        <div className="bg-amber-50/90 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2.5 animate-in fade-in">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold font-['Prompt'] flex items-center gap-1.5 text-amber-900">
              <UserCheck className="w-4 h-4 text-amber-700 shrink-0" />
              <span>กำลังกรองตามอัยการ: <strong className="text-amber-950 underline text-sm">{selectedProsecutor}</strong></span>
            </span>
            <span className="text-amber-300">•</span>
            <span className="text-amber-900 font-medium">
              แสดง <strong>{filteredCases.length}</strong> สำนวน
            </span>
            <label className="inline-flex items-center gap-1.5 ml-1.5 cursor-pointer bg-white/95 px-2.5 py-1 rounded-lg border border-amber-300 text-xs font-semibold text-amber-900 shadow-2xs hover:bg-white transition">
              <input
                type="checkbox"
                checked={prosecutorActiveOnly}
                onChange={(e) => setProsecutorActiveOnly(e.target.checked)}
                className="w-3.5 h-3.5 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
              />
              <span>เฉพาะสำนวนที่ยังไม่เสร็จสิ้น (Active Cases)</span>
            </label>
          </div>

          <button
            type="button"
            onClick={() => setSelectedProsecutor('all')}
            className="text-xs text-amber-900 hover:text-amber-950 font-bold bg-amber-100 hover:bg-amber-200 border border-amber-300 px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition shadow-2xs active:scale-95"
            title="ล้างตัวกรองอัยการ กลับไปแสดงทั้งหมด"
          >
            <X className="w-3.5 h-3.5 text-amber-700" />
            <span>ล้างตัวกรองอัยการ</span>
          </button>
        </div>
      )}

      {/* Voice Status Alert if active */}
      {voiceNotice && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-amber-700" />
            <span>ค้นหาด้วยคำสั่งเสียง: <strong>"{voiceNotice}"</strong></span>
          </div>
          <button
            onClick={() => {
              setVoiceNotice(null);
              setSearchTerm('');
            }}
            className="text-[11px] text-amber-800 underline"
          >
            ล้างคำค้น
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 text-xs text-rose-700">
          ⚠️ {errorMessage}
        </div>
      )}

      {/* แถบสีอธิบายสถานะพื้นหลังสำนวนตามคำขอ */}
      <div className="bg-white border-b border-slate-200 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 text-slate-800 font-bold">
          <Palette className="w-4 h-4 text-indigo-600" />
          <span>สีแถวสำนวนจำแนกตามคำให้การ / นัด:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-100 border border-rose-300 text-rose-950 border-l-4 border-l-rose-600 shadow-2xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse"></span>
            <span>สีแดง = ยังไม่เลือกสถานะสำนวน (เตือน)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-yellow-100 border border-yellow-300 text-yellow-950 border-l-4 border-l-yellow-500 shadow-2xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-yellow-500"></span>
            <span>สีเหลือง = จำเลยรับสารภาพ</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-100 border border-orange-300 text-orange-950 border-l-4 border-l-orange-500 shadow-2xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-orange-500"></span>
            <span>สีส้ม = จำเลยปฏิเสธ (มีนัดต่อ)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-950 border-l-4 border-l-emerald-600 shadow-2xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
            <span>สีเขียว = สำนวนมีเบิกฟ้อง</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-100 border border-sky-300 text-sky-950 border-l-4 border-l-sky-500 shadow-2xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-sky-500"></span>
            <span>สีฟ้า = มีนัดอื่นๆ</span>
          </span>
        </div>
      </div>

      {/* Table Container */}
      <div className="overflow-x-auto rounded-xl border border-slate-200/90 bg-white shadow-2xs">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 font-semibold text-[11px]">
              <th className="py-2.5 px-1.5 w-7 text-center">#</th>
              <th className="py-2.5 px-1.5 w-20 text-center whitespace-nowrap">วันที่ฟ้อง</th>
              <th className="py-2.5 px-2 w-36">เลขคดีดำ / แดง</th>
              <th className="py-2.5 px-2 min-w-[170px] max-w-[230px]">ศาล & คู่ความ</th>
              <th className="py-2.5 px-2 min-w-[145px] max-w-[210px]">ขั้นตอน / คำพิพากษา</th>
              <th className="py-2.5 px-1.5 w-28 whitespace-nowrap">
                <button
                  onClick={() => setSortBy(sortBy === 'deadline' ? 'filing' : 'deadline')}
                  className="inline-flex items-center gap-1 text-slate-700 hover:text-amber-600 font-semibold"
                >
                  <span>ครบอุทธรณ์ 1 ด.</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-1.5 w-30 whitespace-nowrap">สถานะ & การเตือน</th>
              <th className="py-2.5 px-1.5 text-center w-44">การดำเนินการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredCases.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-400">
                  ไม่พบข้อมูลสำนวนคดีที่ตรงกับเงื่อนไข
                </td>
              </tr>
            ) : (
              filteredCases.map((caseItem, idx) => {
                const daysLeft = getDaysRemaining(caseItem);
                const urgency = getAppealUrgency(caseItem);
                const isCompleted = caseItem.isCompleted;
                const tableStyle = getCaseCardStyle(caseItem);

                return (
                  <tr
                    key={caseItem.id}
                    id={`table-case-row-${caseItem.id}`}
                    className={`transition border-b border-slate-200/80 ${
                      highlightedRowId === caseItem.id
                        ? 'bg-amber-100 ring-2 ring-inset ring-amber-500 shadow-md'
                        : isCompleted
                        ? 'bg-slate-100/70 text-slate-500 opacity-80'
                        : tableStyle.colorName === 'rose'
                        ? 'bg-rose-100/85 hover:bg-rose-100 border-l-4 border-l-rose-600 ring-1 ring-rose-400/30'
                        : tableStyle.colorName === 'yellow' || tableStyle.colorName === 'amber'
                        ? 'bg-yellow-100/85 hover:bg-yellow-100 border-l-4 border-l-yellow-500'
                        : tableStyle.colorName === 'orange'
                        ? 'bg-orange-100/85 hover:bg-orange-100 border-l-4 border-l-orange-500'
                        : tableStyle.colorName === 'emerald'
                        ? 'bg-emerald-100/85 hover:bg-emerald-100 border-l-4 border-l-emerald-600'
                        : 'bg-sky-100/85 hover:bg-sky-100 border-l-4 border-l-sky-500'
                    }`}
                  >
                    {/* Index */}
                    <td className="py-2 px-1 text-center text-slate-400 font-mono text-[11px]">
                      {idx + 1}
                    </td>

                    {/* Filing Date */}
                    <td className="py-2 px-1.5 whitespace-nowrap text-center">
                      {(() => {
                        const dateAnomaly = hasCaseFilingAfterJudgmentAnomaly(caseItem);
                        return (
                          <>
                            <div className={`font-medium text-[11px] tabular-nums ${dateAnomaly.isAnomalous ? 'text-cyan-900 font-bold' : 'text-slate-800'}`}>
                              {formatThaiDate(caseItem.filingDate, { short: true })}
                            </div>
                            <span className="text-[10px] text-slate-400 block">วันยื่นฟ้อง</span>
                            {dateAnomaly.isAnomalous && (
                              <button
                                type="button"
                                onClick={() => canEdit && onEditCase && onEditCase(caseItem)}
                                className={`mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-cyan-950 bg-cyan-100 border-2 border-cyan-600 px-1.5 py-0.5 rounded-md ${
                                  canEdit && onEditCase ? 'hover:bg-cyan-200 cursor-pointer' : ''
                                }`}
                                title={`พบข้อมูลผิดปกติ: วันที่ฟ้อง (${formatThaiDate(caseItem.filingDate)}) เกิดหลังวันพิพากษา (${formatThaiDate(caseItem.judgmentDate)}) ห่างกัน ${dateAnomaly.daysDifference} วัน — พิพากษาก่อนฟ้องไม่ได้`}
                              >
                                <AlertTriangle className="w-3 h-3 text-cyan-700 shrink-0" />
                                <span>ฟ้องหลังพิพากษา</span>
                              </button>
                            )}
                          </>
                        );
                      })()}
                    </td>

                    {/* Case Numbers */}
                    <td className="py-2 px-1.5">
                      <div className="font-bold text-slate-900 font-['Prompt'] text-xs flex items-center gap-1.5">
                        {caseItem.isSubmittedToDuty && (
                          <span
                            className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white shadow-2xs shrink-0"
                            title={`สำนวนนี้เสนอเวรชี้แล้ว${caseItem.submittedToDutyOfficer ? `: ${caseItem.submittedToDutyOfficer}` : ''}${caseItem.submittedToDutyDate ? ` (${formatThaiDate(caseItem.submittedToDutyDate, { short: true })})` : ''}`}
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                          </span>
                        )}
                        <span>ดำ {caseItem.blackCaseNo}</span>
                      </div>
                      {caseItem.redCaseNo ? (
                        <div className="text-rose-700 font-semibold text-[11px]">
                          แดง {caseItem.redCaseNo}
                        </div>
                      ) : (
                        <div className="text-slate-400 text-[10px]">
                          (ยังไม่มีเลขแดง)
                        </div>
                      )}
                      {caseItem.receivedNumberS1 && (
                        <div
                          className="text-[10px] text-blue-700 font-medium bg-blue-50/80 border border-blue-200/60 rounded px-1.5 py-0.5 mt-0.5 flex items-center gap-1 truncate max-w-[160px]"
                          title={`ข้อมูลเลขรับ ส.1: ${caseItem.receivedNumberS1}`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0"></span>
                          <span className="font-semibold text-blue-900">ส.1:</span> {caseItem.receivedNumberS1}
                        </div>
                      )}
                      {caseItem.filingNumberS4 && (
                        <div
                          className="text-[10px] text-emerald-700 font-medium bg-emerald-50/80 border border-emerald-200/60 rounded px-1.5 py-0.5 mt-0.5 flex items-center gap-1 truncate max-w-[160px]"
                          title={`ข้อมูลเลขฟ้อง ส.4: ${caseItem.filingNumberS4}`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                          <span className="font-semibold text-emerald-900">ส.4:</span> {caseItem.filingNumberS4}
                        </div>
                      )}
                      <div className="mt-1 flex items-center gap-1 flex-wrap">
                        <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                          {caseItem.caseType}
                        </span>
                        <CaseStatusBadge caseItem={caseItem} size="xs" />
                        {caseItem.isSeveredCase && (
                          <span
                            className="text-[10px] font-bold text-purple-900 bg-purple-100 border border-purple-300 px-1.5 py-0.5 rounded shadow-2xs flex items-center gap-0.5"
                            title={`สำนวนที่ศาลแยกฟ้อง ${caseItem.severedOrderDate ? `เมื่อ ${formatThaiDate(caseItem.severedOrderDate)}` : ''}`}
                          >
                            <span>✂️</span>
                            <span>ศาลสั่งแยกฟ้อง</span>
                          </span>
                        )}
                        {caseItem.hasPartialDenial && (
                          <span
                            className="text-[10px] font-bold text-purple-900 bg-purple-100 border border-purple-300 px-1.5 py-0.5 rounded shadow-2xs flex items-center gap-0.5"
                            title="คดีมีจำเลยหลายคน: บางคนรับสารภาพ / บางคนปฏิเสธ"
                          >
                            <span>👥</span>
                            <span>จำเลยร่วม/บางคนปฏิเสธ</span>
                          </span>
                        )}
                        {(caseItem.hasPendingSeveredFiling || caseItem.isSeveredFilingCompleted) && (() => {
                          const alertInfo = getSeveredFilingAlertInfo(caseItem);
                          const splitDone = Boolean(caseItem.isSeveredFilingCompleted || caseItem.severedNewBlackCaseNo);
                          return (
                            <>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded shadow-2xs border flex items-center gap-0.5 ${
                                  splitDone
                                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                    : alertInfo.status === 'overdue'
                                    ? 'bg-rose-100 text-rose-900 border-rose-400 animate-pulse'
                                    : alertInfo.status === 'due_today'
                                    ? 'bg-amber-100 text-amber-950 border-amber-300 font-extrabold animate-pulse'
                                    : 'bg-purple-100 text-purple-900 border-purple-300'
                                }`}
                                title={`สถานะแยกฟ้องจำเลยปฏิเสธ (แยกจากสำนวนแรก): ${splitDone ? 'แยกฟ้องเสร็จแล้ว' : formatThaiDate(alertInfo.deadlineDate)}`}
                              >
                                <span>✂️</span>
                                <span>{splitDone ? 'แยกฟ้องเสร็จแล้ว' : alertInfo.alertBadgeText}</span>
                              </span>
                              {!caseItem.isSeveredCase && (
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded shadow-2xs border flex items-center gap-0.5 ${
                                    caseItem.isCompleted
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : 'bg-amber-100 text-amber-950 border-amber-400'
                                  }`}
                                  title="สถานะการคุมอุทธรณ์ของสำนวนแรก (จำเลยที่รับสารภาพ) — แยกขาดจากสถานะแยกฟ้องเสร็จ"
                                >
                                  <span>{caseItem.isCompleted ? '✅' : '⚖️'}</span>
                                  <span>{caseItem.isCompleted ? 'สำนวนแรก: เสร็จสิ้น' : 'สำนวนแรก: ยังคุมอุทธรณ์'}</span>
                                </span>
                              )}
                            </>
                          );
                        })()}
                        {(() => {
                          const mjInfo = getMissingJudgmentAlertInfo(caseItem);
                          if (!mjInfo.isEligible) return null;
                          return (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (onRecordJudgment) onRecordJudgment(caseItem);
                                else if (onEditCase) onEditCase(caseItem);
                              }}
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded shadow-2xs border flex items-center gap-0.5 cursor-pointer transition hover:scale-105 active:scale-95 ${
                                mjInfo.isAlertDue
                                  ? 'bg-amber-100 text-amber-950 border-amber-400 font-extrabold animate-pulse'
                                  : 'bg-amber-50 text-amber-900 border-amber-300'
                              }`}
                              title={`${mjInfo.alertTitle}: ${mjInfo.alertDescription} (คลิกเพื่อลงบันทึกวันพิพากษา)`}
                            >
                              <span>⚖️</span>
                              <span>{mjInfo.badgeLabel}</span>
                            </button>
                          );
                        })()}
                      </div>

                      {/* ข้อมูลเลขคดีเดิม (กรณีเป็นสำนวนแยกฟ้อง) + คลิกไปยังสำนวนเดิมทันที */}
                      {caseItem.isSeveredCase && caseItem.originalBlackCaseNo && (() => {
                        const parentTarget = findLinkedTarget(caseItem, caseItem.severedFromCaseId, caseItem.originalBlackCaseNo);
                        return parentTarget ? (
                          <button
                            type="button"
                            onClick={() => jumpToLinkedCase(parentTarget)}
                            className="text-[10px] text-purple-900 bg-purple-50 hover:bg-purple-200 border border-purple-300 rounded px-1.5 py-0.5 mt-1 font-medium inline-flex items-center gap-1 max-w-[190px] cursor-pointer transition shadow-2xs"
                            title={`คลิกเพื่อไปยังสำนวนเดิม ดำ ${parentTarget.blackCaseNo} ทันที`}
                          >
                            <span className="text-purple-600 font-semibold shrink-0">เดิม:</span>
                            <span className="truncate font-bold">ดำ {caseItem.originalBlackCaseNo}</span>
                            <ExternalLink className="w-2.5 h-2.5 text-purple-700 shrink-0" />
                          </button>
                        ) : (
                          <div className="text-[10px] text-purple-900 bg-purple-50/80 border border-purple-200 rounded px-1.5 py-0.5 mt-1 font-medium truncate max-w-[170px]" title={`ศาลสั่งแยกฟ้องมาจากคดีเดิม: ดำ ${caseItem.originalBlackCaseNo}`}>
                            <span className="text-purple-600 font-semibold">เดิม:</span> ดำ {caseItem.originalBlackCaseNo}
                          </div>
                        );
                      })()}

                      {/* สำนวนที่เชื่อมโยงกัน (Linked Cases Direct Jump & Comparison Modal) */}
                      {(() => {
                        const linked = prebuiltLinkedMap.get(caseItem.id) || [];
                        const searchStatus = searchTerm.trim()
                          ? caseMatchesWithLinkedSearch(caseItem, cases, searchTerm, baseCaseMatcher, prebuiltLinkedMap)
                          : null;

                        return (
                          <div className="mt-1 flex flex-col gap-1">
                            {searchStatus?.isLinkedMatch && searchStatus.matchedViaCases.length > 0 && (
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-purple-900 bg-purple-100 border border-purple-300 rounded px-1.5 py-0.5 shadow-2xs w-fit"
                                title={`พบสำนวนนี้เพราะเชื่อมโยงกับสำนวน ${searchStatus.matchedViaCases.map((m) => `ดำ ${m.blackCaseNo}`).join(', ')} ที่ตรงกับคำค้นหา`}
                              >
                                <span>🔗</span>
                                <span>พบจากเชื่อมโยง: ดำ {searchStatus.matchedViaCases[0].blackCaseNo}</span>
                              </span>
                            )}

                            {linked.length > 0 && (
                              <div className="flex items-center gap-1 flex-wrap">
                                {linked.slice(0, 2).map((linkedItem) => (
                                  <button
                                    key={linkedItem.id}
                                    type="button"
                                    onClick={() => jumpToLinkedCase(linkedItem)}
                                    className="inline-flex items-center gap-1 text-[10px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded px-1.5 py-0.5 transition cursor-pointer shadow-2xs active:scale-95"
                                    title={`คลิกเพื่อไปยังสำนวนที่เชื่อมโยง ดำ ${linkedItem.blackCaseNo} ทันที`}
                                  >
                                    <Link2 className="w-2.5 h-2.5" />
                                    <span>ไปยัง ดำ {linkedItem.blackCaseNo}</span>
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => setSelectedLinkedModalData({ current: caseItem, linked })}
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-purple-800 bg-purple-50 hover:bg-purple-100 border border-purple-300 rounded px-1.5 py-0.5 transition cursor-pointer text-left w-fit shadow-2xs"
                                  title={`คลิกเพื่อดูและเปรียบเทียบสำนวนที่เชื่อมโยงกัน (${linked.length} สำนวน)`}
                                >
                                  <span>เทียบ ({linked.length})</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </td>

                    {/* Court & Parties */}
                    <td className="py-2 px-2 max-w-[220px]">
                      <div className="font-medium text-slate-800 truncate" title={caseItem.court}>
                        📍 {caseItem.court}
                      </div>
                      <div className="text-slate-500 truncate text-[11px]" title={`โจทก์: ${caseItem.plaintiff}`}>
                        จ: {caseItem.plaintiff}
                      </div>
                      <div className="mt-0.5">
                        <span
                          className="inline-flex items-center gap-1.5 bg-white/95 border border-amber-300 text-slate-950 px-2 py-0.5 rounded font-['Prompt'] text-xs font-bold shadow-2xs max-w-full"
                          title={`จำเลย: ${caseItem.defendant}`}
                        >
                          <span className="text-amber-800 font-extrabold text-[11px] shrink-0">👤 จำเลย:</span>
                          <span className="truncate">{caseItem.defendant}</span>
                        </span>
                      </div>

                      {/* ข้อมูลจำเลยรับสารภาพ & ปฏิเสธแยกฟ้อง (กรณีจำเลยหลายคน) */}
                      {caseItem.hasPartialDenial && (
                        <div className="mt-1 space-y-0.5 text-[10px] bg-purple-50/70 p-1.5 rounded-lg border border-purple-200">
                          {caseItem.confessedDefendants && (
                            <div className="flex items-center gap-1 text-yellow-900" title={`จำเลยที่รับสารภาพ: ${caseItem.confessedDefendants}`}>
                              <span className="font-semibold shrink-0">🟡 รับ:</span>
                              <span className="truncate">{caseItem.confessedDefendants}</span>
                            </div>
                          )}
                          {caseItem.deniedDefendants && (
                            <div className="flex items-center gap-1 text-orange-950 font-bold" title={`จำเลยที่ปฏิเสธ (ศาลสั่งแยกฟ้อง): ${caseItem.deniedDefendants}`}>
                              <span className="shrink-0">🟠 ปฏิเสธ (สั่งแยกฟ้อง):</span>
                              <span className="truncate">{caseItem.deniedDefendants}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* แสดงอัยการเจ้าของสำนวน (เด่นชัด ชัดเจน) และ อัยการเวรชี้ (ไม่แย่งจุดสนใจ) แยกบทบาทชัดเจน */}
                      <div className="mt-1 space-y-1">
                        {caseItem.responsiblePerson && caseItem.responsiblePerson !== 'ผู้ดูแลสำนวน' && (
                          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-950 bg-indigo-50/90 border border-indigo-200 px-1.5 py-0.5 rounded-md shadow-2xs max-w-full" title={`อัยการเจ้าของสำนวน: ${caseItem.responsiblePerson}`}>
                            <span className="text-indigo-700 font-bold shrink-0">👔 อัยการเจ้าของสำนวน:</span>
                            <span className="text-indigo-950 font-bold truncate">{caseItem.responsiblePerson}</span>
                          </div>
                        )}
                        {caseItem.prosecutorName && (
                          <div className="flex items-center gap-1 text-[10px] text-slate-600 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded max-w-full" title={`อัยการเวรชี้: ${caseItem.prosecutorName}`}>
                            <span className="text-slate-500 font-medium shrink-0">⚖️ อัยการเวรชี้:</span>
                            <span className="text-slate-700 truncate">{caseItem.prosecutorName}</span>
                          </div>
                        )}
                        {caseItem.isSubmittedToDuty && (
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-900 bg-blue-100 border border-blue-300 px-2 py-0.5 rounded-md shadow-2xs max-w-full">
                            <Send className="w-3 h-3 text-blue-700 shrink-0" />
                            <span className="truncate">📤 สำนวนนี้เสนอเวรชี้แล้ว{caseItem.submittedToDutyOfficer ? `: ${caseItem.submittedToDutyOfficer}` : ''}</span>
                            {caseItem.submittedToDutyDate && (
                              <span className="text-[10px] text-blue-700 font-normal shrink-0">({formatThaiDate(caseItem.submittedToDutyDate, { short: true })})</span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Court Appointment Badge (คดีที่จำเลยรับสารภาพจะไม่แสดงนัดคุ้มครองสิทธิ) */}
                      {(() => {
                        const isConfessed = isCaseConfessed(caseItem);

                        const showAppt =
                          caseItem.appointmentType &&
                          caseItem.appointmentType !== 'none' &&
                          !(isConfessed && caseItem.appointmentType === 'rights_protection');

                        const filteredSubsequent = (caseItem.subsequentAppointments || []).filter(
                          (appt: CaseAppointment) => !(isConfessed && appt.type === 'rights_protection')
                        );

                        if (!showAppt && filteredSubsequent.length === 0) return null;

                        return (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {showAppt && (
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getAppointmentBadgeStyle(caseItem.appointmentType!).bg} ${getAppointmentBadgeStyle(caseItem.appointmentType!).text} ${getAppointmentBadgeStyle(caseItem.appointmentType!).border}`}
                                title={caseItem.appointmentNotes || undefined}
                              >
                                <span>{getAppointmentBadgeStyle(caseItem.appointmentType!).icon}</span>
                                <span>{getAppointmentLabel(caseItem.appointmentType!, caseItem.appointmentTypeName)}</span>
                                {caseItem.appointmentDate && (
                                  <span className="font-bold">: {formatThaiDate(caseItem.appointmentDate)}</span>
                                )}
                              </span>
                            )}

                            {filteredSubsequent.map((appt: CaseAppointment, aIdx: number) => (
                              <span
                                key={appt.id || aIdx}
                                className="inline-flex items-center gap-1 text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200"
                                title={appt.notes || undefined}
                              >
                                <span>นัดถัดไป ({aIdx + 2}): {getAppointmentLabel(appt.type, appt.typeName)} {formatThaiDate(appt.date)}</span>
                              </span>
                            ))}
                          </div>
                        );
                      })()}

                      {/* หมายเหตุสำนวน (เรืองแสงเด่นชัด) */}
                      {caseItem.notes && (
                        <div className="mt-1.5">
                          <CaseNoteHighlight notes={caseItem.notes} compact />
                        </div>
                      )}
                    </td>

                    {/* Judgment Date */}
                    <td className="py-2 px-2 max-w-[210px]">
                      {isJudgmentRecorded(caseItem) ? (
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-900 bg-emerald-100/90 px-2 py-0.5 rounded border border-emerald-300 shadow-2xs">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span>⚖️ {formatThaiDate(caseItem.judgmentDate!, { short: true })}</span>
                            </span>
                            <CaseStatusBadge caseItem={caseItem} size="xs" />
                            {canEdit && onRecordJudgment && (
                              <button
                                type="button"
                                onClick={() => onRecordJudgment(caseItem)}
                                className="text-amber-700 hover:text-amber-900 hover:bg-amber-100 p-0.5 rounded transition cursor-pointer"
                                title="คลิกเพื่อดูหรือแก้ไขคำพิพากษา"
                              >
                                <Scale className="w-3.5 h-3.5 text-amber-600 hover:text-amber-800" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await copyTextToClipboard(formatJudgmentForClipboard(caseItem));
                                if (ok && onToast) onToast(`คัดลอกคำพิพากษาคดีดำ ${caseItem.blackCaseNo} แล้ว`);
                              }}
                              className="text-amber-700 hover:text-amber-900 hover:bg-amber-100/80 p-0.5 rounded transition cursor-pointer"
                              title="คลิกเพื่อคัดลอกคำพิพากษา เพื่อนำไปวางในระบบอื่นของสำนักงาน"
                            >
                              <Copy className="w-3.5 h-3.5 text-amber-600 hover:text-amber-800" />
                            </button>
                          </div>
                          {caseItem.judgmentOutcome && (
                            <div className="text-[10px] text-slate-600 truncate max-w-[130px] font-medium" title={caseItem.judgmentOutcome}>
                              {caseItem.judgmentOutcome}
                            </div>
                          )}
                          {caseItem.judgmentPhotoUrl ? (
                            <button
                              type="button"
                              onClick={() => onOpenJudgmentRecheck && onOpenJudgmentRecheck(caseItem)}
                              className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded px-1.5 py-0.5 transition cursor-pointer"
                              title="คลิกเพื่อตรวจทานข้อความเทียบกับภาพแคปหน้าจอคำพิพากษา"
                            >
                              <ImageIcon className="w-3 h-3 text-emerald-600" />
                              <span>{caseItem.judgmentVerified ? '✓ ตรวจทานเทียบภาพแล้ว' : '📸 มีภาพแคป (ตรวจทาน)'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenJudgmentRecheck ? onOpenJudgmentRecheck(caseItem) : (onRecordJudgment && onRecordJudgment(caseItem))}
                              className="mt-0.5 inline-flex items-center gap-1 text-[9px] text-slate-400 hover:text-amber-700 transition cursor-pointer"
                              title="คลิกเพื่อวางภาพแคปหน้าจอคำพิพากษาสำหรับตรวจทาน"
                            >
                              <ImageIcon className="w-2.5 h-2.5" />
                              <span>วางภาพแคปตรวจทาน</span>
                            </button>
                          )}
                        </div>
                      ) : isCaseUnspecifiedStage(caseItem) ? (
                        (() => {
                          const unspecifiedAlert = getUnspecifiedStageAlertInfo(caseItem);
                          return (
                            <div className="space-y-1.5">
                              <div>
                                <span className="text-[11px] font-bold text-rose-950 bg-rose-100 border border-rose-300 px-2 py-0.5 rounded-md inline-flex items-center gap-1 shadow-2xs">
                                  <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                                  <span>🚨 ยังไม่เลือกสถานะสำนวน</span>
                                </span>
                                <span className="text-[10px] text-rose-700 block mt-0.5 font-medium">
                                  คุมสำนวนที่จะฟ้องในวันไว้ก่อน
                                </span>
                              </div>

                              {/* ป้ายเตือนทุก 5 วัน ให้ตรวจสอบว่ามีจำเลยให้การอย่างไร สถานะไหน */}
                              <div className="space-y-0.5">
                                {unspecifiedAlert.isAlertDue ? (
                                  <div className="inline-flex items-center gap-1 bg-rose-600 text-white font-bold px-2 py-0.5 rounded text-[10px] shadow-2xs animate-pulse">
                                    <span>🔔 เตือนรอบที่ {unspecifiedAlert.cycle} (ครบ {unspecifiedAlert.daysElapsed} วัน)</span>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-1 bg-rose-50 text-rose-800 border border-rose-200 font-medium px-1.5 py-0.5 rounded text-[10px]">
                                    <span>⏱️ ฟ้องมา {unspecifiedAlert.daysElapsed} วัน (เตือนในอีก {unspecifiedAlert.daysUntilNextAlert} วัน)</span>
                                  </div>
                                )}
                                <span className="text-[9.5px] text-rose-900 block font-semibold leading-tight">
                                  👉 ตรวจสอบว่าจำเลยให้การอย่างไร สถานะไหน
                                </span>
                              </div>

                              {canEdit && (onQuickChangePleaStatus || onQuickChangeRequisitionStatus) && !isCompleted && (
                                <div className="flex items-center gap-1 pt-1 mt-1 border-t border-rose-200 flex-wrap">
                                  <span className="text-[9px] text-rose-950 font-bold">เลือกสถานะ:</span>
                                  <button
                                    type="button"
                                    onClick={() => onQuickChangePleaStatus ? onQuickChangePleaStatus(caseItem, 'confessed') : onQuickChangeRequisitionStatus?.(caseItem, 'confessed')}
                                    className="text-[9px] font-bold px-1.5 py-0.5 rounded transition cursor-pointer active:scale-95 flex items-center gap-0.5 bg-yellow-200 hover:bg-yellow-300 text-yellow-950 border border-yellow-400"
                                    title="เลือกเป็นจำเลยรับสารภาพ (แถวสีเหลือง)"
                                  >
                                    <span>🟡 รับสารภาพ</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onQuickChangePleaStatus ? onQuickChangePleaStatus(caseItem, 'denied') : onQuickChangeRequisitionStatus?.(caseItem, 'denied')}
                                    className="text-[9px] font-bold px-1.5 py-0.5 rounded transition cursor-pointer active:scale-95 flex items-center gap-0.5 bg-orange-200 hover:bg-orange-300 text-orange-950 border border-orange-400"
                                    title="เลือกเป็นจำเลยปฏิเสธ (แถวสีส้ม)"
                                  >
                                    <span>🟠 ปฏิเสธ</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onQuickChangePleaStatus?.(caseItem, 'requisition')}
                                    className="text-[9px] font-bold px-1.5 py-0.5 rounded transition cursor-pointer active:scale-95 flex items-center gap-0.5 bg-emerald-200 hover:bg-emerald-300 text-emerald-950 border border-emerald-400"
                                    title="เลือกเป็นสำนวนเบิกฟ้อง (แถวสีเขียว)"
                                  >
                                    <span>🟢 เบิกฟ้อง</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onQuickChangePleaStatus?.(caseItem, 'pending')}
                                    className="text-[9px] font-bold px-1.5 py-0.5 rounded transition cursor-pointer active:scale-95 flex items-center gap-0.5 bg-sky-200 hover:bg-sky-300 text-sky-950 border border-sky-400"
                                    title="เลือกเป็นมีนัดอื่นๆ / ยังไม่ทราบคำให้การ (แถวสีฟ้า)"
                                  >
                                    <span>🔵 นัดอื่นๆ</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })()
                      ) : (
                        <div className="space-y-1">
                          {(caseItem.isRequisitionCase || caseItem.appointmentType === 'requisition') ? (
                            (() => {
                              const reqAlert = getRequisitionAlertInfo(caseItem);
                              return (
                                <div className="space-y-1">
                                  {reqAlert.isAlertDue ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-950 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md shadow-2xs animate-pulse">
                                      🔔 เตือนรอบที่ {reqAlert.cycle} (รอ {reqAlert.daysElapsed} วัน)
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold text-emerald-950 bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 rounded block">
                                      🚚 เบิกฟ้อง (รอ {reqAlert.daysElapsed} วัน • เตือนในอีก {reqAlert.daysUntilNextAlert} วัน)
                                    </span>
                                  )}
                                </div>
                              );
                            })()
                          ) : isCaseConfessed(caseItem) || caseItem.defendantPlea === 'confessed' ? (
                            <span className="text-[10px] font-bold text-yellow-950 bg-yellow-100 border border-yellow-300 px-1.5 py-0.5 rounded block shadow-2xs">
                              🟡 จำเลยรับสารภาพ (ยังไม่กรอกคำพิพากษา)
                            </span>
                          ) : isCaseDenied(caseItem) || caseItem.defendantPlea === 'denied' ? (
                            <span className="text-[10px] font-bold text-orange-950 bg-orange-100 border border-orange-300 px-1.5 py-0.5 rounded block shadow-2xs">
                              🟠 จำเลยให้การปฏิเสธ (คุ้มครองสิทธิ/มีนัดต่อ)
                            </span>
                          ) : caseItem.defendantPlea === 'pending' ? (
                            <span className="text-[10px] font-medium text-sky-950 bg-sky-100 border border-sky-300 px-1.5 py-0.5 rounded block">
                              🔵 รอนัดพิจารณา (ยังไม่ทราบคำให้การ)
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-600 bg-slate-100 border border-slate-300 px-1.5 py-0.5 rounded block">
                              ยังไม่มีคำพิพากษา
                            </span>
                          )}

                          {/* Quick Plea Adjustment (ปรับคำให้การจำเลย พร้อมปรับสีแถวสำนวนทันที) */}
                          {canEdit && (onQuickChangePleaStatus || onQuickChangeRequisitionStatus) && !isCompleted && (
                            <div className="flex items-center gap-1 pt-1 mt-0.5 border-t border-slate-300/60 flex-wrap">
                              <span className="text-[9px] text-slate-600 font-bold">ปรับคำให้การ:</span>
                              <button
                                type="button"
                                onClick={() => onQuickChangePleaStatus ? onQuickChangePleaStatus(caseItem, 'confessed') : onQuickChangeRequisitionStatus?.(caseItem, 'confessed')}
                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded transition cursor-pointer active:scale-95 flex items-center gap-0.5 ${
                                  (tableStyle.colorName === 'yellow' || caseItem.defendantPlea === 'confessed')
                                    ? 'bg-yellow-400 text-yellow-950 border border-yellow-500 ring-1 ring-yellow-400 font-bold'
                                    : 'bg-yellow-100 hover:bg-yellow-200 text-yellow-900 border border-yellow-300'
                                }`}
                                title="เปลี่ยนเป็นจำเลยรับสารภาพ (แถวสีเหลือง)"
                              >
                                <span>🟡 รับสารภาพ</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onQuickChangePleaStatus ? onQuickChangePleaStatus(caseItem, 'denied') : onQuickChangeRequisitionStatus?.(caseItem, 'denied')}
                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded transition cursor-pointer active:scale-95 flex items-center gap-0.5 ${
                                  (tableStyle.colorName === 'orange' || caseItem.defendantPlea === 'denied')
                                    ? 'bg-orange-400 text-orange-950 border border-orange-500 ring-1 ring-orange-400 font-bold'
                                    : 'bg-orange-100 hover:bg-orange-200 text-orange-900 border border-orange-300'
                                }`}
                                title="เปลี่ยนเป็นจำเลยปฏิเสธ (แถวสีส้ม)"
                              >
                                <span>🟠 ปฏิเสธ</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onQuickChangePleaStatus?.(caseItem, 'requisition')}
                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded transition cursor-pointer active:scale-95 flex items-center gap-0.5 ${
                                  (tableStyle.colorName === 'emerald' || caseItem.isRequisitionCase)
                                    ? 'bg-emerald-400 text-emerald-950 border border-emerald-500 ring-1 ring-emerald-400 font-bold'
                                    : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300'
                                }`}
                                title="เปลี่ยนเป็นสำนวนเบิกฟ้อง (แถวสีเขียว)"
                              >
                                <span>🟢 เบิกฟ้อง</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onQuickChangePleaStatus?.(caseItem, 'pending')}
                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded transition cursor-pointer active:scale-95 flex items-center gap-0.5 ${
                                  (tableStyle.colorName === 'sky' && !caseItem.isRequisitionCase && caseItem.appointmentType !== 'requisition')
                                    ? 'bg-sky-400 text-sky-950 border border-sky-500 ring-1 ring-sky-400 font-bold'
                                    : 'bg-sky-100 hover:bg-sky-200 text-sky-900 border border-sky-300'
                                }`}
                                title="เปลี่ยนเป็นมีนัดอื่นๆ / ยังไม่ทราบคำให้การ (แถวสีฟ้า)"
                              >
                                <span>🔵 นัดอื่นๆ</span>
                              </button>
                            </div>
                          )}
                          {canEdit && onRecordJudgment && shouldAlertMissingJudgment(caseItem) && (
                            <button
                              type="button"
                              onClick={() => onRecordJudgment(caseItem)}
                              className="mt-1 text-[11px] font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 px-2 py-0.5 rounded-lg flex items-center gap-1 transition shadow-2xs cursor-pointer active:scale-95"
                              title="จำเลยรับสารภาพ คลิกเพื่อกรอกคำพิพากษาและเริ่มคุมอุทธรณ์ 1 เดือน"
                            >
                              <Scale className="w-3 h-3 text-amber-700" />
                              <span>+ กรอกคำพิพากษา (รับสารภาพ)</span>
                            </button>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Appeal Deadline (1 month) */}
                    <td className="py-2 px-1.5 whitespace-nowrap">
                      {isCaseTemporarilyDischarged(caseItem) ? (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-800 bg-slate-200 border border-slate-400 px-2 py-0.5 rounded-md shadow-2xs">
                            <span>⏸️ จำหน่ายคดีชั่วคราว</span>
                          </span>
                          <span className="text-[10px] text-slate-500 block">
                            (ไม่ต้องคุมอุทธรณ์ระหว่างหลบหนี)
                          </span>
                          {caseItem.arrestWarrantNo && (
                            <span className="text-[10px] text-slate-600 block font-medium">
                              หมายจับ: {caseItem.arrestWarrantNo}
                            </span>
                          )}
                        </div>
                      ) : caseItem.appealDeadline || caseItem.extendedDeadline ? (
                        <div
                          onClick={() => !isCompleted && onExtendDeadline(caseItem)}
                          className={`group inline-block text-left rounded-lg p-1.5 -m-1.5 transition ${
                            !isCompleted
                              ? 'cursor-pointer hover:bg-amber-50/80 hover:ring-1 hover:ring-amber-300'
                              : ''
                          }`}
                          title={
                            !isCompleted
                              ? caseItem.extendedDeadline
                                ? 'คลิกเพื่อแก้ไขวันขยายเวลา หรือขอขยายเวลาเพิ่ม'
                                : 'คลิกเพื่อขอขยายระยะเวลาอุทธรณ์'
                              : undefined
                          }
                        >
                          <div className="flex items-center gap-1.5">
                            <div className={`font-bold ${isCompleted ? 'text-slate-500' : 'text-rose-700'}`}>
                              {formatThaiDate(caseItem.extendedDeadline || caseItem.appealDeadline)}
                            </div>
                            {!isCompleted && (
                              <Edit2 className="w-3 h-3 text-slate-300 group-hover:text-amber-600 transition" />
                            )}
                          </div>
                          {caseItem.extendedDeadline ? (
                            <span className="inline-flex items-center gap-1 text-[10px] text-amber-800 font-bold bg-amber-50 border border-amber-300 px-1.5 py-0.5 rounded shadow-2xs group-hover:bg-amber-100 mt-0.5">
                              <span>ขยายครั้งที่ {caseItem.extensionCount || 1}</span>
                              <span className="text-[9px] text-amber-600 underline font-normal">(แก้ไข)</span>
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 block mt-0.5">1 เดือนนับแต่พิพากษา</span>
                          )}
                        </div>
                      ) : (
                        <div>
                          <span className="text-xs text-slate-500 font-medium">รอนัดคำพิพากษา</span>
                          <span className="text-[10px] text-slate-400 block">ยังไม่เริ่มนับระยะเวลา</span>
                        </div>
                      )}
                    </td>

                    {/* Urgency / Status Badge */}
                    <td className="py-2 px-1.5">
                      <div className="space-y-1">
                        <div>
                          <CaseStatusBadge caseItem={caseItem} size="xs" />
                        </div>
                        {isCaseTemporarilyDischarged(caseItem) ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-800 bg-slate-100 border border-slate-300 px-2.5 py-1 rounded-full">
                              <span>⏸️ พักการคุมอุทธรณ์</span>
                            </span>
                            <div className="text-[10px] text-slate-500">
                              {caseItem.temporaryDischargeDate ? `จำหน่ายชั่วคราว: ${formatThaiDate(caseItem.temporaryDischargeDate, { short: true })}` : 'จำเลยหลบหนี'}
                            </div>
                            {canEdit && onToggleTemporaryDischarge && (
                              <button
                                type="button"
                                onClick={() => onToggleTemporaryDischarge(caseItem, false)}
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 px-2 py-0.5 rounded-md shadow-2xs transition cursor-pointer active:scale-95"
                                title="คลิกเมื่อจับกุมตัวจำเลยได้แล้ว เพื่อกลับมาคุมอุทธรณ์ตามปกติเหมือนเดิมทันที"
                              >
                                <span>🟢 จับตัวได้แล้ว / คุมอุทธรณ์ต่อ</span>
                              </button>
                            )}
                          </div>
                        ) : isCompleted ? (
                        <div className="space-y-0.5">
                          {isKunchartCompletedPendingNoAppealAlert(caseItem) ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-900 bg-purple-100 border border-purple-300 px-2 py-0.5 rounded-full animate-pulse shadow-2xs">
                              <AlertTriangle className="w-3 h-3 text-purple-700" />
                              <span>อ.กุลชาติ: เตือนก่อนครบ 5 วัน (รอไม่อุทธรณ์)</span>
                            </span>
                          ) : isKunchartCase(caseItem) && caseItem.isNoAppealConfirmed ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>อ.กุลชาติ: ยืนยันไม่อุทธรณ์แล้ว</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              เสร็จสิ้น (ไม่แจ้งเตือน)
                            </span>
                          )}
                          {caseItem.completedDate && (
                            <div className="text-[10px] text-slate-400">
                              เมื่อ {formatThaiDate(caseItem.completedDate)}
                            </div>
                          )}
                        </div>
                      ) : urgency === 'pending_trial' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-full">
                          <Calendar className="w-3 h-3 text-indigo-600" />
                          <span>อยู่ระหว่างนัดพิจารณา</span>
                        </span>
                      ) : urgency === 'overdue' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-100 border border-rose-300 px-2.5 py-1 rounded-full animate-pulse">
                          <AlertTriangle className="w-3 h-3" />
                          ขาดอุทธรณ์แล้ว ({Math.abs(daysLeft)} วัน)
                        </span>
                      ) : urgency === 'critical' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-full">
                          <Clock className="w-3 h-3 text-amber-600" />
                          เตือนด่วน: เหลืออีก {daysLeft} วัน
                        </span>
                      ) : urgency === 'warning' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-yellow-800 bg-yellow-100 border border-yellow-200 px-2 py-0.5 rounded-full">
                          <Clock className="w-3 h-3 text-yellow-600" />
                          เหลืออีก {daysLeft} วัน
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                          <Clock className="w-3 h-3 text-slate-400" />
                          เหลืออีก {daysLeft} วัน
                        </span>
                      )}

                      {caseItem.isSubmittedToDuty && (
                        <div className="mt-1">
                          <span
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-950 bg-blue-100 border border-blue-300 px-2 py-0.5 rounded-full shadow-2xs"
                            title={`สำนวนนี้เสนอเวรชี้แล้ว: ${caseItem.submittedToDutyOfficer || 'ระบุแล้ว'} (ยังคุมอุทธรณ์อยู่จนกว่าจะกดเสร็จสิ้น)`}
                          >
                            <Send className="w-2.5 h-2.5 text-blue-700" />
                            <span>เสนอเวรชี้แล้ว{caseItem.submittedToDutyOfficer ? `: ${caseItem.submittedToDutyOfficer}` : ''}</span>
                          </span>
                        </div>
                      )}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-2 px-1.5 text-center">
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        {canEdit ? (
                          <>
                            {/* Tier 1: Primary Action Buttons */}
                            <div className="flex items-center justify-center gap-1 flex-wrap">
                              {/* กรอกคำพิพากษา / แก้ไขคำพิพากษา */}
                              {onRecordJudgment && (
                                <button
                                  onClick={() => onRecordJudgment(caseItem)}
                                  className={`text-[10.5px] py-0.5 px-2 rounded-md flex items-center gap-1 transition font-bold cursor-pointer active:scale-95 shrink-0 ${
                                    isJudgmentRecorded(caseItem)
                                      ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs'
                                      : shouldAlertMissingJudgment(caseItem)
                                      ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs'
                                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                                  }`}
                                  title={
                                    isJudgmentRecorded(caseItem)
                                      ? `คำพิพากษาเมื่อ ${formatThaiDate(caseItem.judgmentDate || '')} - คลิกเพื่อแก้ไขคำพิพากษา`
                                      : shouldAlertMissingJudgment(caseItem)
                                      ? 'จำเลยรับสารภาพ กรอกคำพิพากษาเพื่อเริ่มคุมระยะเวลาอุทธรณ์ 1 เดือน'
                                      : 'กรอกคำพิพากษา (เมื่อศาลมีคำตัดสิน)'
                                  }
                                >
                                  <Scale className={`w-3 h-3 ${isJudgmentRecorded(caseItem) ? 'text-amber-800' : shouldAlertMissingJudgment(caseItem) ? 'text-white' : 'text-slate-500'}`} />
                                  <span>{isJudgmentRecorded(caseItem) ? 'แก้พิพากษา' : shouldAlertMissingJudgment(caseItem) ? '+ พิพากษา' : 'กรอกพิพากษา'}</span>
                                </button>
                              )}

                              {!isCompleted ? (
                                <button
                                  onClick={() => onMarkComplete(caseItem)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[10.5px] py-0.5 px-2 rounded-md flex items-center gap-1 transition shadow-xs cursor-pointer active:scale-95 shrink-0"
                                  title="กรอกวันที่เสร็จสิ้นสำนวน (ยื่นอุทธรณ์/ยุติ)"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>+ วันเสร็จ</span>
                                </button>
                              ) : (
                                <>
                                  <button
                                    onClick={() => onMarkComplete(caseItem)}
                                    className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-semibold text-[10.5px] py-0.5 px-2 rounded-md transition cursor-pointer flex items-center gap-1 shadow-2xs shrink-0"
                                    title="แก้ไขวันที่เสร็จสิ้น หรือเปลี่ยนสถานะ"
                                  >
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                    <span>{caseItem.completedDate ? `แก้วันเสร็จ (${formatThaiDate(caseItem.completedDate, { short: true })})` : 'แก้วันเสร็จ'}</span>
                                  </button>

                                  {/* ปุ่มยืนยันไม่อุทธรณ์ เฉพาะกรณีเจ้าของสำนวนเป็น อ.กุลชาติ */}
                                  {isKunchartCase(caseItem) && !caseItem.isNoAppealConfirmed && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (window.confirm(`ยืนยันว่าสำนวน ${caseItem.blackCaseNo} ไม่อุทธรณ์แล้วใช่หรือไม่?\n\nเมื่อยืนยันแล้ว ระบบจะหยุดการแจ้งเตือนสำหรับสำนวนนี้ (เฉพาะ อ.กุลชาติ)`)) {
                                          onConfirmNoAppeal?.(caseItem.id);
                                        }
                                      }}
                                      className="bg-purple-700 hover:bg-purple-800 text-white font-bold text-[10.5px] py-0.5 px-2 rounded-md transition shadow-xs cursor-pointer flex items-center gap-1 active:scale-95 animate-pulse shrink-0"
                                      title="กดยืนยันว่าสำนวนไม่อุทธรณ์แล้ว เพื่อหยุดการเตือน (เฉพาะ อ.กุลชาติ)"
                                    >
                                      <CheckCircle2 className="w-3 h-3 text-purple-200" />
                                      <span>✓ ไม่อุทธรณ์</span>
                                    </button>
                                  )}
                                </>
                              )}

                              {!isCompleted && (
                                <button
                                  onClick={() => onExtendDeadline(caseItem)}
                                  className={`text-[10.5px] py-0.5 px-2 rounded-md transition font-medium cursor-pointer shrink-0 ${
                                    caseItem.extendedDeadline
                                      ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-semibold shadow-2xs'
                                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                                  }`}
                                  title={
                                    caseItem.extendedDeadline
                                      ? 'แก้ไขวันขยายเวลาที่กรอกไว้ หรือขอขยายเวลาเพิ่ม'
                                      : 'ขอขยายเวลาอุทธรณ์'
                                  }
                                >
                                  {caseItem.extendedDeadline ? 'แก้ขยาย' : 'ขยาย'}
                                </button>
                              )}
                            </div>

                            {/* Tier 2: Secondary Quick Tool Icons */}
                            <div className="flex items-center justify-center gap-0.5 flex-wrap">
                              {onOpenSubmitToDuty && (
                                <button
                                  onClick={() => onOpenSubmitToDuty(caseItem)}
                                  className={`p-1 rounded-md transition cursor-pointer shrink-0 ${
                                    caseItem.isSubmittedToDuty
                                      ? 'bg-blue-100 hover:bg-blue-200 text-blue-950 border border-blue-300 shadow-2xs'
                                      : 'text-blue-600 hover:bg-blue-50'
                                  }`}
                                  title={
                                    caseItem.isSubmittedToDuty
                                      ? `สำนวนนี้เสนอเวรชี้แล้ว: ${caseItem.submittedToDutyOfficer || 'ระบุแล้ว'} (คลิกเพื่อแก้ไข/ยกเลิก)`
                                      : 'คลิกเพื่อเสนอเวรชี้ทันที'
                                  }
                                >
                                  <Send className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {onOpenJudgmentDoc && (
                                <button
                                  onClick={() => onOpenJudgmentDoc(caseItem)}
                                  className={`p-1 rounded-md transition cursor-pointer shrink-0 ${
                                    caseItem.googleDocUrl
                                      ? 'text-blue-600 bg-blue-50 hover:bg-blue-100'
                                      : 'text-slate-500 hover:text-blue-700 hover:bg-slate-100'
                                  }`}
                                  title={caseItem.googleDocUrl ? 'เปิด/แก้ไขคำพิพากษาใน Google Docs' : 'กรอกคำพิพากษาลง Google Docs'}
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {onOpenAppointmentModal && (() => {
                                const isConfessed = isCaseConfessed(caseItem);
                                const hasActiveAppt =
                                  caseItem.appointmentType &&
                                  caseItem.appointmentType !== 'none' &&
                                  !(isConfessed && caseItem.appointmentType === 'rights_protection');

                                return (
                                  <button
                                    onClick={() => onOpenAppointmentModal(caseItem)}
                                    className={`p-1 rounded-md transition cursor-pointer shrink-0 ${
                                      hasActiveAppt
                                        ? 'text-indigo-700 bg-indigo-50 hover:bg-indigo-100 ring-1 ring-indigo-200'
                                        : 'text-slate-500 hover:text-indigo-700 hover:bg-indigo-50'
                                    }`}
                                    title={
                                      hasActiveAppt
                                        ? `นัดศาล: ${getAppointmentLabel(caseItem.appointmentType, caseItem.appointmentTypeName)} (${caseItem.appointmentDate ? formatThaiDate(caseItem.appointmentDate) : '-'}) - คลิกเพื่อแก้ไข`
                                        : 'ระบุขั้นตอนนัดของศาล (สืบเสาะ, นัดฟังคำพิพากษา หรืออื่นๆ)'
                                    }
                                  >
                                    <Clock className="w-3.5 h-3.5" />
                                  </button>
                                );
                              })()}

                              {onSyncCalendar && (
                                <button
                                  onClick={() => onSyncCalendar(caseItem)}
                                  className="p-1 text-blue-600 hover:bg-blue-50 rounded-md transition cursor-pointer shrink-0"
                                  title="บันทึกเตือนลง Google Calendar"
                                >
                                  <Calendar className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {onSendEmailAlert && (
                                <button
                                  onClick={() => onSendEmailAlert(caseItem)}
                                  className="p-1 text-rose-600 hover:bg-rose-50 rounded-md transition cursor-pointer shrink-0"
                                  title="ส่งอีเมลแจ้งเตือนคดีนี้ไปยัง Gmail"
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {/* Copy Case Details & Judgment Dropdown */}
                              <CopyCaseDropdown
                                caseItem={caseItem}
                                onToast={onToast}
                                onOpenFileLabel={onOpenFileLabel}
                                onOpenCourtPetition={onOpenCourtPetition}
                                onOpenWordTemplateExport={onOpenWordTemplateExport}
                              />

                              {onOpenWordTemplateExport && (
                                <button
                                  type="button"
                                  onClick={() => onOpenWordTemplateExport(caseItem)}
                                  className="px-2 py-0.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 font-bold text-[10.5px] rounded-md transition flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
                                  title="นำข้อมูลสำนวนนี้กรอกลงแม่แบบ Word (.docx) เพื่อพิมพ์คำร้อง/เอกสาร"
                                >
                                  <FileText className="w-3 h-3 text-blue-700" />
                                  <span>ฟอร์มคำร้องต่างๆ</span>
                                </button>
                              )}

                              {onEditCase && (
                                <button
                                  onClick={() => onEditCase(caseItem)}
                                  className="p-1 text-amber-700 hover:text-amber-900 hover:bg-amber-50 rounded-md transition cursor-pointer shrink-0"
                                  title="แก้ไข / เพิ่มเติมข้อมูลสำนวนคดี"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {onOpenCaseRevisions && (
                                <button
                                  onClick={() => onOpenCaseRevisions(caseItem.id, caseItem.blackCaseNo)}
                                  className="p-1 text-amber-700 hover:text-amber-900 hover:bg-amber-50 rounded-md transition cursor-pointer shrink-0"
                                  title={`ย้อนกลับข้อมูลที่กรอกไปแล้ว / ดูประวัติการแก้ไขของสำนวน ${caseItem.blackCaseNo}`}
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {onOpenActivityLog && (
                                <button
                                  onClick={() => onOpenActivityLog(caseItem.blackCaseNo)}
                                  className="p-1 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-md transition cursor-pointer shrink-0"
                                  title={`เปิดดูบันทึกประวัติการทำงาน (เฉพาะผู้ดูแลระบบ) ของสำนวน ${caseItem.blackCaseNo}`}
                                >
                                  <History className="w-3.5 h-3.5" />
                                </button>
                              )}

                              <button
                                onClick={() => onDeleteCase(caseItem.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition cursor-pointer shrink-0"
                                title="ลบสำนวน"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="flex flex-col items-center justify-center gap-1">
                            <div className="flex items-center justify-center gap-1 flex-wrap">
                              {/* สิทธิ์เจ้าหน้าที่คุมอุทธรณ์: สามารถกดได้แค่เสร็จสิ้น */}
                              {canComplete && onMarkComplete && (
                                <>
                                  {!isCompleted ? (
                                    <button
                                      onClick={() => onMarkComplete(caseItem)}
                                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[10.5px] py-0.5 px-2 rounded-md flex items-center gap-1 transition shadow-xs cursor-pointer active:scale-95 shrink-0"
                                      title="กรอกวันที่เสร็จสิ้นสำนวน (ยื่นอุทธรณ์/ยุติ)"
                                    >
                                      <CheckCircle2 className="w-3 h-3" />
                                      <span>เสร็จสิ้น</span>
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => onMarkComplete(caseItem)}
                                      className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-semibold text-[10.5px] py-0.5 px-2 rounded-md flex items-center gap-1 transition shadow-2xs cursor-pointer active:scale-95 shrink-0"
                                      title="แก้ไขวันที่เสร็จสิ้น / เหตุผล หรือเปิดสำนวนใหม่"
                                    >
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      <span>แก้เสร็จ</span>
                                    </button>
                                  )}
                                </>
                              )}
                              <span className="text-[10px] text-slate-400">
                                {isCompleted ? 'เสร็จสิ้นแล้ว' : 'กำลังคุม'}
                              </span>
                            </div>
                            <div className="flex items-center justify-center gap-1 flex-wrap">
                              {/* Copy Case Details & Judgment Dropdown for viewers */}
                              <CopyCaseDropdown
                                caseItem={caseItem}
                                onToast={onToast}
                                onOpenFileLabel={onOpenFileLabel}
                                onOpenCourtPetition={onOpenCourtPetition}
                                onOpenWordTemplateExport={onOpenWordTemplateExport}
                              />

                              {onOpenWordTemplateExport && (
                                <button
                                  type="button"
                                  onClick={() => onOpenWordTemplateExport(caseItem)}
                                  className="px-2 py-0.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 font-bold text-[10.5px] rounded-md transition flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
                                  title="นำข้อมูลสำนวนนี้กรอกลงแม่แบบ Word (.docx) เพื่อพิมพ์คำร้อง/เอกสาร"
                                >
                                  <FileText className="w-3 h-3 text-blue-700" />
                                  <span>ฟอร์มคำร้องต่างๆ</span>
                                </button>
                              )}

                              {/* สิทธิ์เจ้าหน้าที่คุมอุทธรณ์: สามารถดูสำนวนได้ */}
                              {onEditCase && (
                                <button
                                  onClick={() => onEditCase(caseItem)}
                                  className="p-1 text-indigo-700 hover:text-indigo-900 hover:bg-indigo-50 rounded-md transition"
                                  title="ดูรายละเอียดสำนวนคดี (อ่านอย่างเดียว)"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {onOpenJudgmentDoc && (
                                <button
                                  onClick={() => onOpenJudgmentDoc(caseItem)}
                                  className={`p-1 rounded-md transition ${
                                    caseItem.googleDocUrl
                                      ? 'text-blue-600 bg-blue-50 hover:bg-blue-100'
                                      : 'text-slate-500 hover:text-blue-700 hover:bg-slate-100'
                                  }`}
                                  title={caseItem.googleDocUrl ? 'เปิดคำพิพากษาใน Google Docs' : 'ดูคำพิพากษา'}
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Linked Cases Comparison & Quick Jump Modal */}
      {selectedLinkedModalData && (
        <LinkedCasesModal
          isOpen={true}
          onClose={() => setSelectedLinkedModalData(null)}
          currentCase={selectedLinkedModalData.current}
          linkedCases={selectedLinkedModalData.linked}
          onSelectCase={(target) => jumpToLinkedCase(target)}
          onEditCase={onEditCase}
        />
      )}
    </div>
  );
};
