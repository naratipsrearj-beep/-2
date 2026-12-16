import React, { useState, useEffect } from 'react';
import {
  X,
  Scale,
  Calendar,
  AlertCircle,
  Check,
  Clock,
  Shield,
  Plus,
  Trash2,
  CalendarPlus,
  Info,
  Edit3,
  Save,
  UserCheck,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Upload,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Sliders,
  Sparkles,
  Loader2,
  Users,
  Send,
  RotateCcw,
  AlertTriangle
} from 'lucide-react';
import { AppealCase, CourtAppointmentType, CaseAppointment, MonthlyDutyRoster, CaseCompletionReason, ProsecutorProfile } from '../types/appeal';
import { calculateAppealDeadline, calculateSeveredDeadline, checkFilingAfterJudgmentAnomaly, checkJudgmentDelayedAfterFiling, formatThaiDate, getTodayString } from '../utils/dateUtils';
import { isJudgmentRecorded, isCaseUnspecifiedStage, getUnspecifiedStageAlertInfo, hasSeveredKeywordInNotes } from '../utils/appointmentUtils';
import { appointmentTypeOptions } from './CourtAppointmentModal';
import { DutyOfficerPickerModal } from './DutyOfficerPickerModal';
import { getDutyOfficersForDate, getAllOfficersGroupedByMonth } from '../services/dutyService';
import { compressImageFile } from '../utils/imageUtils';
import { findCandidateDuplicates } from '../utils/duplicateCaseUtils';
import { ProsecutorSmartInput } from './ProsecutorSmartInput';

interface EditCaseModalProps {
  isOpen: boolean;
  caseItem: AppealCase | null;
  onClose: () => void;
  onSave: (updatedCase: AppealCase) => void;
  readOnly?: boolean;
  onOpenCourtPetition?: (caseItem: AppealCase, newDeadline?: string, extensionCount?: number) => void;
  onOpenWordTemplateExport?: (caseItem: AppealCase) => void;
  suggestedDutyOfficer?: string;
  dutyRosters?: MonthlyDutyRoster[];
  existingCases?: AppealCase[];
  onOpenRevisions?: (caseId: string, blackCaseNo: string) => void;
  prosecutors?: ProsecutorProfile[];
  onSaveProsecutor?: (input: { id?: string; fullName: string; shortName?: string; position?: string }) => Promise<ProsecutorProfile | void>;
  onDeleteProsecutor?: (prosecutor: ProsecutorProfile) => Promise<void> | void;
  onOpenProsecutorDirectory?: () => void;
}

export const EditCaseModal: React.FC<EditCaseModalProps> = ({
  isOpen,
  caseItem,
  onClose,
  onSave,
  readOnly = false,
  onOpenCourtPetition,
  onOpenWordTemplateExport,
  suggestedDutyOfficer,
  dutyRosters = [],
  existingCases = [],
  onOpenRevisions,
  prosecutors = [],
  onSaveProsecutor,
  onDeleteProsecutor,
  onOpenProsecutorDirectory,
}) => {
  const [filingDate, setFilingDate] = useState<string>('');
  const [blackCaseNo, setBlackCaseNo] = useState('');
  const [redCaseNo, setRedCaseNo] = useState('');
  const [receivedNumberS1, setReceivedNumberS1] = useState('');
  const [filingNumberS4, setFilingNumberS4] = useState('');
  const [prosecutorName, setProsecutorName] = useState('');
  const [court, setCourt] = useState('');
  const [plaintiff, setPlaintiff] = useState('พนักงานอัยการ');
  const [defendant, setDefendant] = useState('');
  const [caseType, setCaseType] = useState('อาญา');
  const [isDutyPickerOpen, setIsDutyPickerOpen] = useState(false);

  // สำนวนที่ศาลสั่งแยกฟ้อง
  const [isSeveredCase, setIsSeveredCase] = useState(false);
  const [severedFromCaseId, setSeveredFromCaseId] = useState('');
  const [originalBlackCaseNo, setOriginalBlackCaseNo] = useState('');
  const [originalRedCaseNo, setOriginalRedCaseNo] = useState('');
  const [originalReceivedNumberS1, setOriginalReceivedNumberS1] = useState('');
  const [originalFilingNumberS4, setOriginalFilingNumberS4] = useState('');
  const [severedOrderDate, setSeveredOrderDate] = useState('');
  const [severedDeadlineDate, setSeveredDeadlineDate] = useState('');
  const [severedNotes, setSeveredNotes] = useState('');

  // กรณีจำเลยหลายคน: บางคนรับสารภาพ บางคนปฏิเสธ และมีคำสั่งแยกฟ้อง (ป.วิ.อ. ม.176)
  const [hasMultipleDefendants, setHasMultipleDefendants] = useState<boolean>(false);
  const [hasPartialDenial, setHasPartialDenial] = useState<boolean>(false);
  const [confessedDefendants, setConfessedDefendants] = useState<string>('');
  const [deniedDefendants, setDeniedDefendants] = useState<string>('');
  const [hasPendingSeveredFiling, setHasPendingSeveredFiling] = useState<boolean>(false);
  const [severedFilingDaysLimit, setSeveredFilingDaysLimit] = useState<number>(7);
  const [severedFilingOrderDate, setSeveredFilingOrderDate] = useState<string>('');
  const [severedFilingDeadline, setSeveredFilingDeadline] = useState<string>('');
  const [isSeveredFilingCompleted, setIsSeveredFilingCompleted] = useState<boolean>(false);
  const [severedNewBlackCaseNo, setSeveredNewBlackCaseNo] = useState<string>('');

  // สถานะยังไม่เลือกสถานะสำนวน (คุมสำนวนที่จะฟ้องในวันไว้ก่อน)
  const [isUnspecifiedStage, setIsUnspecifiedStage] = useState<boolean>(false);

  // สำนวนจำหน่ายคดีออกจากสารบบชั่วคราว เนื่องจากจำเลยหลบหนี
  const [isTemporarilyDischarged, setIsTemporarilyDischarged] = useState<boolean>(false);
  const [temporaryDischargeDate, setTemporaryDischargeDate] = useState<string>('');
  const [temporaryDischargeReason, setTemporaryDischargeReason] = useState<string>('จำเลยหลบหนี / ออกหมายจับ');
  const [arrestWarrantNo, setArrestWarrantNo] = useState<string>('');
  const [arrestWarrantDate, setArrestWarrantDate] = useState<string>('');
  const [recapturedDate, setRecapturedDate] = useState<string>('');
  const [temporaryDischargeNotes, setTemporaryDischargeNotes] = useState<string>('');

  // Case Status: Has Judgment vs. Pending Hearings / Rights Protection / Denied Plea
  const [hasJudgment, setHasJudgment] = useState<boolean>(false);
  const [defendantPlea, setDefendantPlea] = useState<'denied' | 'confessed' | 'pending'>('denied');

  const [judgmentDate, setJudgmentDate] = useState<string>('');
  const [judgmentOutcome, setJudgmentOutcome] = useState('');
  const [fullJudgmentText, setFullJudgmentText] = useState<string>('');
  const [judgmentPhotoUrl, setJudgmentPhotoUrl] = useState<string | null>(null);
  const [judgmentPhotoName, setJudgmentPhotoName] = useState<string>('');
  const [judgmentVerified, setJudgmentVerified] = useState<boolean>(false);
  const [judgmentVerifiedBy, setJudgmentVerifiedBy] = useState<string>('');
  const [photoZoom, setPhotoZoom] = useState<number>(1);
  const [photoRotation, setPhotoRotation] = useState<number>(0);
  const [photoHighContrast, setPhotoHighContrast] = useState<boolean>(false);
  const judgmentFileInputRef = React.useRef<HTMLInputElement>(null);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState<boolean>(false);
  const [hasExtension, setHasExtension] = useState<boolean>(false);
  const [extendedDeadline, setExtendedDeadline] = useState<string>('');
  const [extensionCount, setExtensionCount] = useState<number>(1);
  const [responsiblePerson, setResponsiblePerson] = useState('');
  const [notes, setNotes] = useState('');

  // สถานะเสร็จสิ้นสำนวน & วันที่เสร็จสิ้น
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [completedDate, setCompletedDate] = useState<string>('');
  const [completionReason, setCompletionReason] = useState<CaseCompletionReason>('submitted_appellate');
  const [isNoAppealConfirmed, setIsNoAppealConfirmed] = useState<boolean>(false);

  // สำนวนเบิกฟ้อง
  const [isRequisitionCase, setIsRequisitionCase] = useState(false);
  const [requisitionDate, setRequisitionDate] = useState('');
  const [requisitionNotes, setRequisitionNotes] = useState('');

  // สถานะเสนอเวรชี้
  const [isSubmittedToDuty, setIsSubmittedToDuty] = useState(false);
  const [submittedToDutyDate, setSubmittedToDutyDate] = useState('');
  const [submittedToDutyOfficer, setSubmittedToDutyOfficer] = useState('');
  const [submittedToDutyNotes, setSubmittedToDutyNotes] = useState('');

  // Primary Court Appointment (เช่น นัดคุ้มครองสิทธิ)
  const [appointmentType, setAppointmentType] = useState<CourtAppointmentType>('rights_protection');
  const [appointmentTypeName, setAppointmentTypeName] = useState('');
  const [appointmentDate, setAppointmentDate] = useState('');
  const [appointmentTime, setAppointmentTime] = useState('09:00 น.');
  const [appointmentCourtRoom, setAppointmentCourtRoom] = useState('');
  const [appointmentNotes, setAppointmentNotes] = useState('');

  // Subsequent / Next Court Appointments ("วันนัดต่อๆ ไป")
  const [subsequentAppointments, setSubsequentAppointments] = useState<CaseAppointment[]>([]);

  // Duty officers for filing date & grouped by month from uploaded PDF rosters
  const onDutyOfficersOnFilingDate = React.useMemo(() => {
    if (!filingDate || !dutyRosters.length) return [];
    return getDutyOfficersForDate(dutyRosters, filingDate);
  }, [dutyRosters, filingDate]);

  const monthsOfficersData = React.useMemo(() => {
    return getAllOfficersGroupedByMonth(dutyRosters);
  }, [dutyRosters]);

  // Auto-calculated 1-month appeal deadline
  const deadlineInfo = React.useMemo(() => {
    if (!judgmentDate || !judgmentDate.trim()) {
      return { deadlineDate: '', originalDeadline: '', isAdjustedForWeekend: false };
    }
    return calculateAppealDeadline(judgmentDate);
  }, [judgmentDate]);

  // ตรวจสอบความผิดปกติ: วันที่ฟ้องเกิดขึ้นหลังวันพิพากษา (จะพิพากษาก่อนฟ้องไม่ได้)
  const filingDateInputRef = React.useRef<HTMLInputElement>(null);
  const blackCaseNoInputRef = React.useRef<HTMLInputElement>(null);
  const [showDateAnomalyConfirm, setShowDateAnomalyConfirm] = useState(false);
  const [showJudgmentGapConfirm, setShowJudgmentGapConfirm] = useState(false);
  const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false);

  const duplicateMatches = React.useMemo(
    () =>
      findCandidateDuplicates(
        { blackCaseNo, redCaseNo, receivedNumberS1, filingNumberS4 },
        existingCases,
        caseItem?.id
      ),
    [blackCaseNo, redCaseNo, receivedNumberS1, filingNumberS4, existingCases, caseItem?.id]
  );

  const duplicateMatchByField = React.useMemo(() => {
    const map: Record<string, (typeof duplicateMatches)[number]> = {};
    for (const m of duplicateMatches) {
      map[m.field] = m;
    }
    return map;
  }, [duplicateMatches]);

  const effectiveJudgmentDateForCheck =
    !isUnspecifiedStage && (hasJudgment || defendantPlea === 'confessed' || Boolean(judgmentDate))
      ? judgmentDate
      : '';

  const filingAfterJudgmentAnomaly = React.useMemo(
    () => checkFilingAfterJudgmentAnomaly(filingDate, effectiveJudgmentDateForCheck),
    [filingDate, effectiveJudgmentDateForCheck]
  );

  const judgmentDelayedAfterFiling = React.useMemo(
    () => checkJudgmentDelayedAfterFiling(filingDate, effectiveJudgmentDateForCheck, 5),
    [filingDate, effectiveJudgmentDateForCheck]
  );

  useEffect(() => {
    setShowDateAnomalyConfirm(false);
    setShowJudgmentGapConfirm(false);
  }, [filingDate, judgmentDate, hasJudgment, defendantPlea, isUnspecifiedStage, isOpen]);

  useEffect(() => {
    setShowDuplicateConfirm(false);
  }, [blackCaseNo, redCaseNo, receivedNumberS1, filingNumberS4, isOpen]);

  useEffect(() => {
    if (caseItem && isOpen) {
      setFilingDate(caseItem.filingDate || getTodayString());
      setBlackCaseNo(caseItem.blackCaseNo || '');
      setRedCaseNo(caseItem.redCaseNo || '');
      setReceivedNumberS1(caseItem.receivedNumberS1 || '');
      setFilingNumberS4(caseItem.filingNumberS4 || '');
      setProsecutorName(caseItem.prosecutorName || '');
      setCourt(caseItem.court || 'ศาลจังหวัดเพชรบุรี');
      setPlaintiff(caseItem.plaintiff || 'พนักงานอัยการ');
      setDefendant(caseItem.defendant || '');
      setCaseType(caseItem.caseType || 'อาญา');

      const isReq = Boolean(caseItem.isRequisitionCase || caseItem.appointmentType === 'requisition');
      setIsRequisitionCase(isReq);
      setRequisitionDate(caseItem.requisitionDate || (caseItem.appointmentType === 'requisition' ? caseItem.appointmentDate : '') || '');
      setRequisitionNotes(caseItem.requisitionNotes || '');

      // สำนวนที่ศาลแยกฟ้อง
      setIsSeveredCase(Boolean(caseItem.isSeveredCase));
      setSeveredFromCaseId(caseItem.severedFromCaseId || '');
      setOriginalBlackCaseNo(caseItem.originalBlackCaseNo || '');
      setOriginalRedCaseNo(caseItem.originalRedCaseNo || '');
      setOriginalReceivedNumberS1(caseItem.originalReceivedNumberS1 || '');
      setOriginalFilingNumberS4(caseItem.originalFilingNumberS4 || '');
      setSeveredOrderDate(caseItem.severedOrderDate || '');
      setSeveredDeadlineDate(caseItem.severedDeadlineDate || '');
      setSeveredNotes(caseItem.severedNotes || '');

      setHasMultipleDefendants(Boolean(caseItem.hasMultipleDefendants));
      setHasPartialDenial(Boolean(caseItem.hasPartialDenial));
      setConfessedDefendants(caseItem.confessedDefendants || '');
      setDeniedDefendants(caseItem.deniedDefendants || '');
      setHasPendingSeveredFiling(Boolean(caseItem.hasPendingSeveredFiling));
      let initialDaysLimit = caseItem.severedFilingDaysLimit;
      if (!initialDaysLimit && caseItem.severedFilingOrderDate && caseItem.severedFilingDeadline) {
        try {
          const d1 = new Date(caseItem.severedFilingOrderDate).getTime();
          const d2 = new Date(caseItem.severedFilingDeadline).getTime();
          const diffDays = Math.round((d2 - d1) / (1000 * 3600 * 24));
          if (diffDays >= 12) initialDaysLimit = 15;
          else initialDaysLimit = 7;
        } catch {
          initialDaysLimit = 7;
        }
      }
      setSeveredFilingDaysLimit(initialDaysLimit || 7);
      setSeveredFilingOrderDate(caseItem.severedFilingOrderDate || '');
      setSeveredFilingDeadline(caseItem.severedFilingDeadline || '');
      setIsSeveredFilingCompleted(Boolean(caseItem.isSeveredFilingCompleted));
      setSeveredNewBlackCaseNo(caseItem.severedNewBlackCaseNo || '');

      const unspecified = isCaseUnspecifiedStage(caseItem);
      setIsUnspecifiedStage(unspecified);

      setIsTemporarilyDischarged(Boolean(caseItem.isTemporarilyDischarged));
      setTemporaryDischargeDate(caseItem.temporaryDischargeDate || (caseItem.isTemporarilyDischarged ? getTodayString() : ''));
      setTemporaryDischargeReason(caseItem.temporaryDischargeReason || 'จำเลยหลบหนี / ออกหมายจับ');
      setArrestWarrantNo(caseItem.arrestWarrantNo || '');
      setArrestWarrantDate(caseItem.arrestWarrantDate || '');
      setRecapturedDate(caseItem.recapturedDate || '');
      setTemporaryDischargeNotes(caseItem.temporaryDischargeNotes || '');

      const caseHasJudgment = isJudgmentRecorded(caseItem);
      setHasJudgment(caseHasJudgment);
      setDefendantPlea(caseItem.defendantPlea || (caseHasJudgment ? 'confessed' : (isReq ? 'pending' : (unspecified ? 'pending' : 'denied'))));

      setJudgmentDate(caseHasJudgment ? (caseItem.judgmentDate || '') : '');
      const initialJudgment = caseItem.fullJudgmentText || caseItem.judgmentOutcome || '';
      setJudgmentOutcome(caseHasJudgment ? initialJudgment : '');
      setFullJudgmentText(caseHasJudgment ? initialJudgment : '');
      setJudgmentPhotoUrl(caseItem.judgmentPhotoUrl || null);
      setJudgmentPhotoName(caseItem.judgmentPhotoName || (caseItem.judgmentPhotoUrl ? 'ภาพแคปคำพิพากษา.png' : ''));
      setJudgmentVerified(!!caseItem.judgmentVerified);
      setJudgmentVerifiedBy(caseItem.judgmentVerifiedBy || '');
      setPhotoZoom(1);
      setPhotoRotation(0);
      setPhotoHighContrast(false);
      setHasExtension(Boolean(caseItem.extendedDeadline));
      setExtendedDeadline(caseItem.extendedDeadline || '');
      setExtensionCount(caseItem.extensionCount || 1);
      setResponsiblePerson(caseItem.responsiblePerson || '');
      setNotes(caseItem.notes || '');

      setIsCompleted(Boolean(caseItem.isCompleted));
      setCompletedDate(caseItem.completedDate || (caseItem.isCompleted ? getTodayString() : ''));
      setCompletionReason(caseItem.completionReason || 'submitted_appellate');
      setIsNoAppealConfirmed(Boolean(caseItem.isNoAppealConfirmed));

      setIsSubmittedToDuty(Boolean(caseItem.isSubmittedToDuty));
      setSubmittedToDutyDate(caseItem.submittedToDutyDate || (caseItem.isSubmittedToDuty ? getTodayString() : ''));
      setSubmittedToDutyOfficer(caseItem.submittedToDutyOfficer || caseItem.prosecutorName || '');
      setSubmittedToDutyNotes(caseItem.submittedToDutyNotes || '');

      setAppointmentType(caseItem.appointmentType || (caseHasJudgment ? 'none' : (isReq ? 'requisition' : 'rights_protection')));
      setAppointmentTypeName(caseItem.appointmentTypeName || '');
      setAppointmentDate(caseItem.appointmentDate || '');
      setAppointmentTime(caseItem.appointmentTime || '09:00 น.');
      setAppointmentCourtRoom(caseItem.appointmentCourtRoom || '');
      setAppointmentNotes(caseItem.appointmentNotes || '');

      setSubsequentAppointments(caseItem.subsequentAppointments || []);
    }
  }, [caseItem, isOpen]);

  // Paste listener for screenshot of judgment with compression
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
            setIsProcessingPhoto(true);
            try {
              const compressed = await compressImageFile(file, { maxWidth: 1600, maxHeight: 2200, quality: 0.82 });
              setJudgmentPhotoUrl(compressed.dataUrl);
              setJudgmentPhotoName(`ภาพแคปคำพิพากษา_${caseItem?.blackCaseNo || 'ศาล'}.jpg`);
              setHasJudgment(true);
            } catch (err) {
              console.error('Paste error in EditCaseModal:', err);
            } finally {
              setIsProcessingPhoto(false);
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

  // Add subsequent appointment row
  const handleAddSubsequentAppointment = () => {
    const newAppt: CaseAppointment = {
      id: `appt_${Date.now()}_${subsequentAppointments.length + 1}`,
      type: 'pre_trial',
      typeName: '',
      date: '',
      time: appointmentTime || '09:00 น.',
      courtRoom: appointmentCourtRoom || '',
      notes: '',
    };
    setSubsequentAppointments([...subsequentAppointments, newAppt]);
  };

  // Add quick preset subsequent appointment
  const handleAddSubsequentPreset = (type: CourtAppointmentType, label: string, defaultNote: string) => {
    const newAppt: CaseAppointment = {
      id: `appt_${Date.now()}_${subsequentAppointments.length + 1}`,
      type,
      typeName: type === 'other' ? label : undefined,
      date: '',
      time: appointmentTime || '09:00 น.',
      courtRoom: appointmentCourtRoom || '',
      notes: defaultNote,
    };
    setSubsequentAppointments([...subsequentAppointments, newAppt]);
  };

  const handleRemoveSubsequentAppointment = (id: string) => {
    setSubsequentAppointments(subsequentAppointments.filter((a) => a.id !== id));
  };

  const handleUpdateSubsequentAppointment = (id: string, field: keyof CaseAppointment, value: any) => {
    setSubsequentAppointments(
      subsequentAppointments.map((a) => (a.id === id ? { ...a, [field]: value } : a))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (readOnly) {
      onClose();
      return;
    }

    if (!blackCaseNo.trim()) {
      alert('กรุณากรอกหมายเลขคดีดำ');
      return;
    }

    if (isTemporarilyDischarged) {
      // จำหน่ายคดีชั่วคราว (จำเลยหลบหนี) — ไม่บังคับกรอกวันที่พิพากษา หรือวันนัดคุ้มครองสิทธิ/วันนัดศาล จนกว่าศาลจะยกคดีขึ้นพิจารณาใหม่
    } else if (isUnspecifiedStage) {
      // กรณียังไม่เลือกสถานะสำนวน (คุมสำนวนที่จะฟ้องในวันไว้ก่อน)
      // ไม่บังคับคำพิพากษาหรือวันที่นัด
    } else if (hasJudgment) {
      if (!judgmentDate) {
        alert('กรุณาระบุวันที่ศาลอ่านคำพิพากษา เพื่อเริ่มคุมระยะเวลาอุทธรณ์ 1 เดือน');
        return;
      }
      // สามารถกรอกข้อความคำพิพากษาทีหลังได้ โดยระบบจะเริ่มคุมระยะเวลาอุทธรณ์ 1 เดือนให้ทันทีนับแต่วันที่พิพากษา
    } else {
      // Pending trial / rights protection / denied plea
      if (appointmentType !== 'none' && !appointmentDate) {
        alert('กรุณาระบุวันที่นัดของศาล (เช่น วันนัดคุ้มครองสิทธิ หรือวันนัดแรก)');
        return;
      }
    }

    if (filingAfterJudgmentAnomaly.isAnomalous && !showDateAnomalyConfirm) {
      setShowDateAnomalyConfirm(true);
      return;
    }

    const alreadyConfirmedSameDates = Boolean(
      caseItem.judgmentDateGapConfirmed &&
        (judgmentDate.trim() || '') === (caseItem.judgmentDate || '') &&
        filingDate === (caseItem.filingDate || '')
    );
    if (
      !filingAfterJudgmentAnomaly.isAnomalous &&
      judgmentDelayedAfterFiling.isDelayed &&
      !alreadyConfirmedSameDates &&
      !showJudgmentGapConfirm
    ) {
      setShowJudgmentGapConfirm(true);
      return;
    }

    if (duplicateMatches.length > 0 && !showDuplicateConfirm) {
      setShowDuplicateConfirm(true);
      return;
    }

    const effectiveHasJudgment = !isUnspecifiedStage && (hasJudgment || defendantPlea === 'confessed' || Boolean(judgmentDate && judgmentDate.trim()));
    const calculatedDeadline = judgmentDate ? calculateAppealDeadline(judgmentDate) : null;
    const finalAppealDeadline = effectiveHasJudgment && judgmentDate && judgmentDate.trim()
      ? (deadlineInfo.deadlineDate || calculatedDeadline?.deadlineDate || caseItem.appealDeadline)
      : undefined;

    // หากผู้ใช้ลบเลขแดงออก (redCaseNo เป็นค่าว่าง) ให้เคารพการลบของผู้ใช้ โดยไม่นำข้อความเดิมมาเติมกลับเข้าไป
    const finalRedCaseNo = redCaseNo.trim() || undefined;

    const updatedCase: AppealCase = {
      ...caseItem,
      filingDate,
      blackCaseNo: blackCaseNo.trim(),
      redCaseNo: finalRedCaseNo,
      receivedNumberS1: receivedNumberS1.trim() || undefined,
      filingNumberS4: filingNumberS4.trim() || undefined,
      prosecutorName: prosecutorName.trim() || undefined,
      court: court.trim(),
      plaintiff: plaintiff?.trim() || caseItem.plaintiff || 'พนักงานอัยการ',
      defendant: defendant.trim(),
      caseType,
      isUnspecifiedStage: isTemporarilyDischarged ? false : isUnspecifiedStage,
      courtStageStatus: isTemporarilyDischarged
        ? 'temporarily_discharged'
        : isUnspecifiedStage
        ? 'unspecified'
        : (effectiveHasJudgment || defendantPlea === 'confessed')
          ? 'confessed'
          : (defendantPlea === 'denied' || appointmentType === 'rights_protection')
            ? 'rights_protection'
            : (isRequisitionCase || appointmentType === 'requisition')
              ? 'requisition'
              : isSeveredCase
                ? 'severed'
                : 'other',

      hasJudgment: effectiveHasJudgment,
      defendantPlea: isUnspecifiedStage
        ? undefined
        : (isRequisitionCase || appointmentType === 'requisition')
          ? 'pending'
          : effectiveHasJudgment
            ? (defendantPlea === 'confessed' ? 'confessed' : (defendantPlea || 'denied'))
            : defendantPlea,
      judgmentDate: effectiveHasJudgment && judgmentDate && judgmentDate.trim() ? judgmentDate.trim() : undefined,
      judgmentDateGapConfirmed: judgmentDelayedAfterFiling.isDelayed
        ? (showJudgmentGapConfirm || alreadyConfirmedSameDates)
        : false,
      judgmentDateGapConfirmedAt:
        judgmentDelayedAfterFiling.isDelayed && (showJudgmentGapConfirm || alreadyConfirmedSameDates)
          ? caseItem.judgmentDateGapConfirmedAt || new Date().toISOString()
          : undefined,
      appealDeadline: finalAppealDeadline,
      extendedDeadline: effectiveHasJudgment && hasExtension && extendedDeadline ? extendedDeadline : undefined,
      extensionCount: effectiveHasJudgment && hasExtension && extendedDeadline ? extensionCount : undefined,
      judgmentOutcome: isUnspecifiedStage
        ? ''
        : effectiveHasJudgment
          ? (judgmentOutcome.trim() || fullJudgmentText.trim() || '')
          : (isTemporarilyDischarged && !appointmentDate)
            ? (judgmentOutcome && !judgmentOutcome.includes('รับสารภาพ') ? judgmentOutcome.trim() : '')
            : (defendantPlea === 'denied' || appointmentType === 'rights_protection')
              ? (judgmentOutcome && !judgmentOutcome.includes('รับสารภาพ') ? judgmentOutcome.trim() : 'อยู่ระหว่างนัดคุ้มครองสิทธิ (จำเลยให้การปฏิเสธ)')
              : (isRequisitionCase || appointmentType === 'requisition')
                ? (judgmentOutcome && !judgmentOutcome.includes('รับสารภาพ') ? judgmentOutcome.trim() : 'สำนวนเบิกฟ้อง (รอเบิกตัวมาฟ้อง / ยังไม่ทราบคำให้การ)')
                : (appointmentType !== 'none'
                  ? 'อยู่ระหว่างนัดพิจารณา (รอคำให้การ)'
                  : judgmentOutcome),
      fullJudgmentText: effectiveHasJudgment ? (fullJudgmentText.trim() || judgmentOutcome.trim() || undefined) : undefined,
      judgmentPhotoUrl: effectiveHasJudgment ? (judgmentPhotoUrl || null) : null,
      judgmentPhotoName: effectiveHasJudgment ? (judgmentPhotoName || undefined) : undefined,
      judgmentVerified: effectiveHasJudgment ? judgmentVerified : undefined,
      judgmentVerifiedBy: effectiveHasJudgment && judgmentVerified ? (judgmentVerifiedBy.trim() || undefined) : undefined,
      responsiblePerson: responsiblePerson.trim() || 'ผู้ดูแลสำนวน',
      notes: notes.trim() || undefined,
      isCompleted,
      completedDate: isCompleted ? (completedDate || getTodayString()) : undefined,
      completionReason: isCompleted ? completionReason : undefined,
      isNoAppealConfirmed: isCompleted ? isNoAppealConfirmed : undefined,
      noAppealConfirmedAt: (isCompleted && isNoAppealConfirmed) ? (caseItem.noAppealConfirmedAt || new Date().toISOString()) : undefined,
      isRequisitionCase: (!isUnspecifiedStage && defendantPlea !== 'confessed' && defendantPlea !== 'denied') ? (isRequisitionCase || appointmentType === 'requisition') : false,
      requisitionDate: isRequisitionCase ? (requisitionDate || appointmentDate || undefined) : (appointmentType === 'requisition' ? appointmentDate : undefined),
      requisitionNotes: requisitionNotes.trim() || undefined,

      // สำนวนที่ศาลแยกฟ้อง
      isSeveredCase,
      severedFromCaseId: isSeveredCase ? (severedFromCaseId || undefined) : undefined,
      originalBlackCaseNo: isSeveredCase ? (originalBlackCaseNo.trim() || undefined) : undefined,
      originalRedCaseNo: isSeveredCase ? (originalRedCaseNo.trim() || undefined) : undefined,
      originalReceivedNumberS1: isSeveredCase ? (originalReceivedNumberS1.trim() || undefined) : undefined,
      originalFilingNumberS4: isSeveredCase ? (originalFilingNumberS4.trim() || undefined) : undefined,
      severedOrderDate: isSeveredCase ? (severedOrderDate || undefined) : undefined,
      severedDeadlineDate: isSeveredCase ? (severedDeadlineDate || undefined) : undefined,
      severedNotes: isSeveredCase ? (severedNotes.trim() || undefined) : undefined,

      // กรณีจำเลยหลายคน: บางคนรับสารภาพ บางคนปฏิเสธ และมีคำสั่งแยกฟ้อง (ป.วิ.อ. ม.176)
      hasMultipleDefendants: hasMultipleDefendants || hasPartialDenial,
      hasPartialDenial,
      confessedDefendants: hasPartialDenial ? (confessedDefendants.trim() || undefined) : undefined,
      deniedDefendants: hasPartialDenial ? (deniedDefendants.trim() || undefined) : undefined,
      hasPendingSeveredFiling: hasPartialDenial ? hasPendingSeveredFiling : false,
      severedFilingDaysLimit: (hasPartialDenial && hasPendingSeveredFiling) ? severedFilingDaysLimit : undefined,
      severedFilingOrderDate: (hasPartialDenial && hasPendingSeveredFiling) ? (severedFilingOrderDate || judgmentDate || filingDate || undefined) : undefined,
      severedFilingDeadline: (hasPartialDenial && hasPendingSeveredFiling)
        ? (severedFilingDeadline || calculateSeveredDeadline(severedFilingOrderDate || judgmentDate || filingDate, severedFilingDaysLimit).deadlineDate)
        : undefined,
      isSeveredFilingCompleted: (hasPartialDenial && hasPendingSeveredFiling) ? isSeveredFilingCompleted : undefined,
      severedFilingCompletedDate:
        hasPartialDenial && hasPendingSeveredFiling && isSeveredFilingCompleted
          ? caseItem.severedFilingCompletedDate || getTodayString()
          : undefined,
      severedNewBlackCaseNo: (hasPartialDenial && hasPendingSeveredFiling && isSeveredFilingCompleted) ? (severedNewBlackCaseNo.trim() || undefined) : undefined,

      appointmentType: (isRequisitionCase || appointmentType === 'requisition')
        ? 'requisition'
        : (isTemporarilyDischarged && !appointmentDate)
          ? 'none'
          : (hasJudgment || defendantPlea === 'confessed') && appointmentType === 'rights_protection'
            ? 'none'
            : appointmentType,
      appointmentTypeName: (isRequisitionCase || appointmentType === 'requisition')
        ? 'สำนวนเบิกฟ้อง'
        : (isTemporarilyDischarged && !appointmentDate)
          ? undefined
          : appointmentType === 'other'
            ? appointmentTypeName.trim()
            : undefined,
      appointmentDate: (isRequisitionCase || appointmentType === 'requisition')
        ? (requisitionDate || appointmentDate || undefined)
        : ((hasJudgment || defendantPlea === 'confessed') && appointmentType === 'rights_protection')
          ? undefined
          : (appointmentType !== 'none' && appointmentDate ? appointmentDate : undefined),
      appointmentTime: appointmentTime || undefined,
      appointmentCourtRoom: appointmentCourtRoom.trim() || undefined,
      appointmentNotes: appointmentNotes.trim() || undefined,
      subsequentAppointments: (hasJudgment || defendantPlea === 'confessed')
        ? subsequentAppointments.filter((a) => a.type !== 'rights_protection')
        : (subsequentAppointments.length > 0 ? subsequentAppointments : undefined),
      isSubmittedToDuty: isSubmittedToDuty,
      submittedToDutyDate: isSubmittedToDuty ? (submittedToDutyDate || getTodayString()) : undefined,
      submittedToDutyOfficer: isSubmittedToDuty ? (submittedToDutyOfficer.trim() || prosecutorName.trim() || undefined) : undefined,
      submittedToDutyNotes: isSubmittedToDuty ? (submittedToDutyNotes.trim() || undefined) : undefined,
      isTemporarilyDischarged,
      temporaryDischargeDate: isTemporarilyDischarged ? (temporaryDischargeDate || getTodayString()) : undefined,
      temporaryDischargeReason: isTemporarilyDischarged ? (temporaryDischargeReason.trim() || undefined) : undefined,
      arrestWarrantNo: isTemporarilyDischarged ? (arrestWarrantNo.trim() || undefined) : undefined,
      arrestWarrantDate: isTemporarilyDischarged ? (arrestWarrantDate || undefined) : undefined,
      recapturedDate: !isTemporarilyDischarged && recapturedDate ? recapturedDate : undefined,
      temporaryDischargeNotes: isTemporarilyDischarged ? (temporaryDischargeNotes.trim() || undefined) : undefined,
      updatedAt: new Date().toISOString(),
    };

    onSave(updatedCase);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-100 overflow-hidden my-6 animate-in fade-in zoom-in-95">
        {/* Header */}
        <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-white flex-shrink-0 shadow-sm ${
              readOnly ? 'bg-purple-600' : 'bg-indigo-600'
            }`}>
              {readOnly ? <Shield className="w-5 h-5" /> : <Edit3 className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base font-['Prompt'] text-white">
                  {readOnly ? 'รายละเอียดสำนวนคดี (ดูสำนวน)' : 'แก้ไข / เพิ่มเติมข้อมูลสำนวนคดี'}
                </h3>
                {readOnly && (
                  <span className="text-[10px] font-bold bg-purple-400/20 text-purple-200 border border-purple-400/40 px-2 py-0.5 rounded-full">
                    ⚖️ จนท.คุมอุทธรณ์ (ดูอย่างเดียว)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300">
                คดีดำ {caseItem.blackCaseNo} {caseItem.redCaseNo ? `(แดง ${caseItem.redCaseNo})` : ''} • ฟ้องวันที่ {formatThaiDate(caseItem.filingDate)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onOpenRevisions && caseItem && (
              <button
                type="button"
                onClick={() => onOpenRevisions(caseItem.id, caseItem.blackCaseNo)}
                className="flex items-center gap-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                title="ดูประวัติการแก้ไขและย้อนกลับข้อมูลเดิมของสำนวนนี้"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">ย้อนหลังข้อมูล / ดูประวัติ</span>
                <span className="sm:hidden">ย้อนข้อมูล</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {filingAfterJudgmentAnomaly.isAnomalous && (
            <div className="bg-cyan-50 border-2 border-cyan-600 rounded-xl p-3.5 flex items-start justify-between gap-3 text-xs text-cyan-950 shadow-2xs animate-in fade-in">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-cyan-700 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-bold text-cyan-900 text-sm font-['Prompt']">
                    แจ้งเตือนข้อมูลผิดปกติ: วันที่ฟ้องเกิดขึ้นหลังวันพิพากษา ({filingAfterJudgmentAnomaly.daysDifference} วัน)
                  </div>
                  <p className="text-cyan-900 leading-relaxed">
                    วันที่ยื่นฟ้อง (<strong>{formatThaiDate(filingDate)}</strong>) อยู่หลังวันที่อ่านคำพิพากษา (<strong>{formatThaiDate(judgmentDate)}</strong>) — เพราะจะพิพากษาก่อนฟ้องไม่ได้ กรุณาตรวจสอบและแก้ไขให้ถูกต้อง
                  </p>
                </div>
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    filingDateInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    filingDateInputRef.current?.focus();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-800 text-white font-bold text-[11px] shrink-0 transition cursor-pointer whitespace-nowrap"
                >
                  ไปแก้ไขวันที่
                </button>
              )}
            </div>
          )}
          <fieldset disabled={readOnly} className="space-y-5">
          {/* Key Option: Case Stage / Judgment Toggle */}
          {/* สถานะสำนวนในการพิจารณาของศาล - ปรับ UI ให้สั้นลง สบายตา ไม่กินพื้นที่ (ตามที่ผู้ใช้ร้องขอ) */}
          <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-2.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5 font-['Prompt']">
                <Shield className="w-3.5 h-3.5 text-amber-600" />
                <span>สถานะสำนวน:</span>
              </label>
              <span className="text-[10px] text-slate-500">เลือกผลการพิจารณาหรือคุมสำนวน</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-1.5">
              {/* Option 0: ยังไม่เลือกสถานะสำนวน */}
              <button
                type="button"
                onClick={() => {
                  setIsTemporarilyDischarged(false);
                  setIsUnspecifiedStage(true);
                  setIsSeveredCase(false);
                  setHasJudgment(false);
                  setDefendantPlea('pending');
                  setIsRequisitionCase(false);
                  setAppointmentType('none');
                  setAppointmentDate('');
                }}
                className={`py-1.5 px-2 rounded-lg border text-left transition flex items-center gap-1.5 cursor-pointer text-xs ${
                  !isTemporarilyDischarged && isUnspecifiedStage
                    ? 'border-rose-500 bg-rose-100/90 text-rose-950 font-bold shadow-2xs ring-1 ring-rose-400'
                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                }`}
                title="คุมสำนวนที่จะฟ้องในวันไว้ก่อน (แถบสีแดงเตือน)"
              >
                <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center border shrink-0 ${
                  !isTemporarilyDischarged && isUnspecifiedStage ? 'border-rose-600 bg-rose-600 text-white' : 'border-slate-300'
                }`}>
                  {!isTemporarilyDischarged && isUnspecifiedStage && <Check className="w-2.5 h-2.5" />}
                </div>
                <div className="truncate">
                  <span className="font-bold block leading-tight truncate">🚨 ยังไม่เลือกสถานะ</span>
                </div>
              </button>

              {/* Option 1: จำเลยรับสารภาพ */}
              <button
                type="button"
                onClick={() => {
                  setIsTemporarilyDischarged(false);
                  setIsUnspecifiedStage(false);
                  setIsSeveredCase(false);
                  setDefendantPlea('confessed');
                  setHasJudgment(true);
                  setIsRequisitionCase(false);
                  if (!judgmentDate) {
                    setJudgmentDate(caseItem.judgmentDate || getTodayString());
                  }
                  if (appointmentType === 'rights_protection' || appointmentType === 'requisition') {
                    setAppointmentType('none');
                    setAppointmentDate('');
                  }
                }}
                className={`py-1.5 px-2 rounded-lg border text-left transition flex items-center gap-1.5 cursor-pointer text-xs ${
                  !isTemporarilyDischarged && !isUnspecifiedStage && !isSeveredCase && !isRequisitionCase && appointmentType !== 'requisition' && defendantPlea === 'confessed'
                    ? 'border-yellow-500 bg-yellow-100 text-yellow-950 font-bold shadow-2xs ring-1 ring-yellow-400'
                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                }`}
                title="จำเลยรับสารภาพ (กรอกวันที่พิพากษาได้เลย คำพิพากษากรอกทีหลังได้)"
              >
                <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center border shrink-0 ${
                  !isTemporarilyDischarged && !isSeveredCase && !isRequisitionCase && appointmentType !== 'requisition' && defendantPlea === 'confessed'
                    ? 'border-yellow-600 bg-yellow-500 text-yellow-950'
                    : 'border-slate-300'
                }`}>
                  {!isTemporarilyDischarged && !isSeveredCase && !isRequisitionCase && appointmentType !== 'requisition' && defendantPlea === 'confessed' && (
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  )}
                </div>
                <div className="truncate">
                  <span className="font-bold block leading-tight truncate">🟡 จำเลยรับสารภาพ</span>
                </div>
              </button>

              {/* Option 2: คุ้มครองสิทธิ (จำเลยปฏิเสธ) */}
              <button
                type="button"
                onClick={() => {
                  setIsTemporarilyDischarged(false);
                  setIsUnspecifiedStage(false);
                  setIsSeveredCase(false);
                  setHasJudgment(false);
                  setDefendantPlea('denied');
                  setIsRequisitionCase(false);
                  if (appointmentType === 'none' || appointmentType === 'requisition') {
                    setAppointmentType('rights_protection');
                  }
                }}
                className={`py-1.5 px-2 rounded-lg border text-left transition flex items-center gap-1.5 cursor-pointer text-xs ${
                  !isTemporarilyDischarged && !isUnspecifiedStage && !isSeveredCase && !hasJudgment && !isRequisitionCase && appointmentType !== 'requisition' && (defendantPlea === 'denied' || appointmentType === 'rights_protection')
                    ? 'border-orange-500 bg-orange-100 text-orange-950 font-bold shadow-2xs ring-1 ring-orange-400'
                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                }`}
                title="จำเลยให้การปฏิเสธ (นัดคุ้มครองสิทธิ/สืบพยาน)"
              >
                <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center border shrink-0 ${
                  !isTemporarilyDischarged && !isUnspecifiedStage && !isSeveredCase && !hasJudgment && !isRequisitionCase && appointmentType !== 'requisition' && (defendantPlea === 'denied' || appointmentType === 'rights_protection')
                    ? 'border-orange-600 bg-orange-500 text-white'
                    : 'border-slate-300'
                }`}>
                  {!isTemporarilyDischarged && !isUnspecifiedStage && !isSeveredCase && !hasJudgment && !isRequisitionCase && appointmentType !== 'requisition' && (defendantPlea === 'denied' || appointmentType === 'rights_protection') && (
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  )}
                </div>
                <div className="truncate">
                  <span className="font-bold block leading-tight truncate">🟠 จำเลยปฏิเสธ</span>
                </div>
              </button>

              {/* Option 3: สำนวนเบิกฟ้อง */}
              <button
                type="button"
                onClick={() => {
                  setIsTemporarilyDischarged(false);
                  setIsUnspecifiedStage(false);
                  setIsSeveredCase(false);
                  setHasJudgment(false);
                  setDefendantPlea('pending');
                  setIsRequisitionCase(true);
                  setAppointmentType('requisition');
                  if (!requisitionDate && appointmentDate) {
                    setRequisitionDate(appointmentDate);
                  } else if (!requisitionDate) {
                    setRequisitionDate(caseItem.requisitionDate || caseItem.appointmentDate || getTodayString());
                  }
                }}
                className={`py-1.5 px-2 rounded-lg border text-left transition flex items-center gap-1.5 cursor-pointer text-xs ${
                  !isTemporarilyDischarged && !isUnspecifiedStage && !isSeveredCase && (isRequisitionCase || appointmentType === 'requisition')
                    ? 'border-emerald-500 bg-emerald-100 text-emerald-950 font-bold shadow-2xs ring-1 ring-emerald-400'
                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                }`}
                title="ยังไม่ทราบคำให้การ • แจ้งเตือนวันเบิกฟ้อง"
              >
                <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center border shrink-0 ${
                  !isTemporarilyDischarged && !isSeveredCase && (isRequisitionCase || appointmentType === 'requisition')
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300'
                }`}>
                  {!isTemporarilyDischarged && !isSeveredCase && (isRequisitionCase || appointmentType === 'requisition') && (
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  )}
                </div>
                <div className="truncate">
                  <span className="font-bold block leading-tight truncate">🟢 สำนวนเบิกฟ้อง</span>
                </div>
              </button>

              {/* Option 4: อื่นๆ / มีนัดอื่นๆ */}
              <button
                type="button"
                onClick={() => {
                  setIsTemporarilyDischarged(false);
                  setIsUnspecifiedStage(false);
                  setIsSeveredCase(false);
                  setHasJudgment(false);
                  setDefendantPlea('pending');
                  setIsRequisitionCase(false);
                  if (appointmentType === 'rights_protection' || appointmentType === 'requisition') {
                    setAppointmentType('other');
                  }
                }}
                className={`py-1.5 px-2 rounded-lg border text-left transition flex items-center gap-1.5 cursor-pointer text-xs ${
                  !isTemporarilyDischarged && !isUnspecifiedStage && !isSeveredCase && !hasJudgment && !isRequisitionCase && appointmentType !== 'requisition' && defendantPlea === 'pending' && appointmentType !== 'rights_protection'
                    ? 'border-sky-500 bg-sky-100 text-sky-950 font-bold shadow-2xs ring-1 ring-sky-400'
                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                }`}
                title="ยังไม่ทราบคำให้การ • นัดพร้อม / นัดไกล่เกลี่ย / รอผล"
              >
                <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center border shrink-0 ${
                  !isTemporarilyDischarged && !isSeveredCase && !hasJudgment && !isRequisitionCase && appointmentType !== 'requisition' && defendantPlea === 'pending' && appointmentType !== 'rights_protection'
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-300'
                }`}>
                  {!isTemporarilyDischarged && !isSeveredCase && !hasJudgment && !isRequisitionCase && appointmentType !== 'requisition' && defendantPlea === 'pending' && appointmentType !== 'rights_protection' && (
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  )}
                </div>
                <div className="truncate">
                  <span className="font-bold block leading-tight truncate">🔵 มีนัดอื่นๆ</span>
                </div>
              </button>

              {/* Option 5: สำนวนที่ศาลแยกฟ้อง */}
              <button
                type="button"
                onClick={() => {
                  setIsTemporarilyDischarged(false);
                  setIsUnspecifiedStage(false);
                  setIsSeveredCase(true);
                  setHasJudgment(false);
                  setDefendantPlea('denied');
                  setIsRequisitionCase(false);
                  if (appointmentType === 'none' || appointmentType === 'requisition') {
                    setAppointmentType('pre_trial');
                  }
                }}
                className={`py-1.5 px-2 rounded-lg border text-left transition flex items-center gap-1.5 cursor-pointer text-xs ${
                  !isTemporarilyDischarged && !isUnspecifiedStage && isSeveredCase
                    ? 'border-purple-500 bg-purple-100 text-purple-950 font-bold shadow-2xs ring-1 ring-purple-400'
                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                }`}
                title="ศาลสั่งแยกฟ้อง • เชื่อมโยง ส.1 / ส.4"
              >
                <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center border shrink-0 ${
                  !isTemporarilyDischarged && !isUnspecifiedStage && isSeveredCase ? 'border-purple-600 bg-purple-600 text-white' : 'border-slate-300'
                }`}>
                  {!isTemporarilyDischarged && !isSeveredCase && <Check className="w-2.5 h-2.5" />}
                </div>
                <div className="truncate">
                  <span className="font-bold block leading-tight truncate">✂️ ศาลแยกฟ้อง</span>
                </div>
              </button>

              {/* Option 6: สำนวนจำหน่ายคดีชั่วคราว (จำเลยหลบหนี) */}
              <button
                type="button"
                onClick={() => {
                  setIsTemporarilyDischarged(true);
                  setIsUnspecifiedStage(false);
                  if (!temporaryDischargeDate) {
                    setTemporaryDischargeDate(getTodayString());
                  }
                  if (!temporaryDischargeReason) {
                    setTemporaryDischargeReason('จำเลยหลบหนี / ออกหมายจับ');
                  }
                }}
                className={`py-1.5 px-2 rounded-lg border text-left transition flex items-center gap-1.5 cursor-pointer text-xs ${
                  isTemporarilyDischarged
                    ? 'border-slate-600 bg-slate-200 text-slate-950 font-bold shadow-2xs ring-1 ring-slate-500'
                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                }`}
                title="ศาลสั่งจำหน่ายคดีออกจากสารบบชั่วคราว เนื่องจากจำเลยหลบหนี (ไม่ต้องคุมสำนวนอุทธรณ์)"
              >
                <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center border shrink-0 ${
                  isTemporarilyDischarged ? 'border-slate-700 bg-slate-700 text-white' : 'border-slate-300'
                }`}>
                  {isTemporarilyDischarged && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </div>
                <div className="truncate">
                  <span className="font-bold block leading-tight truncate">⏸️ จำหน่ายชั่วคราว</span>
                </div>
              </button>
            </div>
          </div>

          {/* ข้อมูลการแจ้งเตือนรอบ 5 วัน เมื่ออยู่ในสถานะ "ยังไม่เลือกสถานะ" */}
          {!isTemporarilyDischarged && isUnspecifiedStage && caseItem && (
            (() => {
              const unspecifiedAlert = getUnspecifiedStageAlertInfo(caseItem);
              return (
                <div className="bg-rose-50 border-2 border-rose-300 rounded-xl p-3.5 space-y-2 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-rose-600 text-white flex items-center justify-center text-xs font-bold shadow-2xs">
                        🚨
                      </span>
                      <h4 className="text-xs font-bold text-rose-950 font-['Prompt']">
                        สำนวนคุมการฟ้อง (ยังไม่เลือกสถานะสำนวน)
                      </h4>
                    </div>
                    {unspecifiedAlert.isAlertDue ? (
                      <span className="text-[10px] bg-rose-600 text-white px-2 py-0.5 rounded-full font-bold shadow-2xs animate-pulse">
                        🔔 เตือนรอบที่ {unspecifiedAlert.cycle} (ครบ {unspecifiedAlert.daysElapsed} วัน)
                      </span>
                    ) : (
                      <span className="text-[10px] bg-rose-200 text-rose-900 px-2 py-0.5 rounded-full font-semibold">
                        เตือนรอบแรกในอีก {unspecifiedAlert.daysUntilNextAlert} วัน
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-rose-800 leading-relaxed">
                    ระบบจะคอยแจ้งเตือนทุกๆ 5 วัน เพื่อให้ตรวจสอบว่า <strong>จำเลยให้การอย่างไร</strong> (รับสารภาพ หรือ ปฏิเสธ) หรือ <strong>อยู่ในสถานะใด</strong> (นัดคุ้มครองสิทธิ, เบิกฟ้อง, แยกฟ้อง) เมื่อทราบผลแล้วสามารถคลิกเลือกตัวเลือกสถานะด้านบนได้ทันที
                  </p>
                </div>
              );
            })()
          )}

          {/* หัวข้อตัวเลือก: สำนวนจำหน่ายคดีออกจากสารบบชั่วคราว เนื่องจากจำเลยหลบหนี */}
          <div className={`p-3.5 rounded-xl border transition ${
            isTemporarilyDischarged
              ? 'bg-slate-100/95 border-slate-400 ring-2 ring-slate-400/30 shadow-xs'
              : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100/70'
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <label className="flex items-start sm:items-center gap-2.5 cursor-pointer flex-1">
                <input
                  type="checkbox"
                  checked={isTemporarilyDischarged}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIsTemporarilyDischarged(checked);
                    if (checked) {
                      setIsUnspecifiedStage(false);
                      if (!temporaryDischargeDate) setTemporaryDischargeDate(getTodayString());
                      if (!temporaryDischargeReason) setTemporaryDischargeReason('จำเลยหลบหนี / ออกหมายจับ');
                    }
                  }}
                  className="w-4 h-4 mt-0.5 sm:mt-0 text-slate-700 rounded border-slate-400 focus:ring-slate-500 cursor-pointer shrink-0"
                />
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm">⏸️</span>
                    <span className="text-xs font-bold text-slate-900 font-['Prompt']">
                      สำนวนจำหน่ายคดีออกจากสารบบชั่วคราว เนื่องจากจำเลยหลบหนี
                    </span>
                    <span className="text-[10px] bg-slate-200 text-slate-800 font-bold px-2 py-0.5 rounded-full border border-slate-300">
                      ไม่ต้องคุมสำนวนอุทธรณ์
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    หากติ๊กตัวเลือกนี้ ระบบจะพักการคุมระยะเวลาอุทธรณ์ ไม่แจ้งเตือน และ<strong>ไม่บังคับกรอกวันคุ้มครองสิทธิหรือวันนัดศาล</strong> จนกว่าศาลจะยกคดีขึ้นพิจารณาใหม่ (ยังกรอกหรือแก้ไขคำพิพากษาได้ตามปกติ และกดปุ่มกลับมาคุมอุทธรณ์ได้เมื่อจับกุมตัวจำเลยแล้ว)
                  </p>
                </div>
              </label>
              {isTemporarilyDischarged && (
                <span className="text-[11px] font-bold text-slate-800 bg-slate-200 px-2 py-0.5 rounded-full border border-slate-300 shrink-0 self-start sm:self-auto">
                  ⏸️ พักการคุมอุทธรณ์ชั่วคราว
                </span>
              )}
            </div>

            {/* ข้อมูลเพิ่มเติมเมื่อจำหน่ายคดีชั่วคราว */}
            {isTemporarilyDischarged && (
              <div className="mt-3 pt-3 border-t border-slate-300/80 space-y-3 animate-in fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      วันที่สั่งจำหน่ายคดีชั่วคราว
                    </label>
                    <input
                      type="date"
                      value={temporaryDischargeDate}
                      onChange={(e) => setTemporaryDischargeDate(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-slate-900 focus:ring-1 focus:ring-slate-500 font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      หมายจับเลขที่ / รายละเอียดหมายจับ
                    </label>
                    <input
                      type="text"
                      placeholder="เช่น หมายจับที่ จ.123/2569"
                      value={arrestWarrantNo}
                      onChange={(e) => setArrestWarrantNo(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-slate-900 focus:ring-1 focus:ring-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      เหตุผลการจำหน่ายคดี
                    </label>
                    <input
                      type="text"
                      value={temporaryDischargeReason}
                      onChange={(e) => setTemporaryDischargeReason(e.target.value)}
                      placeholder="จำเลยหลบหนี / ออกหมายจับ"
                      className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-slate-900 focus:ring-1 focus:ring-slate-500"
                    />
                  </div>
                </div>

                {/* แถบกดยืนยันจับกุมตัวจำเลยได้แล้วเพื่อกลับมาคุมอุทธรณ์ */}
                <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
                  <div className="text-xs text-emerald-950">
                    <span className="font-bold flex items-center gap-1">
                      <span>🟢 จับตัวจำเลยได้แล้วใช่หรือไม่?</span>
                    </span>
                    <p className="text-[11px] text-emerald-800 mt-0.5">
                      หากจับกุมตัวจำเลยมาได้แล้ว กดปุ่มนี้เพื่อยกเลิกการพัก และกลับมาเริ่มนับระยะเวลาคุมอุทธรณ์ตามปกติ
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsTemporarilyDischarged(false);
                      setRecapturedDate(getTodayString());
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-xs transition flex items-center gap-1.5 cursor-pointer active:scale-95 shrink-0"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>จับตัวได้แล้ว / กลับมาคุมอุทธรณ์เหมือนเดิม</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ข้อมูลสำนวนที่ศาลสั่งแยกฟ้อง (เชื่อมโยง ส.1 และ ส.4) */}
          {isSeveredCase && (
            <div className="bg-purple-50/70 border border-purple-200 rounded-xl p-4 space-y-3.5 animate-in fade-in">
              <div className="flex items-center justify-between border-b border-purple-200 pb-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-purple-600 text-white flex items-center justify-center text-xs font-bold shadow-xs">
                    ✂️
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-purple-950">
                      ข้อมูลสำนวนที่ศาลสั่งแยกฟ้อง (เชื่อมโยง ส.1 และ ส.4)
                    </h4>
                    <p className="text-[11px] text-purple-800/80">
                      กรอกเลข ส.1 และ ส.4 เพื่อให้ระบบค้นหาและแสดงผลเชื่อมโยงกับสำนวนเดิมโดยอัตโนมัติ
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">
                  สำนวนแยกฟ้องใหม่ (จำเลยปฏิเสธ)
                </span>
              </div>

              <div className="bg-amber-50 border border-amber-300 rounded-lg p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-amber-950">
                <div>
                  <strong>⚠️ ตรวจสอบก่อนบันทึก:</strong> โหมดนี้สำหรับ <strong>สำนวนใหม่ที่แยกฟ้องจำเลยที่ปฏิเสธ</strong> — หากนี่คือ <strong>สำนวนแรก</strong> ที่มีจำเลยรับสารภาพด้วย กรุณากดสลับเป็นสำนวนแรก เพื่อไม่ให้หลุดจากการคุมอุทธรณ์ 1 เดือน
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsSeveredCase(false);
                    setIsUnspecifiedStage(false);
                    setHasJudgment(true);
                    setDefendantPlea('confessed');
                    setHasMultipleDefendants(true);
                    setHasPartialDenial(true);
                    setHasPendingSeveredFiling(true);
                    if (!judgmentDate && filingDate) setJudgmentDate(filingDate);
                    const ord = judgmentDate || filingDate || getTodayString();
                    if (!severedFilingOrderDate) setSeveredFilingOrderDate(ord);
                    if (!severedFilingDeadline) {
                      setSeveredFilingDeadline(calculateSeveredDeadline(ord, severedFilingDaysLimit).deadlineDate);
                    }
                  }}
                  className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-lg shadow-2xs transition cursor-pointer shrink-0 whitespace-nowrap"
                >
                  สลับเป็นสำนวนแรก (รับสารภาพ + แยกฟ้อง)
                </button>
              </div>

              {/* เลือกสำนวนเดิมจากระบบเพื่อดึงข้อมูล ส.1, ส.4 และเลขคดีดำเดิมอัตโนมัติ */}
              {existingCases && existingCases.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-purple-900 mb-1 flex items-center justify-between">
                    <span>🔗 เลือกสำนวนเดิมในระบบที่ศาลสั่งแยกฟ้อง (ช่วยกรอกข้อมูลอัตโนมัติ)</span>
                    <span className="text-[10px] text-purple-700 font-normal">เลือกเพื่อดึงข้อมูล หรือพิมพ์เองด้านล่าง</span>
                  </label>
                  <select
                    value={severedFromCaseId}
                    onChange={(e) => {
                      const selId = e.target.value;
                      setSeveredFromCaseId(selId);
                      const parent = existingCases.find((c) => c.id === selId);
                      if (parent) {
                        setOriginalBlackCaseNo(parent.blackCaseNo);
                        setOriginalRedCaseNo(parent.redCaseNo || '');
                        if (!receivedNumberS1) setReceivedNumberS1(parent.receivedNumberS1 || '');
                        if (!filingNumberS4) setFilingNumberS4(parent.filingNumberS4 || '');
                        if (!originalReceivedNumberS1) setOriginalReceivedNumberS1(parent.receivedNumberS1 || '');
                        if (!originalFilingNumberS4) setOriginalFilingNumberS4(parent.filingNumberS4 || '');
                      }
                    }}
                    className="w-full text-xs border border-purple-300 rounded-xl px-3 py-2 bg-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-medium"
                  >
                    <option value="">-- เลือกสำนวนคดีเดิม (หรือเว้นว่างเพื่อพิมพ์เอง) --</option>
                    {existingCases.filter((c) => c.id !== caseItem.id).map((c) => (
                      <option key={c.id} value={c.id}>
                        ดำ {c.blackCaseNo} {c.redCaseNo ? `(แดง ${c.redCaseNo})` : ''} - {c.defendant} {c.receivedNumberS1 ? `[ส.1: ${c.receivedNumberS1}]` : ''} {c.filingNumberS4 ? `[ส.4: ${c.filingNumberS4}]` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-purple-900 mb-1">
                    หมายเลขคดีดำเดิมที่ศาลสั่งแยกฟ้อง *
                  </label>
                  <input
                    type="text"
                    required={isSeveredCase}
                    placeholder="เช่น อ.120/2569"
                    value={originalBlackCaseNo}
                    onChange={(e) => setOriginalBlackCaseNo(e.target.value)}
                    className="w-full text-xs border border-purple-300 rounded-xl px-3 py-2 bg-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-medium"
                  />
                  <p className="text-[10px] text-purple-700 mt-1">
                    เมื่อค้นหาเลขคดีดำเดิมนี้ ระบบจะค้นพบสำนวนนี้ด้วย
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-purple-900 mb-1">
                    หมายเลขคดีแดงเดิม (ถ้ามี)
                  </label>
                  <input
                    type="text"
                    placeholder="เช่น อ.234/2569 (ถ้าศาลมีคำพิพากษาบางส่วน)"
                    value={originalRedCaseNo}
                    onChange={(e) => setOriginalRedCaseNo(e.target.value)}
                    className="w-full text-xs border border-purple-300 rounded-xl px-3 py-2 bg-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-purple-900 mb-1 flex items-center justify-between">
                    <span>ข้อมูลเลขรับ ส.1 (สารบบรับสำนวน) *</span>
                    <span className="text-[10px] text-purple-700 font-semibold bg-purple-100 px-1.5 py-0.2 rounded">
                      🔗 เลขเชื่อมโยง
                    </span>
                  </label>
                  <input
                    type="text"
                    placeholder="เช่น 124/2569 หรือ ส.1 124/2569"
                    value={receivedNumberS1}
                    onChange={(e) => setReceivedNumberS1(e.target.value)}
                    className="w-full text-xs border border-purple-300 rounded-xl px-3 py-2 bg-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-bold text-slate-800"
                  />
                  <p className="text-[10px] text-purple-700 mt-1">
                    ใช้ค้นหาสำนวนที่เชื่อมโยงกันด้วยเลข ส.1
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-purple-900 mb-1 flex items-center justify-between">
                    <span>ข้อมูลเลขฟ้อง ส.4 (สารบบการยื่นฟ้อง) *</span>
                    <span className="text-[10px] text-purple-700 font-semibold bg-purple-100 px-1.5 py-0.2 rounded">
                      🔗 เลขเชื่อมโยง
                    </span>
                  </label>
                  <input
                    type="text"
                    placeholder="เช่น 45/2569 หรือ ส.4 45/2569"
                    value={filingNumberS4}
                    onChange={(e) => setFilingNumberS4(e.target.value)}
                    className="w-full text-xs border border-purple-300 rounded-xl px-3 py-2 bg-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-bold text-slate-800"
                  />
                  <p className="text-[10px] text-purple-700 mt-1">
                    ใช้ค้นหาสำนวนที่เชื่อมโยงกันด้วยเลข ส.4
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-purple-900 mb-1">
                    วันที่ศาลสั่งแยกฟ้อง
                  </label>
                  <input
                    type="date"
                    value={severedOrderDate}
                    onChange={(e) => setSeveredOrderDate(e.target.value)}
                    className="w-full text-xs border border-purple-300 rounded-xl px-3 py-2 bg-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-purple-900 mb-1">
                    กำหนดเวลายื่นฟ้องใหม่ตามคำสั่งศาล
                  </label>
                  <input
                    type="date"
                    value={severedDeadlineDate}
                    onChange={(e) => setSeveredDeadlineDate(e.target.value)}
                    className="w-full text-xs border border-purple-300 rounded-xl px-3 py-2 bg-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-purple-900 mb-1">
                  หมายเหตุ / เหตุผลที่ศาลสั่งแยกฟ้อง
                </label>
                <input
                  type="text"
                  placeholder="เช่น จำเลยที่ 2 ให้การปฏิเสธ ศาลสั่งให้พนักงานอัยการแยกฟ้องภายใน 15 วัน"
                  value={severedNotes}
                  onChange={(e) => setSeveredNotes(e.target.value)}
                  className="w-full text-xs border border-purple-300 rounded-xl px-3 py-2 bg-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>
          )}

          {/* Row 1: Filing date & Case Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                วันที่ยื่นฟ้อง (สำหรับแยกสำนวนรายวัน) *
              </label>
              <input
                ref={filingDateInputRef}
                type="date"
                required
                value={filingDate}
                onChange={(e) => setFilingDate(e.target.value)}
                className={`w-full text-xs border rounded-xl px-3 py-2 focus:bg-white focus:outline-hidden focus:ring-2 font-medium ${
                  filingAfterJudgmentAnomaly.isAnomalous
                    ? 'border-2 border-cyan-600 bg-cyan-50 text-cyan-950 ring-2 ring-cyan-300 focus:ring-cyan-600'
                    : 'border-slate-300 bg-slate-50 focus:ring-amber-500'
                }`}
              />
              <span className="text-[10px] text-slate-500">
                {formatThaiDate(filingDate, { short: false })}
              </span>
              {filingAfterJudgmentAnomaly.isAnomalous && (
                <div className="flex items-start gap-2 text-xs text-cyan-950 bg-cyan-50 border-2 border-cyan-600 rounded-xl p-2.5 mt-1.5 shadow-2xs animate-in fade-in">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-cyan-700 mt-0.5" />
                  <div>
                    <span className="font-bold text-cyan-900 block">
                      มีข้อมูลผิดปกติ: วันที่ฟ้องอยู่หลังวันพิพากษา
                    </span>
                    <span className="text-[11px] text-cyan-900">
                      จะพิพากษาก่อนฟ้องไม่ได้ (พิพากษา {formatThaiDate(judgmentDate, { short: true })})
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ประเภทคดี *
              </label>
              <select
                value={caseType}
                onChange={(e) => setCaseType(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-medium"
              >
                <option value="อาญา">คดีอาญา</option>
                <option value="แพ่ง">คดีแพ่ง</option>
                <option value="ผู้บริโภค">คดีผู้บริโภค (ผบ.)</option>
                <option value="ปกครอง">คดีปกครอง</option>
                <option value="แรงงาน">คดีแรงงาน</option>
                <option value="เยาวชนและครอบครัว">คดีเยาวชนและครอบครัว</option>
                <option value="ล้มละลาย">คดีล้มละลาย</option>
              </select>
            </div>
          </div>

          {/* Row 2: Black & Red Case No. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                หมายเลขคดีดำ *
              </label>
              <input
                ref={blackCaseNoInputRef}
                type="text"
                required
                placeholder="เช่น อ.452/2569"
                value={blackCaseNo}
                onChange={(e) => setBlackCaseNo(e.target.value)}
                className={`w-full text-xs border rounded-xl px-3 py-2 focus:outline-hidden focus:ring-2 font-bold ${
                  duplicateMatchByField.blackCaseNo
                    ? 'border-2 border-indigo-500 bg-indigo-50/40 text-indigo-950 focus:ring-indigo-500'
                    : 'border-slate-300 focus:ring-amber-500'
                }`}
              />
              {duplicateMatchByField.blackCaseNo && (
                <div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-indigo-900 bg-indigo-50 border border-indigo-300 rounded-lg px-2.5 py-1.5 leading-snug">
                  <AlertTriangle className="w-3.5 h-3.5 text-indigo-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>พบเลขคดีดำซ้ำ ({duplicateMatchByField.blackCaseNo.matchedCases.length} สำนวน):</strong>{' '}
                    {duplicateMatchByField.blackCaseNo.matchedCases
                      .slice(0, 2)
                      .map((m) => `ดำ ${m.blackCaseNo} (จำเลย: ${m.defendant || '-'})`)
                      .join(', ')}
                    {duplicateMatchByField.blackCaseNo.matchedCases.length > 2
                      ? ` และอีก ${duplicateMatchByField.blackCaseNo.matchedCases.length - 2} สำนวน`
                      : ''}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span>หมายเลขคดีแดง</span>
                  {redCaseNo && (
                    <span className="text-[10px] text-rose-700 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200 font-semibold">
                      แดง {redCaseNo}
                    </span>
                  )}
                </span>
                <span className="text-[10px] text-slate-400 font-normal">
                  {hasJudgment ? 'จำเป็นเมื่อมีคำพิพากษา' : 'ไม่บังคับ (ยังไม่มีคำพิพากษา/จำเลยปฏิเสธ)'}
                </span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder={hasJudgment ? 'เช่น อ.891/2569' : 'ไม่บังคับ (รอกำหนดเมื่อศาลมีคำพิพากษา)'}
                  value={redCaseNo}
                  onChange={(e) => setRedCaseNo(e.target.value)}
                  className={`w-full text-xs border rounded-xl px-3 py-2 focus:outline-hidden focus:ring-2 ${
                    duplicateMatchByField.redCaseNo
                      ? 'border-2 border-indigo-500 bg-indigo-50/40 text-indigo-950 font-bold focus:ring-indigo-500 pr-24'
                      : redCaseNo
                        ? 'border-rose-300 bg-rose-50/20 text-rose-900 font-bold focus:ring-rose-400 pr-24'
                        : 'border-slate-300 focus:ring-amber-500'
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
              {duplicateMatchByField.redCaseNo && (
                <div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-indigo-900 bg-indigo-50 border border-indigo-300 rounded-lg px-2.5 py-1.5 leading-snug">
                  <AlertTriangle className="w-3.5 h-3.5 text-indigo-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>พบเลขคดีแดงซ้ำ ({duplicateMatchByField.redCaseNo.matchedCases.length} สำนวน):</strong>{' '}
                    {duplicateMatchByField.redCaseNo.matchedCases
                      .slice(0, 2)
                      .map((m) => `ดำ ${m.blackCaseNo} / แดง ${m.redCaseNo} (จำเลย: ${m.defendant || '-'})`)
                      .join(', ')}
                    {duplicateMatchByField.redCaseNo.matchedCases.length > 2
                      ? ` และอีก ${duplicateMatchByField.redCaseNo.matchedCases.length - 2} สำนวน`
                      : ''}
                  </span>
                </div>
              )}
              <p className="text-[10px] text-slate-400 mt-1">
                {redCaseNo
                  ? 'หากคดีนี้ยังไม่มีคำพิพากษาหรือกรอกเลขแดงผิด สามารถกดปุ่ม "ลบเลขแดง" เพื่อล้างค่าได้ทันที'
                  : 'สำนวนที่ยังไม่มีคำพิพากษาหรือจำเลยปฏิเสธ สามารถเว้นว่างไว้ได้'}
              </p>
            </div>
          </div>

          {/* Row 2.5: OAG Case Docket Numbers (เลขรับ ส.1 และ เลขฟ้อง ส.4) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/70 p-3 rounded-xl border border-slate-200/80">
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                  <span>ข้อมูลเลขรับ ส.1</span>
                </span>
                <span className="text-[10px] text-slate-400 font-normal">สารบบรับสำนวน</span>
              </label>
              <input
                type="text"
                placeholder="เช่น 124/2569 หรือ ส.1 124/2569"
                value={receivedNumberS1}
                onChange={(e) => setReceivedNumberS1(e.target.value)}
                className={`w-full text-xs border rounded-xl px-3 py-2 bg-white focus:outline-hidden focus:ring-2 font-medium ${
                  duplicateMatchByField.receivedNumberS1
                    ? 'border-2 border-indigo-500 bg-indigo-50/40 text-indigo-950 focus:ring-indigo-500'
                    : 'border-slate-300 focus:ring-amber-500'
                }`}
              />
              {duplicateMatchByField.receivedNumberS1 && (
                <div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-indigo-900 bg-indigo-50 border border-indigo-300 rounded-lg px-2.5 py-1.5 leading-snug">
                  <AlertTriangle className="w-3.5 h-3.5 text-indigo-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>พบเลข ส.1 ซ้ำ ({duplicateMatchByField.receivedNumberS1.matchedCases.length} สำนวน):</strong>{' '}
                    {duplicateMatchByField.receivedNumberS1.matchedCases
                      .slice(0, 2)
                      .map((m) => `ดำ ${m.blackCaseNo} (จำเลย: ${m.defendant || '-'})`)
                      .join(', ')}
                    {duplicateMatchByField.receivedNumberS1.matchedCases.length > 2
                      ? ` และอีก ${duplicateMatchByField.receivedNumberS1.matchedCases.length - 2} สำนวน`
                      : ''}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span>ข้อมูลเลขฟ้อง ส.4</span>
                </span>
                <span className="text-[10px] text-slate-400 font-normal">สารบบการยื่นฟ้อง</span>
              </label>
              <input
                type="text"
                placeholder="เช่น 45/2569 หรือ ส.4 45/2569"
                value={filingNumberS4}
                onChange={(e) => setFilingNumberS4(e.target.value)}
                className={`w-full text-xs border rounded-xl px-3 py-2 bg-white focus:outline-hidden focus:ring-2 font-medium ${
                  duplicateMatchByField.filingNumberS4
                    ? 'border-2 border-indigo-500 bg-indigo-50/40 text-indigo-950 focus:ring-indigo-500'
                    : 'border-slate-300 focus:ring-amber-500'
                }`}
              />
              {duplicateMatchByField.filingNumberS4 && (
                <div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-indigo-900 bg-indigo-50 border border-indigo-300 rounded-lg px-2.5 py-1.5 leading-snug">
                  <AlertTriangle className="w-3.5 h-3.5 text-indigo-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>พบเลข ส.4 ซ้ำ ({duplicateMatchByField.filingNumberS4.matchedCases.length} สำนวน):</strong>{' '}
                    {duplicateMatchByField.filingNumberS4.matchedCases
                      .slice(0, 2)
                      .map((m) => `ดำ ${m.blackCaseNo} (จำเลย: ${m.defendant || '-'})`)
                      .join(', ')}
                    {duplicateMatchByField.filingNumberS4.matchedCases.length > 2
                      ? ` และอีก ${duplicateMatchByField.filingNumberS4.matchedCases.length - 2} สำนวน`
                      : ''}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Row 3: Court & Case Owner Prosecutor (อัยการเจ้าของสำนวน - เด่นชัดเจน) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ศาลที่ฟ้องคดี *
              </label>
              <input
                type="text"
                required
                placeholder="เช่น ศาลจังหวัดเพชรบุรี, ศาลแขวงเพชรบุรี"
                value={court}
                onChange={(e) => setCourt(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-medium"
              />
            </div>

            {/* อัยการเจ้าของสำนวน (ผู้รับผิดชอบสำนวนหลัก - ปรับให้ชัดเจน เด่นชัด) */}
            <div className="bg-indigo-50/80 p-3 rounded-xl border-2 border-indigo-300 space-y-1.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                  <span className="text-sm">👔</span>
                  <span className="font-['Prompt']">อัยการเจ้าของสำนวน *</span>
                </label>
                <span className="text-[10px] text-indigo-800 bg-indigo-100 font-bold px-2 py-0.5 rounded-full border border-indigo-200">
                  ผู้รับผิดชอบสำนวนหลัก
                </span>
              </div>
              <ProsecutorSmartInput
                required
                readOnly={readOnly}
                placeholder="ชื่ออัยการเจ้าของสำนวน หรือพิมพ์ชื่อย่อ / คลิกแท็บตัวเลือก"
                value={responsiblePerson}
                onChange={setResponsiblePerson}
                prosecutors={prosecutors}
                canManageProsecutors={!readOnly && !!onSaveProsecutor}
                onQuickAddProsecutor={onSaveProsecutor}
                onDeleteProsecutor={onDeleteProsecutor}
                onOpenDirectoryManager={onOpenProsecutorDirectory}
                compactTabs
                inputClassName="w-full text-xs border border-indigo-300 rounded-lg px-2.5 py-1.5 bg-white text-indigo-950 font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-2xs"
              />
              <p className="text-[10px] text-indigo-700">
                ระบุชื่อพนักงานอัยการเจ้าของสำนวน พิมพ์ชื่อย่อหรือคลิกแท็บตัวเลือกด้านบนได้เลย
              </p>
            </div>
          </div>

          {/* อัยการเวรชี้ (เวรศาลประจำวัน) - ปรับช่องกรอกให้เล็กลง ดูสบายตา ไม่เกะกะ */}
          <div className="p-2 bg-slate-50/60 rounded-xl border border-slate-200/80 space-y-1.5 text-slate-700">
            <div className="flex items-center justify-between text-xs">
              <label className="font-medium text-slate-700 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-['Prompt'] text-[11px]">อัยการเวรชี้ (เวรศาลประจำวัน)</span>
              </label>
              <div className="flex items-center gap-1.5">
                {onDutyOfficersOnFilingDate.length > 0 && (
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-slate-400 hidden sm:inline">ตรงวันฟ้อง:</span>
                    {onDutyOfficersOnFilingDate.map((off: any, idx: number) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setProsecutorName(off.name)}
                        className="text-[10px] text-slate-600 hover:text-indigo-700 bg-white hover:bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded transition cursor-pointer"
                        title={`เลือก ${off.name} (${off.role})`}
                      >
                        + {off.name}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setIsDutyPickerOpen(true)}
                  className="text-[10px] text-slate-500 hover:text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded transition cursor-pointer flex items-center gap-0.5"
                  title="เปิดหน้าต่างเลือกรายชื่ออัยการเวรชี้จากตารางเวรชี้แต่ละเดือน"
                >
                  <UserCheck className="w-2.5 h-2.5 text-slate-400" />
                  <span>เลือกจากตารางเวรชี้</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {monthsOfficersData.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setProsecutorName(e.target.value);
                  }}
                  className="w-1/3 text-[11px] border border-slate-200 rounded-lg px-2 py-1 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-300 cursor-pointer truncate"
                >
                  <option value="">— ดึงจากตารางเวรชี้ —</option>
                  {monthsOfficersData.map((m: any) => (
                    <optgroup key={m.monthYear} label={`ตารางเวรชี้ ${m.monthNameThai}`}>
                      {m.officers.map((off: any, oIdx: number) => (
                        <option key={oIdx} value={off.name}>
                          {off.name} ({off.role})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              )}
              <div className="flex-1">
                <ProsecutorSmartInput
                  readOnly={readOnly}
                  placeholder="ชื่ออัยการเวรชี้ หรือพิมพ์ชื่อย่อ เช่น ธพ"
                  value={prosecutorName}
                  onChange={setProsecutorName}
                  prosecutors={prosecutors}
                  canManageProsecutors={false}
                  compactTabs
                  maxTabsShown={6}
                  inputClassName="w-full text-[11px] border border-slate-200 rounded-lg px-2.5 py-1 bg-white text-slate-700 focus:outline-hidden focus:ring-1 focus:ring-slate-300 font-normal"
                />
              </div>
            </div>
          </div>

          {/* สถานะการเสนอเวรชี้ (สามารถติ๊กเสนอ หรือแก้ไขข้อมูล/ยกเลิกได้) */}
          <div className={`p-3 rounded-xl border transition ${
            isSubmittedToDuty
              ? 'bg-blue-50/80 border-blue-300'
              : 'bg-slate-50/60 border-slate-200'
          }`}>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isSubmittedToDuty}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIsSubmittedToDuty(checked);
                    if (checked) {
                      if (!submittedToDutyDate) setSubmittedToDutyDate(getTodayString());
                      if (!submittedToDutyOfficer) setSubmittedToDutyOfficer(prosecutorName || '');
                    }
                  }}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                />
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5 font-['Prompt']">
                  <Send className="w-3.5 h-3.5 text-blue-600" />
                  <span>สำนวนนี้เสนอเวรชี้แล้ว</span>
                  {isSubmittedToDuty && (
                    <span className="text-[10px] bg-blue-600 text-white font-bold px-2 py-0.5 rounded-full shadow-2xs">
                      เสนอแล้ว
                    </span>
                  )}
                </span>
              </label>
              <span className="text-[10px] text-slate-500 hidden sm:inline">
                (สำนวนยังคงคุมระยะเวลาอุทธรณ์ตามปกติ)
              </span>
            </div>

            {isSubmittedToDuty && (
              <div className="mt-2.5 pt-2.5 border-t border-blue-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    วันที่เสนอเวรชี้
                  </label>
                  <input
                    type="date"
                    value={submittedToDutyDate}
                    onChange={(e) => setSubmittedToDutyDate(e.target.value)}
                    className="w-full text-xs border border-blue-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    ชื่ออัยการเวรชี้ที่เสนอ
                  </label>
                  <input
                    type="text"
                    value={submittedToDutyOfficer}
                    onChange={(e) => setSubmittedToDutyOfficer(e.target.value)}
                    placeholder="ชื่ออัยการเวรชี้ (หรือดึงจากเวรชี้ข้างต้น)"
                    className="w-full text-xs border border-blue-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    หมายเหตุการเสนอเวรชี้ (ถ้ามี)
                  </label>
                  <input
                    type="text"
                    value={submittedToDutyNotes}
                    onChange={(e) => setSubmittedToDutyNotes(e.target.value)}
                    placeholder="เช่น เสนอพร้อมสำนวนฟ้อง, ตรวจสอบคำให้การ"
                    className="w-full text-xs border border-blue-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* ช่องกรอกจำเลย (ลบช่องโจทก์ออกตามที่ผู้ใช้ร้องขอ เนื่องจากเป็นพนักงานอัยการอยู่แล้วทุกสำนวน) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              จำเลย *
            </label>
            <input
              type="text"
              required
              placeholder="ชื่อจำเลย"
              value={defendant}
              onChange={(e) => setDefendant(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-medium"
            />
          </div>

          {/* SECTION A: Judgment Section */}
          {defendantPlea !== 'confessed' && (
            <div className="bg-emerald-50/70 border border-emerald-300 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasJudgment}
                  onChange={(e) => {
                    const val = e.target.checked;
                    setHasJudgment(val);
                    if (!val) {
                      setJudgmentDate('');
                      setJudgmentOutcome('');
                    } else if (!judgmentDate) {
                      setJudgmentDate(caseItem.judgmentDate || getTodayString());
                    }
                  }}
                  className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                />
                <span className="text-xs font-bold text-slate-800">
                  {hasJudgment
                    ? 'ศาลมีคำพิพากษาแล้ว (กรอกวันและผลคำพิพากษาด้านล่าง เพื่อเริ่มคุมระยะเวลาอุทธรณ์ 1 เดือน)'
                    : 'สำนวนนี้ยังไม่กรอกคำพิพากษา / ศาลยังไม่อ่านคำพิพากษา (ติ๊กถูกหากต้องการกรอกคำพิพากษา)'}
                </span>
              </label>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${hasJudgment ? 'bg-emerald-200 text-emerald-900 font-bold' : 'bg-slate-200 text-slate-700'}`}>
                {hasJudgment ? 'กรอกคำพิพากษาแล้ว' : 'ยังไม่กรอกคำพิพากษา'}
              </span>
            </div>
          )}

          {(hasJudgment || defendantPlea === 'confessed') ? (
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-3 animate-in fade-in">
              {defendantPlea === 'confessed' && (
                <div className="flex items-center justify-between pb-2 border-b border-amber-200 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-yellow-400 text-yellow-950 flex items-center justify-center text-xs font-bold">
                      🟡
                    </span>
                    <span className="text-xs font-bold text-amber-950">
                      จำเลยรับสารภาพ — วันที่ศาลอ่านคำพิพากษา (คำพิพากษากรอกทีหลังได้)
                    </span>
                  </div>
                  <span className="text-[10px] text-amber-800 bg-amber-200/80 px-2 py-0.5 rounded-full font-medium">
                    {judgmentOutcome.trim() || fullJudgmentText.trim() ? 'กรอกคำพิพากษาแล้ว' : 'คำพิพากษากรอกทีหลังได้'}
                  </span>
                </div>
              )}

              {/* กรณีมีจำเลยหลายคน และบางคนให้การปฏิเสธ (ป.วิ.อ. ม.176 ศาลสั่งแยกฟ้อง) */}
              <div className="bg-gradient-to-r from-purple-50/90 via-indigo-50/70 to-amber-50/50 border-2 border-purple-300 rounded-xl p-3.5 space-y-3 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-purple-200">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-purple-700 text-white flex items-center justify-center text-xs font-bold shadow-xs shrink-0">
                      👥
                    </span>
                    <div>
                      <h4 className="text-xs font-bold text-purple-950 font-['Prompt'] flex items-center gap-1.5">
                        <span>กรณีจำเลยหลายคน: บางคนรับสารภาพ และบางคนปฏิเสธ (ป.วิ.อ. ม.176)</span>
                      </h4>
                      <p className="text-[11px] text-purple-800">
                        หากศาลสั่งให้แยกฟ้องจำเลยที่ปฏิเสธ ระบบจะเชื่อมโยงกับระบบแยกฟ้อง และเริ่มเตือนภายใน 7 วัน
                      </p>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 rounded-lg border border-purple-300 shadow-2xs hover:bg-purple-50 transition shrink-0">
                    <input
                      type="checkbox"
                      checked={hasPartialDenial}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setHasPartialDenial(checked);
                        setHasMultipleDefendants(checked);
                        if (checked) {
                          setHasPendingSeveredFiling(true);
                          const ordDate = judgmentDate || filingDate || getTodayString();
                          setSeveredFilingOrderDate(ordDate);
                          setSeveredFilingDeadline(calculateSeveredDeadline(ordDate, severedFilingDaysLimit).deadlineDate);
                          if (!confessedDefendants && defendant) {
                            setConfessedDefendants(`จำเลยที่ 1 (หรือระบุชื่อ)`);
                          }
                          if (!deniedDefendants) {
                            setDeniedDefendants(`จำเลยที่ 2 (ที่ให้การปฏิเสธ)`);
                          }
                        }
                      }}
                      className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500 border-purple-300"
                    />
                    <span className="text-xs font-bold text-purple-950 font-['Prompt']">
                      มีจำเลยหลายคน & บางคนปฏิเสธ
                    </span>
                  </label>
                </div>

                {hasPartialDenial && (
                  <div className="space-y-3 pt-1 animate-in fade-in">
                    {/* ข้อมูลจำเลยที่รับสารภาพ & จำเลยที่ปฏิเสธ */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-yellow-950 mb-1 flex items-center gap-1">
                          <span>🟡 จำเลยที่รับสารภาพ</span>
                          <span className="text-[10px] text-yellow-800">(มีคำพิพากษา/คุมอุทธรณ์)</span>
                        </label>
                        <input
                          type="text"
                          placeholder="เช่น จำเลยที่ 1 นายก... หรือระบุชื่อ"
                          value={confessedDefendants}
                          onChange={(e) => setConfessedDefendants(e.target.value)}
                          className="w-full text-xs border border-yellow-400 bg-white rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:ring-2 focus:ring-yellow-500 font-medium text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-orange-950 mb-1 flex items-center gap-1">
                          <span>🟠 จำเลยที่ปฏิเสธ</span>
                          <span className="text-[10px] text-orange-800 font-bold">(ต้องแยกฟ้องใหม่) *</span>
                        </label>
                        <input
                          type="text"
                          placeholder="เช่น จำเลยที่ 2 นายข... (ที่ศาลสั่งแยกฟ้อง)"
                          value={deniedDefendants}
                          onChange={(e) => setDeniedDefendants(e.target.value)}
                          className="w-full text-xs border border-orange-400 bg-white rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:ring-2 focus:ring-orange-500 font-semibold text-orange-950"
                        />
                      </div>
                    </div>

                    {/* ตัวเลือกคำสั่งศาลให้แยกฟ้อง */}
                    <div className="bg-white/80 p-3 rounded-lg border border-purple-200 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-purple-950">
                          <input
                            type="checkbox"
                            checked={hasPendingSeveredFiling}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setHasPendingSeveredFiling(checked);
                              if (checked && !severedFilingOrderDate) {
                                const ordDate = judgmentDate || filingDate || getTodayString();
                                setSeveredFilingOrderDate(ordDate);
                                setSeveredFilingDeadline(calculateSeveredDeadline(ordDate, severedFilingDaysLimit).deadlineDate);
                              }
                            }}
                            className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500 border-purple-300"
                          />
                          <span>⚖️ ศาลมีคำสั่งให้พนักงานอัยการแยกฟ้องจำเลยที่ปฏิเสธ (ป.วิ.อ. ม.176 วรรคสอง)</span>
                        </label>
                        <span className="text-[10px] font-bold bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full border border-purple-200">
                          กำหนด {severedFilingDaysLimit} วัน
                        </span>
                      </div>

                      {hasPendingSeveredFiling && (
                        <div className="pt-2 border-t border-purple-100 space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-xs font-semibold text-purple-950">
                                  วันที่ศาลสั่งแยกฟ้อง
                                </label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const today = getTodayString();
                                    setSeveredFilingOrderDate(today);
                                    setSeveredFilingDeadline(calculateSeveredDeadline(today, severedFilingDaysLimit).deadlineDate);
                                  }}
                                  className="text-[10px] text-purple-700 hover:text-purple-950 underline cursor-pointer"
                                >
                                  ใช้วันนี้
                                </button>
                              </div>
                              <input
                                type="date"
                                value={severedFilingOrderDate}
                                onChange={(e) => {
                                  const ord = e.target.value;
                                  setSeveredFilingOrderDate(ord);
                                  if (ord) {
                                    setSeveredFilingDeadline(calculateSeveredDeadline(ord, severedFilingDaysLimit).deadlineDate);
                                  }
                                }}
                                className="w-full text-xs border border-purple-300 rounded-lg px-2.5 py-1.5 bg-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-medium"
                              />

                              {/* ตัวเลือกระยะเวลาตามคำสั่งศาล: ภายใน 7 วัน หรือ ภายใน 15 วัน */}
                              <div className="mt-2 p-1.5 bg-purple-100/70 rounded-lg border border-purple-200 flex items-center justify-between gap-1.5">
                                <span className="text-[11px] font-bold text-purple-950 shrink-0">
                                  คำสั่งศาล:
                                </span>
                                <div className="flex items-center gap-1.5 flex-1 justify-end">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSeveredFilingDaysLimit(7);
                                      const ord = severedFilingOrderDate || judgmentDate || filingDate || getTodayString();
                                      if (ord) {
                                        setSeveredFilingDeadline(calculateSeveredDeadline(ord, 7).deadlineDate);
                                      }
                                    }}
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
                                      severedFilingDaysLimit === 7
                                        ? 'bg-purple-700 text-white shadow-2xs'
                                        : 'bg-white text-purple-900 border border-purple-300 hover:bg-purple-50'
                                    }`}
                                    title="ศาลสั่งให้พนักงานอัยการแยกฟ้องภายใน 7 วัน"
                                  >
                                    <span>⚡ ภายใน 7 วัน</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSeveredFilingDaysLimit(15);
                                      const ord = severedFilingOrderDate || judgmentDate || filingDate || getTodayString();
                                      if (ord) {
                                        setSeveredFilingDeadline(calculateSeveredDeadline(ord, 15).deadlineDate);
                                      }
                                    }}
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
                                      severedFilingDaysLimit === 15
                                        ? 'bg-purple-700 text-white shadow-2xs'
                                        : 'bg-white text-purple-900 border border-purple-300 hover:bg-purple-50'
                                    }`}
                                    title="ศาลสั่งให้พนักงานอัยการแยกฟ้องภายใน 15 วัน"
                                  >
                                    <span>⚡ ภายใน 15 วัน</span>
                                  </button>
                                </div>
                              </div>
                            </div>

                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-xs font-semibold text-purple-950 flex items-center gap-1">
                                  <span>กำหนดเวลายื่นแยกฟ้อง (เตือนภายใน {severedFilingDaysLimit} วัน) *</span>
                                </label>
                                <span className="text-[10px] text-rose-700 font-bold bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                                  {severedFilingDaysLimit} วัน
                                </span>
                              </div>
                              <input
                                type="date"
                                value={severedFilingDeadline}
                                onChange={(e) => setSeveredFilingDeadline(e.target.value)}
                                className="w-full text-xs border border-purple-300 rounded-lg px-2.5 py-1.5 bg-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-bold text-rose-700"
                              />
                              {severedFilingDeadline && (
                                <span className="text-[10px] text-purple-800 block mt-0.5 font-medium">
                                  ครบกำหนด: {formatThaiDate(severedFilingDeadline, { short: false })}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* สถานะการยื่นแยกฟ้อง */}
                          <div className="p-2.5 bg-purple-50 rounded-lg border border-purple-200 space-y-2">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="flex items-center gap-3 flex-wrap">
                                <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-800">
                                  <input
                                    type="radio"
                                    name="editSeveredStatusRadio"
                                    checked={!isSeveredFilingCompleted}
                                    onChange={() => setIsSeveredFilingCompleted(false)}
                                    className="text-purple-600 focus:ring-purple-500"
                                  />
                                  <span>⏳ รอแยกฟ้อง (ระบบจะเตือนนับถอยหลัง {severedFilingDaysLimit} วัน)</span>
                                </label>

                                <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-800">
                                  <input
                                    type="radio"
                                    name="editSeveredStatusRadio"
                                    checked={isSeveredFilingCompleted}
                                    onChange={() => setIsSeveredFilingCompleted(true)}
                                    className="text-emerald-600 focus:ring-emerald-500"
                                  />
                                  <span>✅ แยกฟ้องเสร็จแล้ว (เฉพาะจำเลยที่ปฏิเสธ)</span>
                                </label>
                              </div>

                              {isSeveredFilingCompleted && (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs text-slate-600 shrink-0">คดีดำที่แยกฟ้อง:</span>
                                  <input
                                    type="text"
                                    placeholder="เช่น อ.125/2569"
                                    value={severedNewBlackCaseNo}
                                    onChange={(e) => setSeveredNewBlackCaseNo(e.target.value)}
                                    className="text-xs border border-emerald-300 bg-white rounded-lg px-2 py-1 w-32 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 font-bold text-slate-800"
                                  />
                                </div>
                              )}
                            </div>
                            <div className="text-[11px] text-amber-950 bg-amber-50 border border-amber-200 rounded-md px-2 py-1">
                              🔒 <strong>แยกสถานะเด็ดขาด:</strong> การเลือก <em>"แยกฟ้องเสร็จแล้ว"</em> จะปิดเฉพาะการเตือนแยกฟ้อง 7/15 วันเท่านั้น <strong>สำนวนแรก (จำเลยรับสารภาพ) จะยังคงคุมอุทธรณ์ 1 เดือนตามปกติ</strong> จนกว่าจะติ๊ก "เสร็จสิ้นสำนวน" ด้านล่าง
                            </div>
                          </div>

                          {/* คำแนะนำการเชื่อมโยงระบบแยกฟ้อง */}
                          <div className="text-[11px] text-purple-900 bg-purple-100/70 p-2 rounded-lg border border-purple-200 flex items-start gap-1.5">
                            <span className="shrink-0 text-xs">🔗</span>
                            <div>
                              <span><strong>ระบบเชื่อมโยงหัวข้อแยกฟ้อง:</strong> สำนวนนี้จะปรากฏในแท็บ/ตัวกรอง <strong>"✂️ สำนวนที่ศาลแยกฟ้อง"</strong> และหมวดเตือน <strong>"⚖️ คดีแยกฟ้องที่สำนวนแรกยังอยู่ระหว่างคุมอุทธรณ์"</strong> โดยเชื่อมโยงผ่าน ส.1, ส.4 อัตโนมัติ</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-amber-950">
                      วันที่ศาลอ่านคำพิพากษา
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
                    type="date"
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
                    <span className="text-[10px] text-amber-800 block mt-1">
                      {formatThaiDate(judgmentDate, { short: false })}
                    </span>
                  )}
                  {filingAfterJudgmentAnomaly.isAnomalous && (
                    <div className="flex items-start gap-1.5 text-[11px] text-cyan-950 bg-cyan-50 border-2 border-cyan-600 rounded-lg p-2 mt-1.5 shadow-2xs animate-in fade-in">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-cyan-700 mt-0.5" />
                      <span>
                        <strong className="text-cyan-900">ผิดปกติ:</strong> วันพิพากษาเกิดก่อนวันฟ้อง ({formatThaiDate(filingDate, { short: true })}) — พิพากษาก่อนฟ้องไม่ได้
                      </span>
                    </div>
                  )}
                  {!filingAfterJudgmentAnomaly.isAnomalous && judgmentDelayedAfterFiling.isDelayed && (
                    <div className="mt-1.5 bg-yellow-50 border-2 border-yellow-500 rounded-lg p-2 text-[11px] text-yellow-950 space-y-1 animate-in fade-in">
                      <div className="flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-700 mt-0.5" />
                        <span>
                          <strong>ตรวจสอบวันพิพากษา:</strong> ห่างจากวันฟ้อง {judgmentDelayedAfterFiling.daysDifference} วัน (เกิน 5 วัน)
                        </span>
                      </div>
                      {filingDate && (
                        <button
                          type="button"
                          onClick={() => setJudgmentDate(filingDate)}
                          className="text-[10.5px] font-bold text-amber-950 bg-yellow-200 hover:bg-yellow-300 border border-yellow-500 px-2 py-0.5 rounded-md transition cursor-pointer"
                        >
                          ใช้วันเดียวกับวันที่ฟ้อง ({formatThaiDate(filingDate, { short: true })})
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-950 mb-1 flex items-center justify-between">
                    <span>หมายเลขคดีแดง (ถ้าทราบ)</span>
                    <span className="text-[10px] text-rose-700 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200">
                      เชื่อมโยงเลขแดง
                    </span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="เช่น อ.891/2569"
                      value={redCaseNo}
                      onChange={(e) => setRedCaseNo(e.target.value)}
                      className="w-full text-xs border border-rose-300 rounded-xl px-3 py-2 pr-24 bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-500 font-bold text-rose-800"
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
                  <span className="text-[10px] text-slate-500 block mt-1">
                    {redCaseNo ? `เชื่อมโยง: แดง ${redCaseNo}` : 'ระบุเมื่อศาลตัดสิน หรือเว้นว่างหากยังไม่มี'}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-950 mb-1">
                    วันครบกำหนดอุทธรณ์ 1 เดือน (คำนวณอัตโนมัติ)
                  </label>
                  <div className="text-sm font-bold text-rose-700 bg-white border border-rose-300 rounded-xl px-3 py-2 flex items-center justify-between min-h-[38px]">
                    <span>
                      {deadlineInfo.deadlineDate
                        ? formatThaiDate(deadlineInfo.deadlineDate, { short: false })
                        : judgmentDate
                          ? formatThaiDate(calculateAppealDeadline(judgmentDate).deadlineDate, { short: false })
                          : 'กรุณาระบุวันพิพากษา'}
                    </span>
                    {(deadlineInfo.deadlineDate || judgmentDate) && (
                      <span className="text-[10px] font-normal text-rose-600 bg-rose-50 px-2 py-0.5 rounded">
                        1 เดือน
                      </span>
                    )}
                  </div>
                  {(deadlineInfo.isAdjustedForWeekend || (judgmentDate && calculateAppealDeadline(judgmentDate).isAdjustedForWeekend)) && (
                    <span className="text-[10px] text-amber-700 font-medium block mt-1">
                      ⚡ วันครบกำหนดเดิมตรงกับวันหยุดเสาร์-อาทิตย์ กฎหมายเลื่อนเป็นวันทำการถัดไป
                    </span>
                  )}
                </div>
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
                  <span className="text-[10px] text-slate-400">เลือกผลด่วน หรือพิมพ์/วางข้อความคำพิพากษา (เว้นว่างไว้กรอกทีหลังได้)</span>
                </div>

                {/* Quick suggestion chips */}
                <div className="flex flex-wrap gap-1 mb-2">
                  {['ลงโทษตามฟ้อง', 'จำคุก รอการลงโทษ', 'ยกฟ้อง', 'รอการกำหนดโทษ', 'จำคุก ไม่รอลงอาญา', 'ปรับอย่างเดียว', 'ยอมความ / ถอนฟ้อง'].map((suggestion) => (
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
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300'
                      }`}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={4}
                  placeholder="ระบุหรือวางข้อความคำพิพากษา เช่น ลงโทษตามฟ้อง จำคุก 2 ปี ปรับ 50,000 บาท รอการลงโทษ 2 ปี หรือเว้นว่างไว้เพื่อมากรอกทีหลังในหน้าคุมสำนวนรายวัน..."
                  value={fullJudgmentText || judgmentOutcome}
                  onChange={(e) => {
                    const val = e.target.value;
                    setJudgmentOutcome(val);
                    setFullJudgmentText(val);
                  }}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-sans leading-relaxed bg-white"
                />

                {/* Spot-Check Keywords */}
                <div className="mt-1.5 flex flex-wrap gap-1 items-center">
                  <span className="text-[10px] text-slate-500 flex items-center gap-0.5 mr-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>คำสำคัญ:</span>
                  </span>
                  {['จำคุก', 'รอการลงโทษ', 'ปรับ', 'ยกฟ้อง', 'ริบ', 'คดีแดง'].map((kw) => {
                    const combined = `${judgmentOutcome} ${fullJudgmentText}`;
                    const isFound = combined.includes(kw);
                    return (
                      <span
                        key={kw}
                        className={`text-[10px] px-2 py-0.5 rounded-full border transition flex items-center gap-0.5 ${
                          isFound
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold'
                            : 'bg-white text-slate-400 border-slate-200'
                        }`}
                      >
                        {isFound && <Check className="w-2.5 h-2.5 text-emerald-600" />}
                        <span>{kw}</span>
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* ช่องสำหรับวางรูปภาพ ที่แคปหน้าจอคำพิพากษา */}
              <div className="pt-2 border-t border-amber-200/70">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-amber-600" />
                    <span>ช่องสำหรับวางรูปภาพ ที่แคปหน้าจอคำพิพากษา</span>
                  </label>
                  <span className="text-[10px] text-slate-500">สำหรับตรวจทานว่าข้อความตรงกันไหม</span>
                </div>

                <input
                  type="file"
                  ref={judgmentFileInputRef}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      e.target.value = '';
                      if (!file.type.startsWith('image/')) return;
                      setIsProcessingPhoto(true);
                      try {
                        const compressed = await compressImageFile(file, { maxWidth: 1600, maxHeight: 2200, quality: 0.82 });
                        setJudgmentPhotoName(file.name || 'ภาพแคปคำพิพากษา.jpg');
                        setJudgmentPhotoUrl(compressed.dataUrl);
                        setHasJudgment(true);
                      } catch (err) {
                        console.error('EditCaseModal upload error:', err);
                      } finally {
                        setIsProcessingPhoto(false);
                      }
                    }
                  }}
                  accept="image/png,image/jpeg,image/webp,image/jpg"
                  className="hidden"
                />

                {isProcessingPhoto ? (
                  <div className="border-2 border-dashed border-amber-400 bg-amber-50/80 rounded-xl p-4 text-center flex flex-col items-center justify-center space-y-1.5 animate-pulse">
                    <Loader2 className="w-6 h-6 text-amber-600 animate-spin" />
                    <span className="text-xs font-bold text-amber-950">กำลังปรับขนาดและบีบอัดภาพแคปหน้าจอ...</span>
                    <span className="text-[10px] text-amber-800">ระบบรักษาความคมชัดของตัวหนังสือเพื่อให้อ่านง่ายและไม่ทำให้หน้าจอค้าง</span>
                  </div>
                ) : judgmentPhotoUrl ? (
                  <div className="bg-slate-900 text-white rounded-xl p-3 space-y-2 border border-slate-800">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 truncate max-w-[220px]">
                        <ImageIcon className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="font-semibold text-slate-200 truncate text-[11px]">
                          {judgmentPhotoName || 'ภาพแคปคำพิพากษา'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPhotoZoom((z) => Math.min(z + 0.25, 3))}
                          className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
                          title="ซูมเข้า"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotoZoom((z) => Math.max(z - 0.25, 0.5))}
                          className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
                          title="ซูมออก"
                        >
                          <ZoomOut className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotoRotation((r) => (r + 90) % 360)}
                          className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
                          title="หมุน 90 องศา"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotoHighContrast(!photoHighContrast)}
                          className={`px-1.5 py-0.5 rounded text-[10px] cursor-pointer flex items-center gap-0.5 ${
                            photoHighContrast ? 'bg-amber-500 text-slate-950 font-bold' : 'hover:bg-slate-800 text-slate-300'
                          }`}
                          title="เร่งความคมชัด"
                        >
                          <Sliders className="w-3 h-3" />
                          <span>คมชัด</span>
                        </button>
                        <div className="w-px h-3.5 bg-slate-700 mx-0.5" />
                        <button
                          type="button"
                          onClick={() => judgmentFileInputRef.current?.click()}
                          className="text-[10px] text-amber-400 hover:text-amber-300 underline cursor-pointer px-1"
                        >
                          เปลี่ยนภาพ
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setJudgmentPhotoUrl(null);
                            setJudgmentPhotoName('');
                            setJudgmentVerified(false);
                          }}
                          className="text-[10px] text-rose-400 hover:text-rose-300 underline cursor-pointer px-1"
                        >
                          ลบภาพ
                        </button>
                      </div>
                    </div>

                    {/* Image Viewer */}
                    <div className="max-h-64 overflow-auto rounded-lg bg-slate-950/80 p-2 flex items-center justify-center border border-slate-800">
                      <img
                        src={judgmentPhotoUrl}
                        alt="ภาพแคปคำพิพากษา"
                        className="max-h-56 object-contain rounded transition-transform"
                        style={{
                          transform: `scale(${photoZoom}) rotate(${photoRotation}deg)`,
                          filter: photoHighContrast ? 'contrast(175%) brightness(95%)' : 'none',
                        }}
                      />
                    </div>

                    <div className="text-[10px] text-slate-400 flex items-center justify-between">
                      <span>💡 เทียบข้อความในกล่องด้านบนกับภาพแคปหน้าจอ</span>
                      <span className="text-amber-400">กด Ctrl + V เพื่อวางภาพใหม่แทนได้</span>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => judgmentFileInputRef.current?.click()}
                    className="border-2 border-dashed border-amber-300 hover:border-amber-500 rounded-xl p-3.5 text-center cursor-pointer transition bg-amber-50/40 hover:bg-amber-50/80 flex flex-col items-center group"
                  >
                    <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 group-hover:bg-amber-500 group-hover:text-white flex items-center justify-center mb-1.5 transition shadow-2xs">
                      <Upload className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-bold text-slate-800 font-['Prompt']">
                      วางภาพแคปหน้าจอคำพิพากษาที่นี่ (กด Ctrl + V)
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      แคปหน้าจอคำพิพากษาแล้วกด <strong className="text-amber-700 font-bold">Ctrl + V</strong> หรือคลิกเพื่อเลือกไฟล์รูปภาพ
                    </div>
                  </div>
                )}

                {/* Verified Checkbox */}
                <div className="mt-2.5 p-2.5 bg-emerald-50/60 border border-emerald-200 rounded-xl flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={judgmentVerified}
                      onChange={(e) => setJudgmentVerified(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-emerald-950">
                      ตรวจทานแล้ว: ข้อความคำพิพากษาที่คัดลอกมาตรงกับภาพแคปหน้าจอ
                    </span>
                  </label>
                  {judgmentVerified && (
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Check className="w-3 h-3 text-emerald-700" />
                      <span>ผ่านการตรวจทาน</span>
                    </span>
                  )}
                </div>
              </div>

              {/* การขยายระยะเวลาอุทธรณ์ */}
              <div className="pt-3 border-t border-amber-200/80">
                <div className="flex items-center justify-between mb-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasExtension}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setHasExtension(checked);
                        if (checked && !extendedDeadline) {
                          try {
                            const baseDate = deadlineInfo.deadlineDate || judgmentDate || getTodayString();
                            const [y, m, d] = baseDate.split('-').map(Number);
                            const dt = new Date(y, m - 1, d);
                            dt.setDate(dt.getDate() + 30);
                            setExtendedDeadline(dt.toISOString().slice(0, 10));
                          } catch {
                            setExtendedDeadline('');
                          }
                        }
                      }}
                      className="rounded text-amber-600 focus:ring-amber-500 w-4 h-4 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      <span>มีการขอขยายระยะเวลาอุทธรณ์ (แก้ไขวันที่ขยายเวลาได้ที่นี่)</span>
                    </span>
                  </label>
                  {hasExtension && (
                    <span className="text-[10px] text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full font-bold">
                      ขยายครั้งที่ {extensionCount}
                    </span>
                  )}
                </div>

                {hasExtension && (
                  <div className="bg-white/90 p-3 rounded-xl border border-amber-300 space-y-3 mt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          วันครบกำหนดที่ขอขยายเวลา *
                        </label>
                        <input
                          type="date"
                          required={hasExtension}
                          value={extendedDeadline}
                          onChange={(e) => setExtendedDeadline(e.target.value)}
                          className="w-full text-xs border border-amber-300 rounded-xl px-3 py-2 bg-amber-50/20 focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-bold text-rose-800"
                        />
                        {extendedDeadline && (
                          <span className="text-[10px] text-rose-700 font-bold block mt-1">
                            วันครบกำหนดใหม่: {formatThaiDate(extendedDeadline, { short: false })}
                          </span>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          ขยายเวลาครั้งที่
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={extensionCount}
                          onChange={(e) => setExtensionCount(parseInt(e.target.value, 10) || 1)}
                          className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-medium"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="text-[11px] text-amber-900 bg-amber-100/60 p-2.5 rounded-lg flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
                <span>
                  <strong>หลักกฎหมาย:</strong> กำหนดเวลาอุทธรณ์ 1 เดือน นับแต่วันอ่านคำพิพากษา (ป.วิ.พ. 229 / ป.วิ.อ. 198)
                </span>
              </div>
            </div>
          ) : (
            /* SECTION B: Case Without Judgment (Rights Protection / Denied Plea / Next Appointments) */
            <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-4 space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-indigo-200/80">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-indigo-700" />
                  <span className="text-xs font-bold text-indigo-950 font-['Prompt']">
                    กำหนดขั้นตอนนัดของศาลและเลือกวันนัดต่อๆ ไปแทน (จำเลยให้การปฏิเสธ)
                  </span>
                </div>
                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                  ไม่บังคับใส่วันที่พิพากษา
                </span>
              </div>

              {/* Informative notice */}
              {isTemporarilyDischarged ? (
                <div className="p-2.5 bg-slate-100 border border-slate-300 rounded-lg text-xs text-slate-800 flex items-start gap-2">
                  <Info className="w-4 h-4 text-slate-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <strong>สำนวนจำหน่ายคดีชั่วคราว:</strong> ไม่บังคับกรอกวันนัดคุ้มครองสิทธิหรือวันนัดศาล สามารถเว้นว่างไว้และกดบันทึกได้ทันที จนกว่าศาลจะยกคดีขึ้นพิจารณาใหม่
                  </span>
                </div>
              ) : (
                <div className="p-2.5 bg-white border border-indigo-100 rounded-lg text-xs text-indigo-900 flex items-start gap-2">
                  <Info className="w-4 h-4 text-indigo-600 flex-shrink-0 mt-0.5" />
                  <span>
                    จำเลยให้การปฏิเสธ: ศาลยังไม่มีคำพิพากษาในวันฟ้อง ระบบจึงไม่บังคับให้ต้องเลือกวันที่พิพากษา (ยังไม่เริ่มนับกำหนดเวลาอุทธรณ์ 1 เดือน) โดยเปลี่ยนเป็นให้กำหนดนัดคุ้มครองสิทธิและเลือกวันนัดต่อๆ ไปแทน เมื่อศาลมีคำพิพากษาในอนาคต จึงค่อยมาระบุวันพิพากษาเพื่อเริ่มนับระยะเวลาอุทธรณ์ 1 เดือน
                  </span>
                </div>
              )}

              {/* Quick Preset Buttons for Primary Appointment */}
              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1.5">
                  เลือกประเภทนัดแรกอย่างรวดเร็ว:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { value: 'rights_protection', label: '🛡️ นัดคุ้มครองสิทธิ' },
                    { value: 'requisition', label: '🚚 สำนวนเบิกฟ้อง' },
                    { value: 'pre_trial', label: '📋 นัดพร้อม / ตรวจพยาน' },
                    { value: 'witness_examination', label: '🎙️ นัดสืบพยาน' },
                    { value: 'investigation', label: '🔍 นัดสืบเสาะ' },
                    { value: 'mediation', label: '🤝 นัดไกล่เกลี่ย' },
                    { value: 'judgment', label: '⚖️ นัดฟังคำพิพากษา' },
                  ].map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        setAppointmentType(preset.value as CourtAppointmentType);
                        if (preset.value === 'requisition') {
                          setIsRequisitionCase(true);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                        appointmentType === preset.value
                          ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-indigo-50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Primary Appointment Details */}
              <div className="bg-white p-3.5 rounded-xl border border-indigo-200/90 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                    <span>นัดแรกของสำนวน:</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      ประเภทนัด {isTemporarilyDischarged ? '(ไม่บังคับ)' : '*'}
                    </label>
                    <select
                      value={appointmentType}
                      onChange={(e) => setAppointmentType(e.target.value as CourtAppointmentType)}
                      className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-medium"
                    >
                      {appointmentTypeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.icon} {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      วันที่นัดของศาล {isTemporarilyDischarged ? '(ไม่บังคับ - จำหน่ายคดีชั่วคราว)' : '*'}
                    </label>
                    <input
                      type="date"
                      required={!isTemporarilyDischarged && appointmentType !== 'none'}
                      value={appointmentDate}
                      onChange={(e) => setAppointmentDate(e.target.value)}
                      className="w-full text-xs border border-indigo-300 rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-medium"
                    />
                    {appointmentDate && (
                      <span className="text-[10px] text-indigo-700 font-medium block mt-0.5">
                        {formatThaiDate(appointmentDate, { short: false })}
                      </span>
                    )}
                  </div>
                </div>

                {appointmentType === 'other' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      ระบุชื่อนัดอื่นๆ {isTemporarilyDischarged ? '(ไม่บังคับ)' : '*'}
                    </label>
                    <input
                      type="text"
                      required={!isTemporarilyDischarged && appointmentType === 'other'}
                      placeholder="เช่น นัดฟังคำสั่งคำร้อง, นัดชี้สองสถาน"
                      value={appointmentTypeName}
                      onChange={(e) => setAppointmentTypeName(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      เวลานัด / รอบเวลา
                    </label>
                    <input
                      type="text"
                      placeholder="เช่น 09:00 น., 13:30 น."
                      value={appointmentTime}
                      onChange={(e) => setAppointmentTime(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      ห้องพิจารณาคดี / บัลลังก์
                    </label>
                    <input
                      type="text"
                      placeholder="เช่น ห้องพิจารณา 803, บัลลังก์ 5"
                      value={appointmentCourtRoom}
                      onChange={(e) => setAppointmentCourtRoom(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    รายละเอียดหรือบันทึกของนัด
                  </label>
                  <input
                    type="text"
                    placeholder="เช่น จำเลยให้การปฏิเสธ นัดคุ้มครองสิทธิเพื่อสอบถามความประสงค์ทนายความ"
                    value={appointmentNotes}
                    onChange={(e) => setAppointmentNotes(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Subsequent Court Appointments ("เลือกวันนัดต่อๆ ไป") */}
              <div className="space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                    <CalendarPlus className="w-4 h-4 text-indigo-600" />
                    <span>วันนัดต่อๆ ไปในสำนวน (Subsequent Appointments):</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddSubsequentAppointment}
                    className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 bg-white hover:bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg transition flex items-center gap-1 shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ เพิ่มวันนัดถัดไป</span>
                  </button>
                </div>

                {/* Quick Presets for Subsequent Hearings */}
                <div className="flex flex-wrap items-center gap-1.5 bg-indigo-100/50 p-2 rounded-lg">
                  <span className="text-[10px] font-bold text-indigo-900 mr-1">เพิ่มนัดถัดไปด่วน:</span>
                  <button
                    type="button"
                    onClick={() => handleAddSubsequentPreset('pre_trial', 'นัดพร้อม', 'นัดพร้อมตรวจพยานหลักฐาน')}
                    className="px-2 py-0.5 rounded text-[11px] font-medium bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 transition"
                  >
                    + 📋 นัดพร้อม/ตรวจพยาน
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSubsequentPreset('witness_examination', 'สืบพยานโจทก์', 'นัดสืบพยานโจทก์')}
                    className="px-2 py-0.5 rounded text-[11px] font-medium bg-white hover:bg-amber-50 text-amber-800 border border-amber-200 transition"
                  >
                    + 🎙️ นัดสืบพยานโจทก์
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSubsequentPreset('witness_examination', 'สืบพยานจำเลย', 'นัดสืบพยานจำเลย')}
                    className="px-2 py-0.5 rounded text-[11px] font-medium bg-white hover:bg-orange-50 text-orange-800 border border-orange-200 transition"
                  >
                    + 🎙️ นัดสืบพยานจำเลย
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSubsequentPreset('judgment', 'ฟังคำพิพากษา', 'นัดฟังคำพิพากษาศาล')}
                    className="px-2 py-0.5 rounded text-[11px] font-medium bg-white hover:bg-purple-50 text-purple-700 border border-purple-200 transition"
                  >
                    + ⚖️ นัดฟังคำพิพากษา
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSubsequentPreset('rights_protection', 'คุ้มครองสิทธิ', 'นัดคุ้มครองสิทธิรอบสอง')}
                    className="px-2 py-0.5 rounded text-[11px] font-medium bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 transition"
                  >
                    + 🛡️ คุ้มครองสิทธิ (นัด 2)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSubsequentPreset('investigation', 'สืบเสาะ', 'นัดรายงานสืบเสาะพินิจ')}
                    className="px-2 py-0.5 rounded text-[11px] font-medium bg-white hover:bg-teal-50 text-teal-700 border border-teal-200 transition"
                  >
                    + 🔍 นัดสืบเสาะ
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSubsequentPreset('witness_confessed', 'สืบประกอบรับสารภาพ', 'นัดสืบพยานโจทก์ประกอบคำรับสารภาพ (ม.176)')}
                    className="px-2 py-0.5 rounded text-[11px] font-medium bg-white hover:bg-amber-50 text-amber-800 border border-amber-300 transition"
                  >
                    + 📝 นัดสืบประกอบรับสารภาพ
                  </button>
                </div>

                {subsequentAppointments.length === 0 ? (
                  <div className="p-3 bg-white/80 border border-dashed border-indigo-200 rounded-xl text-center text-xs text-slate-500">
                    ยังไม่มีวันนัดถัดไปเพิ่มเติม สามารถกดปุ่มเพิ่มนัดด่วนด้านบน หรือกด <strong>"+ เพิ่มวันนัดถัดไป"</strong> เพื่อระบุวันนัดพร้อม วันสืบพยาน หรือนัดอื่นๆ ได้ครับ
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {subsequentAppointments.map((appt, idx) => (
                      <div
                        key={appt.id}
                        className="bg-white p-3 rounded-xl border border-indigo-200 shadow-2xs space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                          <span className="flex items-center gap-1.5 text-indigo-800">
                            <Clock className="w-3.5 h-3.5 text-indigo-600" />
                            <span>นัดถัดไปลำดับที่ {idx + 2}:</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSubsequentAppointment(appt.id)}
                            className="text-rose-500 hover:text-rose-700 p-0.5 text-[11px] flex items-center gap-0.5"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>ลบนัดนี้</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">ประเภทนัด:</span>
                            <select
                              value={appt.type}
                              onChange={(e) =>
                                handleUpdateSubsequentAppointment(
                                  appt.id,
                                  'type',
                                  e.target.value as CourtAppointmentType
                                )
                              }
                              className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white font-medium"
                            >
                              <option value="pre_trial">📋 นัดพร้อม / ตรวจพยานหลักฐาน</option>
                              <option value="witness_examination">🎙️ นัดสืบพยานโจทก์-จำเลย</option>
                              <option value="rights_protection">🛡️ นัดคุ้มครองสิทธิ</option>
                              <option value="investigation">🔍 นัดสืบเสาะ</option>
                              <option value="witness_confessed">📝 นัดสืบประกอบรับสารภาพ</option>
                              <option value="mediation">🤝 นัดไกล่เกลี่ย</option>
                              <option value="judgment">⚖️ นัดฟังคำพิพากษา</option>
                              <option value="other">📌 นัดอื่นๆ</option>
                            </select>
                          </div>

                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">วันที่นัด:</span>
                            <input
                              type="date"
                              required={!isTemporarilyDischarged}
                              value={appt.date}
                              onChange={(e) =>
                                handleUpdateSubsequentAppointment(appt.id, 'date', e.target.value)
                              }
                              className="w-full text-xs border border-slate-300 rounded px-2 py-1 font-medium"
                            />
                            {appt.date && (
                              <span className="text-[9px] text-indigo-700 block mt-0.5">
                                {formatThaiDate(appt.date)}
                              </span>
                            )}
                          </div>

                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">เวลา / ห้อง:</span>
                            <div className="flex gap-1">
                              <input
                                type="text"
                                placeholder="09:00 น."
                                value={appt.time || ''}
                                onChange={(e) =>
                                  handleUpdateSubsequentAppointment(appt.id, 'time', e.target.value)
                                }
                                className="w-1/2 text-xs border border-slate-300 rounded px-1.5 py-1"
                              />
                              <input
                                type="text"
                                placeholder="ห้องพิจารณา"
                                value={appt.courtRoom || ''}
                                onChange={(e) =>
                                  handleUpdateSubsequentAppointment(appt.id, 'courtRoom', e.target.value)
                                }
                                className="w-1/2 text-xs border border-slate-300 rounded px-1.5 py-1"
                              />
                            </div>
                          </div>
                        </div>

                        <div>
                          <input
                            type="text"
                            placeholder="รายละเอียดนัด เช่น สืบพยานโจทก์ 2 ปาก..."
                            value={appt.notes || ''}
                            onChange={(e) =>
                               handleUpdateSubsequentAppointment(appt.id, 'notes', e.target.value)
                            }
                            className="w-full text-[11px] border border-slate-200 rounded px-2 py-1 bg-slate-50 focus:bg-white"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* สำนวนเบิกฟ้อง & หมายเหตุเพิ่มเติม */}
          <div className="space-y-3">
            <div className={`p-3.5 rounded-xl border transition ${isRequisitionCase ? 'bg-orange-50/90 border-orange-300 ring-1 ring-orange-300' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isRequisitionCase}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setIsRequisitionCase(checked);
                      if (checked) {
                        setDefendantPlea('pending');
                        setAppointmentType('requisition');
                        setAppointmentTypeName('สำนวนเบิกฟ้อง');
                        const targetDate = requisitionDate || appointmentDate || '';
                        if (targetDate) {
                          setRequisitionDate(targetDate);
                          setAppointmentDate(targetDate);
                        }
                      }
                    }}
                    className="w-4 h-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500"
                  />
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5 font-['Prompt']">
                    <span>🚚 สำนวนเบิกฟ้อง</span>
                    <span className="text-[10px] bg-orange-100 text-orange-800 font-semibold px-2 py-0.5 rounded-full border border-orange-200">
                      ระบบจะคอยแจ้งเตือนและคุมตามวันเบิกฟ้อง
                    </span>
                  </span>
                </label>
              </div>

              {isRequisitionCase && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-orange-200/80 animate-in fade-in">
                  <div>
                    <label className="block text-[11px] font-semibold text-orange-950 mb-1">
                      วันที่เบิกฟ้อง *
                    </label>
                    <input
                      type="date"
                      required={!isTemporarilyDischarged && isRequisitionCase}
                      value={requisitionDate || appointmentDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRequisitionDate(val);
                        setAppointmentDate(val);
                        setAppointmentType('requisition');
                        setAppointmentTypeName('สำนวนเบิกฟ้อง');
                      }}
                      className="w-full text-xs border border-orange-300 rounded-lg px-2.5 py-1.5 bg-white text-orange-950 font-medium focus:ring-2 focus:ring-orange-500"
                    />
                    <span className="text-[10px] text-orange-800 mt-0.5 block">
                      {(requisitionDate || appointmentDate) && formatThaiDate(requisitionDate || appointmentDate, { short: false })}
                    </span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-orange-950 mb-1">
                      หมายเหตุการเบิกฟ้อง
                    </label>
                    <input
                      type="text"
                      placeholder="เช่น เบิกตัวจำเลยจากเรือนจำ, ขอหมายเบิกตัว"
                      value={requisitionNotes}
                      onChange={(e) => setRequisitionNotes(e.target.value)}
                      className="w-full text-xs border border-orange-300 rounded-lg px-2.5 py-1.5 bg-white text-orange-950 focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                หมายเหตุเพิ่มเติม
              </label>
              <input
                type="text"
                placeholder="บันทึกข้อความ คำสั่ง หรือเงื่อนไขเพิ่มเติม"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              />
              {hasSeveredKeywordInNotes(notes).matched && !isSeveredCase && (
                <div
                  className={`mt-1.5 flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] ${
                    caseItem?.severedAlertDismissed || hasPendingSeveredFiling || isSeveredFilingCompleted || hasPartialDenial
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'border-sky-300 bg-sky-50 text-sky-950'
                  }`}
                >
                  <Info
                    className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                      caseItem?.severedAlertDismissed || hasPendingSeveredFiling || isSeveredFilingCompleted || hasPartialDenial
                        ? 'text-emerald-700'
                        : 'text-sky-700'
                    }`}
                  />
                  <span>
                    {caseItem?.severedAlertDismissed ? (
                      <>
                        ตรวจพบคำว่า <strong>"{hasSeveredKeywordInNotes(notes).keyword}"</strong> ในหมายเหตุ — ตรวจสอบเบื้องต้นแล้ว ({caseItem.severedAlertDismissedReason || 'ศาลไม่ได้สั่งแยกฟ้อง'})
                      </>
                    ) : hasPendingSeveredFiling || isSeveredFilingCompleted || hasPartialDenial ? (
                      <>
                        ตรวจพบคำว่า <strong>"{hasSeveredKeywordInNotes(notes).keyword}"</strong> ในหมายเหตุ — ยืนยันว่าศาลสั่งแยกฟ้องแล้ว (เมื่อยื่นฟ้องสำนวนแยกฟ้อง ให้เลือกเพิ่มในหน้าเพิ่มสำนวนฟ้องประจำวัน)
                      </>
                    ) : (
                      <>
                        ตรวจพบคำว่า <strong>"{hasSeveredKeywordInNotes(notes).keyword}"</strong> ในหมายเหตุ — ระบบจะเตือนให้ <strong>ตรวจสอบเบื้องต้นว่าศาลสั่งแยกฟ้องหรือไม่</strong> (หากศาลสั่งแยกฟ้องให้เปิดเตือน และเพิ่มสำนวนแยกฟ้องเข้าฟ้องประจำวัน หากศาลไม่ได้สั่งให้กดหยุดเตือน)
                      </>
                    )}
                  </span>
                </div>
              )}
            </div>

            {/* สถานะเสร็จสิ้นสำนวน & วันที่เสร็จสิ้น */}
            <div className={`p-4 rounded-xl border transition space-y-3 ${
              isCompleted
                ? 'bg-emerald-50/90 border-emerald-300 ring-1 ring-emerald-300'
                : 'bg-slate-50 border-slate-200'
            }`}>
              {!isSeveredCase && (hasPartialDenial || hasPendingSeveredFiling || isSeveredFilingCompleted) && (
                <div className="bg-purple-50 border border-purple-300 rounded-lg p-2.5 text-[11px] text-purple-950">
                  <strong>⚠️ แยกสถานะจาก "แยกฟ้องเสร็จ":</strong> ช่อง <em>"เสร็จสิ้นสำนวน"</em> ด้านล่างนี้ใช้ปิดเฉพาะ <strong>สำนวนแรก (จำเลยที่รับสารภาพ)</strong> เมื่อพ้นการคุมอุทธรณ์แล้วเท่านั้น (ถ้าแค่แยกฟ้องจำเลยที่ปฏิเสธเสร็จแล้ว ให้ติ๊กในหัวข้อแยกฟ้องด้านบน ไม่ต้องติ๊กช่องนี้)
                </div>
              )}

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCompleted}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setIsCompleted(checked);
                      if (checked && !completedDate) {
                        setCompletedDate(getTodayString());
                      }
                    }}
                    className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5 font-['Prompt']">
                      <span>✅ บันทึกสถานะ "เสร็จสิ้นสำนวนแรก"</span>
                      {isCompleted && (
                        <span className="text-[10px] bg-emerald-200 text-emerald-900 font-bold px-2 py-0.5 rounded-full">
                          หยุดแจ้งเตือนสำนวนแรกแล้ว
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-slate-500 block">
                      ยื่นอุทธรณ์แล้ว หรือยุติการดำเนินคดี (ระบบจะไม่นำสำนวนนี้มาแจ้งเตือนเตือนภัยอีก)
                    </span>
                  </div>
                </label>
              </div>

              {isCompleted && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-emerald-200/80 animate-in fade-in">
                  <div>
                    <label className="block text-[11px] font-bold text-emerald-950 mb-1">
                      วันที่ดำเนินการเสร็จสิ้น *
                    </label>
                    <input
                      type="date"
                      required={isCompleted}
                      value={completedDate}
                      onChange={(e) => setCompletedDate(e.target.value)}
                      className="w-full text-xs border border-emerald-300 rounded-lg px-2.5 py-1.5 bg-white text-emerald-950 font-bold focus:ring-2 focus:ring-emerald-500"
                    />
                    {completedDate && (
                      <span className="text-[10px] text-emerald-700 block mt-0.5 font-medium">
                        {formatThaiDate(completedDate)}
                      </span>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-emerald-950 mb-1">
                      ผลการดำเนินการ / เหตุผลที่เสร็จสิ้น
                    </label>
                    <select
                      value={completionReason}
                      onChange={(e) => setCompletionReason(e.target.value as CaseCompletionReason)}
                      className="w-full text-xs border border-emerald-300 rounded-lg px-2.5 py-1.5 bg-white text-emerald-950 font-medium focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                    >
                      <option value="submitted_appellate">เสนออัยการศาลสูงแล้ว</option>
                      <option value="appealed">ยื่นอุทธรณ์ต่อศาลเรียบร้อยแล้ว</option>
                      <option value="no_appeal">มีคำสั่งไม่อุทธรณ์ / ยุติการดำเนินคดี</option>
                      <option value="finalized">คดีถึงที่สุดตามคำพิพากษาศาลชั้นต้น</option>
                      <option value="settled">คู่ความตกลงยอมความหรือชำระหนี้ครบถ้วนแล้ว</option>
                      <option value="other">อื่นๆ</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>
          </fieldset>

          {!readOnly && showDateAnomalyConfirm && filingAfterJudgmentAnomaly.isAnomalous && (
            <div className="bg-cyan-50 border-2 border-cyan-600 rounded-xl p-4 space-y-3 animate-in fade-in">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-cyan-700 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs text-cyan-950">
                  <div className="font-bold text-sm text-cyan-900 font-['Prompt']">
                    ไม่สามารถบันทึกทันทีได้: ตรวจพบข้อมูลวันที่ผิดปกติ (พิพากษาก่อนฟ้อง)
                  </div>
                  <p className="leading-relaxed">
                    วันที่ยื่นฟ้อง (<strong>{formatThaiDate(filingDate)}</strong>) เกิดขึ้นหลังวันที่อ่านคำพิพากษา (<strong>{formatThaiDate(judgmentDate)}</strong>) ห่างกัน <strong className="tabular-nums">{filingAfterJudgmentAnomaly.daysDifference}</strong> วัน เพราะจะพิพากษาก่อนฟ้องไม่ได้
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowDateAnomalyConfirm(false);
                    filingDateInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    filingDateInputRef.current?.focus();
                  }}
                  className="px-4 py-2 text-xs font-bold text-white bg-cyan-700 hover:bg-cyan-800 rounded-lg transition cursor-pointer"
                >
                  กลับไปแก้ไขวันที่ให้ถูกต้อง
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

          {!readOnly && showJudgmentGapConfirm && !filingAfterJudgmentAnomaly.isAnomalous && judgmentDelayedAfterFiling.isDelayed && (
            <div className="bg-yellow-50 border-2 border-yellow-500 rounded-xl p-4 space-y-3 animate-in fade-in">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs text-yellow-950">
                  <div className="font-bold text-sm text-yellow-950 font-['Prompt']">
                    แจ้งเตือนตรวจสอบวันพิพากษา: ห่างจากวันที่ฟ้อง {judgmentDelayedAfterFiling.daysDifference} วัน (เกิน 5 วัน)
                  </div>
                  <p className="leading-relaxed">
                    วันที่ยื่นฟ้องคือ <strong>{formatThaiDate(filingDate)}</strong> แต่วันพิพากษาที่ระบุคือ <strong>{formatThaiDate(judgmentDate)}</strong> กรุณาตรวจสอบว่าไม่ได้ลืมเปลี่ยนวันพิพากษา เพราะอาจทำให้วันครบกำหนดอุทธรณ์ 1 เดือนคลาดเคลื่อน
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {filingDate && (
                  <button
                    type="button"
                    onClick={() => {
                      setJudgmentDate(filingDate);
                      setShowJudgmentGapConfirm(false);
                    }}
                    className="px-3 py-2 text-xs font-bold text-amber-950 bg-yellow-200 hover:bg-yellow-300 border border-yellow-500 rounded-lg transition cursor-pointer whitespace-nowrap"
                  >
                    ใช้วันเดียวกับวันที่ฟ้อง ({formatThaiDate(filingDate, { short: true })})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowJudgmentGapConfirm(false)}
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

          {!readOnly && showDuplicateConfirm && duplicateMatches.length > 0 && (
            <div className="bg-indigo-50 border-2 border-indigo-500 rounded-xl p-4 space-y-3 animate-in fade-in">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" />
                <div className="space-y-1.5 text-xs text-indigo-950">
                  <div className="font-bold text-sm text-indigo-900 font-['Prompt']">
                    แจ้งเตือนตรวจสอบเลขสำนวนซ้ำ: พบหมายเลขที่ตรงกับสำนวนอื่นในระบบ
                  </div>
                  <div className="space-y-1">
                    {duplicateMatches.map((match) => (
                      <div key={match.field} className="leading-relaxed">
                        <strong>{match.fieldLabel} ({match.inputValue})</strong> ซ้ำกับ:{' '}
                        {match.matchedCases
                          .slice(0, 3)
                          .map((c) => `ดำ ${c.blackCaseNo}${c.redCaseNo ? ` / แดง ${c.redCaseNo}` : ''} (จำเลย: ${c.defendant || '-'})`)
                          .join(', ')}
                        {match.matchedCases.length > 3 ? ` และอีก ${match.matchedCases.length - 3} สำนวน` : ''}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowDuplicateConfirm(false);
                    blackCaseNoInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    blackCaseNoInputRef.current?.focus();
                  }}
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition cursor-pointer"
                >
                  กลับไปตรวจสอบ/แก้ไขเลขสำนวน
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

          {/* Modal Footer Buttons */}
          {readOnly ? (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-2 text-xs text-purple-900 bg-purple-50 px-3 py-2 rounded-xl border border-purple-200">
                <Shield className="w-4 h-4 text-purple-600 shrink-0" />
                <span>
                  <strong>สิทธิ์เจ้าหน้าที่คุมอุทธรณ์:</strong> ดูรายละเอียดสำนวนคดีได้ครบถ้วน แต่ไม่สามารถแก้ไขข้อมูลหรือลบคดีได้ (สามารถกดเสร็จสิ้นสำนวนได้จากตารางหรือปุ่มเสร็จสิ้น)
                </span>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                {caseItem && onOpenWordTemplateExport && (
                  <button
                    type="button"
                    onClick={() => onOpenWordTemplateExport(caseItem)}
                    className="px-3.5 py-2 text-xs font-bold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    title="นำข้อมูลสำนวนนี้กรอกลงแม่แบบ Word (.docx) เพื่อพิมพ์คำร้อง/เอกสาร"
                  >
                    <FileText className="w-3.5 h-3.5 text-blue-700" />
                    <span>ฟอร์มคำร้องต่างๆ</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-xl shadow-xs transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <div>
                {caseItem && onOpenWordTemplateExport && (
                  <button
                    type="button"
                    onClick={() => onOpenWordTemplateExport(caseItem)}
                    className="px-3.5 py-2 text-xs font-bold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    title="นำข้อมูลสำนวนนี้กรอกลงแม่แบบ Word (.docx) เพื่อพิมพ์คำร้อง/เอกสาร"
                  >
                    <FileText className="w-3.5 h-3.5 text-blue-700" />
                    <span>ฟอร์มคำร้องต่างๆ</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>บันทึกการแก้ไขข้อมูล</span>
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Duty Officer Picker Modal */}
        <DutyOfficerPickerModal
          isOpen={isDutyPickerOpen}
          onClose={() => setIsDutyPickerOpen(false)}
          rosters={dutyRosters}
          targetDate={filingDate}
          onSelectOfficer={(officerName) => {
            setProsecutorName(officerName);
            if (!responsiblePerson || responsiblePerson === 'ผู้ดูแลสำนวน') {
              setResponsiblePerson(officerName);
            }
          }}
          title="เลือกเวรชี้สำหรับสำนวนนี้"
          subtitle={`คดีดำ ${caseItem?.blackCaseNo || ''} (วันที่ฟ้อง: ${formatThaiDate(filingDate)})`}
        />
      </div>
    </div>
  );
};
