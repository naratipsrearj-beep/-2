import React, { useState, useEffect, useMemo } from 'react';
import { User } from 'firebase/auth';
import {
  Scale,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  FolderOpen,
  Filter,
  Layers,
  Sparkles,
  Download,
  CalendarCheck,
  UserCheck,
  Eye,
  ShieldAlert,
  Users,
  KeyRound,
  BarChart3,
  RotateCcw,
  Undo2,
  Redo2,
  X
} from 'lucide-react';

import { AppealCase, DailyJudgmentFollowUp, SheetConfig, CaseCompletionReason, MonthlyDutyRoster, DailyDutyRecord, ActivityLog, ActivityActionType, CaseRevision, DeletedCaseBackup, WordTemplate, ProsecutorProfile, LegalOfficerProfile, DailyFilingTarget } from './types/appeal';
import { initAuth, googleSignIn, logout, getAccessToken, AppAuthUser, loginWithAdminPin, getSavedPinAdminSession, clearPinAdminSession, getPinSessionStorageKey } from './services/auth';
import {
  fetchAppealCases,
  appendAppealCase,
  updateAppealCaseInSheet,
  fetchDailyFollowUps,
  appendFollowUpToSheet,
  updateFollowUpInSheet,
} from './services/sheetsService';
import { createAppealCalendarEvent } from './services/calendarService';
import {
  getSavedCases,
  saveCases,
  getSavedFollowUps,
  saveFollowUps,
  getSavedSheetConfig,
  saveSheetConfig,
  getSavedDutyRosters,
  saveDutyRosters,
  getSavedActivityLogs,
  saveActivityLogs,
  getSavedWordTemplates,
  saveWordTemplates,
  getSavedProsecutors,
  saveProsecutorsToLocal,
  getSavedLegalOfficers,
  saveLegalOfficersToLocal,
  getSavedDailyFilingTargets,
  saveDailyFilingTargetsToLocal,
} from './services/storageService';
import { getTodayDuty } from './services/dutyService';
import {
  getUserRole,
  canUserEdit,
  canUserComplete,
  ProjectSettings,
  PermissionRequest,
  DEFAULT_SETTINGS,
  DEFAULT_ADMIN_PIN,
  ADMIN_EMAIL,
  updateAdminPin,
  subscribeToCases,
  subscribeToDutyRosters,
  subscribeToFollowUps,
  subscribeToProjectSettings,
  subscribeToPermissionRequests,
  subscribeToActivityLogs,
  saveActivityLogToFirestore,
  recordCriticalActivity,
  saveCaseToFirestore,
  saveCasesBatchToFirestore,
  deleteCaseFromFirestore,
  saveDutyRosterToFirestore,
  deleteDutyRosterFromFirestore,
  saveFollowUpToFirestore,
  deleteFollowUpFromFirestore,
  requestEditPermission,
  approveEditPermission,
  rejectEditPermission,
  addAllowedEditor,
  removeAllowedEditor,
  addAllowedAppealOfficer,
  removeAllowedAppealOfficer,
  seedInitialFirestoreDataIfEmpty,
  uploadAllLocalDataToFirestore,
  testConnectionStatus,
  FIREBASE_PROJECT_ID,
  claimPinSession,
  verifyPinSessionFromServer,
  subscribeToPinSession,
  releasePinSession,
  PinSessionRole,
  subscribeToWordTemplates,
  saveWordTemplateToFirestore,
  deleteWordTemplateFromFirestore,
  subscribeToProsecutors,
  saveProsecutorToFirestore,
  deleteProsecutorFromFirestore,
  subscribeToLegalOfficers,
  saveLegalOfficerToFirestore,
  deleteLegalOfficerFromFirestore,
  subscribeToDailyFilingTargets,
  saveDailyFilingTargetToFirestore,
  deleteDailyFilingTargetFromFirestore,
} from './services/firestoreService';

import { Header } from './components/Header';
import { OfflineIndicator } from './components/OfflineIndicator';
import { StatsSummary } from './components/StatsSummary';
import { UrgentAlertBanner } from './components/UrgentAlertBanner';
import { CaseTable } from './components/CaseTable';
import { DailyFilingByDateView } from './components/DailyFilingByDateView';
import { DutyRosterView } from './components/DutyRosterView';
import { MonthlyProsecutorSummaryView } from './components/MonthlyProsecutorSummaryView';
import { DutyRosterEntryModal } from './components/DutyRosterEntryModal';
import { AddCaseModal } from './components/AddCaseModal';
import { CompleteModal } from './components/CompleteModal';
import { ExtendDeadlineModal } from './components/ExtendDeadlineModal';
import { formatThaiDate, getTodayString, calculateSeveredDeadline } from './utils/dateUtils';
import { getDailyFilingProgress, isValidFilingDateStr } from './utils/dailyFilingTargetUtils';
import { SpreadsheetModal } from './components/SpreadsheetModal';
import { ConfirmationDialog } from './components/ConfirmationDialog';
import { VoiceSearchBar } from './components/VoiceSearchBar';
import { JudgmentDocModal } from './components/JudgmentDocModal';
import { EmailAlertModal } from './components/EmailAlertModal';
import { CourtAppointmentModal } from './components/CourtAppointmentModal';
import { CourtPetitionModal } from './components/CourtPetitionModal';
import { EditCaseModal } from './components/EditCaseModal';
import { RecordJudgmentModal } from './components/RecordJudgmentModal';
import { JudgmentRecheckModal } from './components/JudgmentRecheckModal';
import { LoginScreen, PinTakeoverNotice } from './components/LoginScreen';
import { UserPermissionsModal } from './components/UserPermissionsModal';
import { RequestEditModal } from './components/RequestEditModal';
import { AdminLoginModal } from './components/AdminLoginModal';
import { FirebaseRulesGuideModal } from './components/FirebaseRulesGuideModal';
import { createDailyFilingDoc } from './services/docsService';
import { checkAndSendAutomaticEmailAlerts } from './services/gmailService';
import { CourtAppointmentType, CaseAppointment } from './types/appeal';
import { getAppointmentLabel, isCaseConfessed } from './utils/appointmentUtils';
import { downloadApplicationJsonBackup } from './utils/backupUtils';
import { BackupViewerModal } from './components/BackupViewerModal';
import { MonthlyProsecutorHearingScheduleView } from './components/MonthlyProsecutorHearingScheduleView';
import { Appeal10DayPendingDutyLedgerView } from './components/Appeal10DayPendingDutyLedgerView';
import { extractPendingDuty10DaySummary } from './utils/appeal10DaySummaryUtils';
import { SubmitToDutyModal } from './components/SubmitToDutyModal';
import { ActivityLogModal } from './components/ActivityLogModal';
import { CaseRevisionHistoryModal } from './components/CaseRevisionHistoryModal';
import { MonthlyPdfExportModal } from './components/MonthlyPdfExportModal';
import { CaseDetailModal } from './components/CaseDetailModal';
import { WordTemplateModal } from './components/WordTemplateModal';
import { ProsecutorDirectoryModal } from './components/ProsecutorDirectoryModal';
import { LegalOfficerDirectoryModal } from './components/LegalOfficerDirectoryModal';
import { generateProsecutorId, generateLegalOfficerId, suggestShortNameFromFullName } from './utils/prosecutorUtils';
import { createSeveredCasePrefill } from './utils/linkedCaseUtils';
import {
  getSavedRevisions,
  saveRevisions,
  recordCaseRevision,
  getDeletedCases,
  recordDeletedCase,
  removeDeletedCase,
} from './utils/revisionUtils';

export default function App() {
  // Auth & Roles state
  const [user, setUser] = useState<User | AppAuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authInitializing, setAuthInitializing] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isPinLoggingIn, setIsPinLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [pinTakeoverNotice, setPinTakeoverNotice] = useState<PinTakeoverNotice | null>(null);
  const [isAdminPinModalOpen, setIsAdminPinModalOpen] = useState(false);
  const isClaimingPinRef = React.useRef(false);
  const isVoluntaryLogoutRef = React.useRef(false);

  // Firestore Project Settings & Permissions
  const [projectSettings, setProjectSettings] = useState<ProjectSettings>(DEFAULT_SETTINGS);
  const [permissionRequests, setPermissionRequests] = useState<PermissionRequest[]>([]);
  const [isPermissionsModalOpen, setIsPermissionsModalOpen] = useState(false);
  const [isRequestEditModalOpen, setIsRequestEditModalOpen] = useState(false);
  const [isBackupViewerOpen, setIsBackupViewerOpen] = useState(false);
  const [isProcessingPermissions, setIsProcessingPermissions] = useState(false);
  const [isPushingLocal, setIsPushingLocal] = useState(false);

  // Real-time Firestore Connection State
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'error' | 'connecting'>('connecting');
  const [isRulesGuideOpen, setIsRulesGuideOpen] = useState(false);

  const checkConnection = async (): Promise<boolean> => {
    setConnectionStatus('connecting');
    const res = await testConnectionStatus();
    if (res.success) {
      setConnectionStatus('connected');
      return true;
    } else {
      setConnectionStatus('error');
      return false;
    }
  };

  useEffect(() => {
    const savedScale = localStorage.getItem('app_ui_scale');
    const initialScale =
      savedScale === 'compact' || savedScale === 'normal' || savedScale === 'large' || savedScale === 'xlarge'
        ? savedScale
        : 'compact';
    document.documentElement.setAttribute('data-font-size', initialScale);
    checkConnection();
  }, []);

  // RBAC Roles: Admin (naratipsrearj@gmail.com / Admin PIN) | Editor | Appeal Officer | Viewer
  const isPinAdmin = Boolean((user as AppAuthUser)?.isPinAdmin);
  const isPinAppealOfficer = Boolean((user as AppAuthUser)?.isPinAppealOfficer);
  const userRole = React.useMemo(
    () => getUserRole(user?.email, projectSettings, isPinAdmin, isPinAppealOfficer),
    [user?.email, projectSettings, isPinAdmin, isPinAppealOfficer]
  );
  const canEdit = React.useMemo(() => canUserEdit(userRole), [userRole]);
  const canComplete = React.useMemo(() => canUserComplete(userRole), [userRole]);

  // Main data state
  const [cases, setCases] = useState<AppealCase[]>([]);
  const [followUps, setFollowUps] = useState<DailyJudgmentFollowUp[]>([]);
  const [sheetConfig, setSheetConfig] = useState<SheetConfig | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Duty Rosters (ตารางเวรชี้ประจำเดือน)
  const [dutyRosters, setDutyRosters] = useState<MonthlyDutyRoster[]>([]);
  const [activeDutyRosterId, setActiveDutyRosterId] = useState<string | undefined>();
  const [isUploadDutyModalOpen, setIsUploadDutyModalOpen] = useState(false);
  const [dutyRosterEditTargetId, setDutyRosterEditTargetId] = useState<string | undefined>();
  const [addCaseInitialResponsiblePerson, setAddCaseInitialResponsiblePerson] = useState<string | undefined>();

  // Navigation tabs: 'all' | 'filing_date' | 'duty_roster' | 'monthly_prosecutor' | 'prosecutor_hearings' | 'appeal_10day_pending_duty'
  const [activeTab, setActiveTab] = useState<'all' | 'filing_date' | 'duty_roster' | 'monthly_prosecutor' | 'prosecutor_hearings' | 'appeal_10day_pending_duty'>('all');
  const [monthlySummaryInitialMonth, setMonthlySummaryInitialMonth] = useState<string | undefined>();
  const [statsFilter, setStatsFilter] = useState<string>('all');
  const [globalVoiceQuery, setGlobalVoiceQuery] = useState<string>('');

  const pendingDuty10DaySummary = useMemo(() => extractPendingDuty10DaySummary(cases), [cases]);

  // Modals state
  const [isAddCaseOpen, setIsAddCaseOpen] = useState(false);
  const [monthlyPdfExportState, setMonthlyPdfExportState] = useState<{
    isOpen: boolean;
    yearMonth?: string;
    prosecutorName?: string;
  }>({ isOpen: false });
  const [addCaseInitialFilingDate, setAddCaseInitialFilingDate] = useState<string | undefined>();
  const [addCaseInitialPrefill, setAddCaseInitialPrefill] = useState<Partial<AppealCase> | undefined>();
  const [selectedCaseForComplete, setSelectedCaseForComplete] = useState<AppealCase | null>(null);
  const [selectedCaseForSubmitDuty, setSelectedCaseForSubmitDuty] = useState<AppealCase | null>(null);
  const [selectedCaseForExtend, setSelectedCaseForExtend] = useState<AppealCase | null>(null);
  const [selectedCaseForCourtPetition, setSelectedCaseForCourtPetition] = useState<{
    caseItem: AppealCase;
    newDeadline?: string;
    extensionCount?: number;
  } | null>(null);
  const [selectedCaseForJudgmentDoc, setSelectedCaseForJudgmentDoc] = useState<AppealCase | null>(null);
  const [selectedCaseForEmailAlert, setSelectedCaseForEmailAlert] = useState<AppealCase | null>(null);
  const [selectedCaseForAppointment, setSelectedCaseForAppointment] = useState<AppealCase | null>(null);
  const [selectedCaseForDetail, setSelectedCaseForDetail] = useState<AppealCase | null>(null);
  const [selectedCaseForEdit, setSelectedCaseForEdit] = useState<AppealCase | null>(null);
  const [isEditCaseOpen, setIsEditCaseOpen] = useState(false);

  const activeCaseForDetail = useMemo(() => {
    if (!selectedCaseForDetail) return null;
    return cases.find((c) => c.id === selectedCaseForDetail.id) || selectedCaseForDetail;
  }, [cases, selectedCaseForDetail]);
  const [selectedCaseForRecordJudgment, setSelectedCaseForRecordJudgment] = useState<AppealCase | null>(null);
  const [isRecordJudgmentOpen, setIsRecordJudgmentOpen] = useState(false);
  const [recheckTarget, setRecheckTarget] = useState<{
    type: 'case' | 'followup';
    data: AppealCase | DailyJudgmentFollowUp;
  } | null>(null);
  const [isRecheckModalOpen, setIsRecheckModalOpen] = useState(false);
  const [sentAlertHistory, setSentAlertHistory] = useState<Record<string, { lastSentDate: string; daysLeft: number }>>(() => {
    try {
      const raw = localStorage.getItem('sent_email_alert_history');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [isSheetModalOpen, setIsSheetModalOpen] = useState(false);

  // Activity Log (ประวัติการทำงานและตรวจสอบความรับผิดชอบ)
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(() => getSavedActivityLogs());
  const [isActivityLogOpen, setIsActivityLogOpen] = useState(false);
  const [activityLogCaseFilter, setActivityLogCaseFilter] = useState<string | undefined>();

  // Word (.docx) Templates
  const [wordTemplates, setWordTemplates] = useState<WordTemplate[]>(() => getSavedWordTemplates());
  const [wordTemplateModalState, setWordTemplateModalState] = useState<{
    isOpen: boolean;
    caseItem?: AppealCase | null;
    initialTab?: 'export' | 'manage' | 'guide';
  }>({ isOpen: false });

  // System Prosecutor Directory (รายชื่ออัยการในระบบ + ชื่อย่อ)
  const [prosecutors, setProsecutors] = useState<ProsecutorProfile[]>(() => getSavedProsecutors());
  const [isProsecutorDirectoryOpen, setIsProsecutorDirectoryOpen] = useState(false);

  // System Legal Officer Directory (ฐานรายชื่อนิติกรในระบบ + ชื่อย่อ)
  const [legalOfficers, setLegalOfficers] = useState<LegalOfficerProfile[]>(() => getSavedLegalOfficers());
  const [isLegalOfficerDirectoryOpen, setIsLegalOfficerDirectoryOpen] = useState(false);

  // Daily Filing Volume Targets (ปริมาณสำนวนที่ฟ้องในแต่ละวัน)
  const [dailyFilingTargets, setDailyFilingTargets] = useState<DailyFilingTarget[]>(() => getSavedDailyFilingTargets());

  // Data Rollback & Revisions (ระบบย้อนกลับข้อมูลที่กรอกไปแล้วและกู้คืนสำนวน)
  const [revisions, setRevisions] = useState<CaseRevision[]>(() => getSavedRevisions());
  const [deletedCases, setDeletedCases] = useState<DeletedCaseBackup[]>(() => getDeletedCases());
  const [isRevisionModalOpen, setIsRevisionModalOpen] = useState(false);
  const [revisionFilterCaseId, setRevisionFilterCaseId] = useState<string | undefined>();
  const [revisionFilterBlackNo, setRevisionFilterBlackNo] = useState<string | undefined>();
  const [quickUndo, setQuickUndo] = useState<{
    type: 'edit' | 'delete' | 'create' | 'redo';
    message: string;
    revisionId?: string;
    backupId?: string;
    undoEntryId?: string;
    redoEntryId?: string;
  } | null>(null);

  // Multi-step Session Undo / Redo Stack (รองรับคีย์ลัด Ctrl+Z / Ctrl+Y และปุ่มย้อนกลับ)
  interface UndoHistoryEntry {
    id: string;
    timestamp: string;
    label: string;
    type: 'update_cases' | 'create_case' | 'delete_case';
    requiredRole: 'edit' | 'complete';
    caseSnapshots?: Array<{
      caseId: string;
      before: AppealCase;
      after: AppealCase;
    }>;
    createdCase?: AppealCase;
    deletedCase?: AppealCase;
    backupId?: string;
  }

  const [undoStack, setUndoStack] = useState<UndoHistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<UndoHistoryEntry[]>([]);

  // Auto-clear quickUndo after 8 seconds
  useEffect(() => {
    if (!quickUndo) return;
    const timer = setTimeout(() => {
      setQuickUndo(null);
    }, 8000);
    return () => clearTimeout(timer);
  }, [quickUndo]);

  // Log critical activity for accountability and audit trail
  const logAction = async (
    actionType: ActivityActionType,
    actionLabel: string,
    targetTitle: string,
    details: string,
    metadata?: Record<string, any>,
    targetId?: string
  ) => {
    let actorName = 'ผู้ใช้งานทั่วไป';
    let actorRole: 'admin' | 'editor' | 'appeal_officer' | 'viewer' = 'viewer';
    let actorEmail: string | undefined;

    if (isPinAdmin) {
      actorName = 'ผู้ดูแลระบบ (Admin PIN)';
      actorRole = 'admin';
    } else if (isPinAppealOfficer) {
      actorName = 'เจ้าหน้าที่คุมอุทธรณ์ (PIN)';
      actorRole = 'appeal_officer';
    } else if (user) {
      actorName = user.displayName || user.email || 'ผู้ใช้งาน';
      actorEmail = user.email || undefined;
      actorRole = userRole;
    }

    try {
      const newLog = await recordCriticalActivity({
        actionType,
        actionLabel,
        actorName,
        actorEmail,
        actorRole,
        targetId,
        targetTitle,
        details,
        metadata,
      });

      setActivityLogs((prev) => {
        const updated = [newLog, ...prev.filter((l) => l.id !== newLog.id)];
        saveActivityLogs(updated);
        return updated;
      });
    } catch (err) {
      console.warn('logAction error:', err);
    }
  };

  // Open Activity Log modal (Accessible strictly by Admin only)
  const handleOpenActivityLog = (caseNumber?: string) => {
    if (userRole !== 'admin') {
      showToast('เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถดูประวัติกิจกรรมได้');
      return;
    }
    setActivityLogCaseFilter(caseNumber);
    setIsActivityLogOpen(true);
  };

  // Open Revisions & Rollback Modal
  const handleOpenRevisions = (caseId?: string, blackCaseNo?: string) => {
    setRevisionFilterCaseId(caseId);
    setRevisionFilterBlackNo(blackCaseNo);
    setIsRevisionModalOpen(true);
  };

  // Revert case back to a specific revision snapshot
  const handleRevertToRevision = async (revision: CaseRevision) => {
    if (!canEdit) {
      showToast('เฉพาะแอดมินหรือผู้ร่วมแก้ไขเท่านั้นที่สามารถย้อนกลับข้อมูลได้');
      return;
    }
    const currentCase = cases.find((c) => c.id === revision.caseId);
    if (!currentCase) {
      showToast('ไม่พบสำนวนคดีนี้ในระบบปัจจุบัน (อาจถูกลบไปแล้ว ให้ตรวจสอบในแท็บกู้คืนสำนวน)');
      return;
    }

    const revertSnapshot: AppealCase = {
      ...revision.snapshotBefore,
      updatedAt: new Date().toISOString(),
    };

    recordCaseRevision(
      currentCase,
      revertSnapshot,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'revert',
      `ย้อนกลับข้อมูลไปยังเวอร์ชัน ${formatThaiDate(revision.timestamp)} (บันทึกเดิม: ${revision.changeSummary})`
    );

    const updatedCases = cases.map((c) => (c.id === currentCase.id ? revertSnapshot : c));
    setCases(updatedCases);
    saveCases(updatedCases);
    setRevisions(getSavedRevisions());
    saveCaseToFirestore(revertSnapshot).catch((e) => console.warn('Firestore revert error:', e));

    logAction(
      'case_reverted',
      'ย้อนกลับข้อมูลสำนวน',
      `คดีดำ ${currentCase.blackCaseNo}`,
      `ย้อนกลับข้อมูลสำนวนคดีดำ ${currentCase.blackCaseNo} สู่เวอร์ชันก่อนหน้า (${formatThaiDate(revision.timestamp)})`,
      {
        caseId: currentCase.id,
        blackCaseNo: currentCase.blackCaseNo,
        revertedToRevisionId: revision.id,
      },
      currentCase.id
    );

    showToast(`↩️ ย้อนกลับข้อมูลสำนวน ${currentCase.blackCaseNo} เรียบร้อยแล้ว`);
    setIsRevisionModalOpen(false);
  };

  // Restore deleted case from trash
  const handleRestoreDeletedCase = async (backup: DeletedCaseBackup) => {
    if (!canEdit) {
      showToast('เฉพาะแอดมินหรือผู้ร่วมแก้ไขเท่านั้นที่สามารถกู้คืนสำนวนได้');
      return;
    }
    const restoredCase: AppealCase = {
      ...backup.caseData,
      updatedAt: new Date().toISOString(),
    };

    const newCases = [restoredCase, ...cases.filter((c) => c.id !== restoredCase.id)];
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(restoredCase).catch((e) => console.warn('Firestore restore error:', e));

    removeDeletedCase(backup.id);
    setDeletedCases(getDeletedCases());

    logAction(
      'case_restored',
      'กู้คืนสำนวนคดี',
      `คดีดำ ${restoredCase.blackCaseNo}`,
      `กู้คืนสำนวนคดีดำ ${restoredCase.blackCaseNo} ที่ถูกลบกลับคืนสู่ระบบ`,
      {
        caseId: restoredCase.id,
        blackCaseNo: restoredCase.blackCaseNo,
        court: restoredCase.court,
      },
      restoredCase.id
    );

    showToast(`♻️ กู้คืนสำนวน ${restoredCase.blackCaseNo} กลับเข้าสู่ระบบเรียบร้อย`);
  };

  // Helper to push an action onto the Undo stack (and display quick Undo toast)
  const pushUndoEntry = (
    entry: Omit<UndoHistoryEntry, 'id' | 'timestamp'>,
    toastMsg?: string
  ) => {
    const newEntry: UndoHistoryEntry = {
      ...JSON.parse(JSON.stringify(entry)),
      id: `undo_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
    };
    setUndoStack((prev) => [newEntry, ...prev].slice(0, 50));
    setRedoStack([]);
    setQuickUndo({
      type: entry.type === 'delete_case' ? 'delete' : entry.type === 'create_case' ? 'create' : 'edit',
      message: toastMsg || entry.label,
      backupId: entry.backupId,
      undoEntryId: newEntry.id,
    });
  };

  // Perform Undo (Ctrl+Z or Undo button)
  const performUndo = async () => {
    if (undoStack.length === 0) {
      showToast('ยังไม่มีรายการที่เพิ่งแก้ไขในเซสชันนี้ (สามารถดูประวัติย้อนหลังทั้งหมดได้ที่ปุ่ม "ย้อนหลังข้อมูล")');
      return;
    }

    const [latest, ...remainingUndo] = undoStack;
    const hasPermission = latest.requiredRole === 'complete' ? (canEdit || canComplete) : canEdit;
    if (!hasPermission) {
      showToast('คุณไม่มีสิทธิ์ย้อนกลับรายการนี้');
      return;
    }

    const actor = {
      name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
      role: userRole,
      email: user?.email || undefined,
    };

    try {
      if (latest.type === 'update_cases' && latest.caseSnapshots && latest.caseSnapshots.length > 0) {
        const snapshotMap = new Map<string, AppealCase>();
        latest.caseSnapshots.forEach((snap) => {
          const restored: AppealCase = {
            ...JSON.parse(JSON.stringify(snap.before)),
            updatedAt: new Date().toISOString(),
          };
          snapshotMap.set(snap.caseId, restored);
          const current = cases.find((c) => c.id === snap.caseId) || snap.after;
          recordCaseRevision(current, restored, actor, 'revert', `ย้อนกลับ (Ctrl+Z): ${latest.label}`);
        });

        const updatedCases = cases.map((c) => snapshotMap.get(c.id) || c);
        setCases(updatedCases);
        saveCases(updatedCases);
        setRevisions(getSavedRevisions());

        const changedList = Array.from(snapshotMap.values());
        if (changedList.length === 1) {
          saveCaseToFirestore(changedList[0]).catch((e) => console.warn('Firestore undo update error:', e));
        } else if (changedList.length > 1) {
          saveCasesBatchToFirestore(changedList).catch((e) => console.warn('Firestore undo batch error:', e));
        }

        const firstSnap = latest.caseSnapshots[0];
        logAction(
          'case_reverted',
          'ย้อนกลับข้อมูล (Ctrl+Z)',
          `คดีดำ ${firstSnap.before.blackCaseNo}`,
          `ย้อนกลับเหตุการณ์: ${latest.label}`,
          { caseId: firstSnap.caseId, blackCaseNo: firstSnap.before.blackCaseNo },
          firstSnap.caseId
        );
      } else if (latest.type === 'create_case' && latest.createdCase) {
        const targetId = latest.createdCase.id;
        const remainingCases = cases.filter((c) => c.id !== targetId);
        setCases(remainingCases);
        saveCases(remainingCases);
        deleteCaseFromFirestore(targetId).catch((e) => console.warn('Firestore undo create error:', e));

        logAction(
          'case_reverted',
          'ย้อนกลับการเพิ่มสำนวน (Ctrl+Z)',
          `คดีดำ ${latest.createdCase.blackCaseNo}`,
          `ยกเลิกการเพิ่มสำนวนคดีดำ ${latest.createdCase.blackCaseNo} ด้วยการกดย้อนกลับ`,
          { caseId: targetId, blackCaseNo: latest.createdCase.blackCaseNo },
          targetId
        );
      } else if (latest.type === 'delete_case' && latest.deletedCase) {
        const restoredCase: AppealCase = {
          ...JSON.parse(JSON.stringify(latest.deletedCase)),
          updatedAt: new Date().toISOString(),
        };
        const restoredList = [restoredCase, ...cases.filter((c) => c.id !== restoredCase.id)];
        setCases(restoredList);
        saveCases(restoredList);
        saveCaseToFirestore(restoredCase).catch((e) => console.warn('Firestore undo delete error:', e));
        removeDeletedCase(restoredCase.id);
        setDeletedCases(getDeletedCases());

        logAction(
          'case_restored',
          'กู้คืนสำนวนที่ลบ (Ctrl+Z)',
          `คดีดำ ${restoredCase.blackCaseNo}`,
          `กู้คืนสำนวนคดีดำ ${restoredCase.blackCaseNo} ที่ถูกลบด้วยปุ่มย้อนกลับ`,
          { caseId: restoredCase.id, blackCaseNo: restoredCase.blackCaseNo },
          restoredCase.id
        );
      }

      setUndoStack(remainingUndo);
      setRedoStack((prev) => [latest, ...prev].slice(0, 50));
      setQuickUndo({
        type: 'redo',
        message: `↩️ ย้อนกลับแล้ว: ยกเลิก "${latest.label}"${remainingUndo.length > 0 ? ` (เหลือย้อนกลับอีก ${remainingUndo.length} ขั้น)` : ''}`,
        redoEntryId: latest.id,
      });
    } catch (err) {
      console.error('Undo error:', err);
      showToast('เกิดข้อผิดพลาดในการย้อนกลับข้อมูล');
    }
  };

  // Perform Redo (Ctrl+Y or Ctrl+Shift+Z or Go Forward button)
  const performRedo = async () => {
    if (redoStack.length === 0) {
      showToast('ยังไม่มีรายการที่เพิ่งย้อนกลับให้กดไปข้างหน้า');
      return;
    }

    const [latest, ...remainingRedo] = redoStack;
    const hasPermission = latest.requiredRole === 'complete' ? (canEdit || canComplete) : canEdit;
    if (!hasPermission) {
      showToast('คุณไม่มีสิทธิ์ทำซ้ำรายการนี้');
      return;
    }

    const actor = {
      name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
      role: userRole,
      email: user?.email || undefined,
    };

    try {
      if (latest.type === 'update_cases' && latest.caseSnapshots && latest.caseSnapshots.length > 0) {
        const snapshotMap = new Map<string, AppealCase>();
        latest.caseSnapshots.forEach((snap) => {
          const reapplied: AppealCase = {
            ...JSON.parse(JSON.stringify(snap.after)),
            updatedAt: new Date().toISOString(),
          };
          snapshotMap.set(snap.caseId, reapplied);
          const current = cases.find((c) => c.id === snap.caseId) || snap.before;
          recordCaseRevision(current, reapplied, actor, 'edit', `ทำซ้ำ (Ctrl+Y): ${latest.label}`);
        });

        const updatedCases = cases.map((c) => snapshotMap.get(c.id) || c);
        setCases(updatedCases);
        saveCases(updatedCases);
        setRevisions(getSavedRevisions());

        const changedList = Array.from(snapshotMap.values());
        if (changedList.length === 1) {
          saveCaseToFirestore(changedList[0]).catch((e) => console.warn('Firestore redo update error:', e));
        } else if (changedList.length > 1) {
          saveCasesBatchToFirestore(changedList).catch((e) => console.warn('Firestore redo batch error:', e));
        }
      } else if (latest.type === 'create_case' && latest.createdCase) {
        const reCreated: AppealCase = {
          ...JSON.parse(JSON.stringify(latest.createdCase)),
          updatedAt: new Date().toISOString(),
        };
        const updated = [reCreated, ...cases.filter((c) => c.id !== reCreated.id)];
        setCases(updated);
        saveCases(updated);
        saveCaseToFirestore(reCreated).catch((e) => console.warn('Firestore redo create error:', e));
      } else if (latest.type === 'delete_case' && latest.deletedCase) {
        const targetId = latest.deletedCase.id;
        const remaining = cases.filter((c) => c.id !== targetId);
        setCases(remaining);
        saveCases(remaining);
        deleteCaseFromFirestore(targetId).catch((e) => console.warn('Firestore redo delete error:', e));
        recordDeletedCase(latest.deletedCase, { name: actor.name, role: actor.role });
        setDeletedCases(getDeletedCases());
      }

      setRedoStack(remainingRedo);
      setUndoStack((prev) => [latest, ...prev].slice(0, 50));
      setQuickUndo({
        type: latest.type === 'delete_case' ? 'delete' : latest.type === 'create_case' ? 'create' : 'edit',
        message: `↪️ ไปข้างหน้าแล้ว: "${latest.label}"${remainingRedo.length > 0 ? ` (ไปข้างหน้าได้อีก ${remainingRedo.length} ขั้น)` : ''}`,
        undoEntryId: latest.id,
      });
    } catch (err) {
      console.error('Redo error:', err);
      showToast('เกิดข้อผิดพลาดในการทำซ้ำข้อมูล');
    }
  };

  // Quick Undo handler (for bottom toast)
  const handleQuickUndo = async () => {
    if (!quickUndo) return;
    if (quickUndo.undoEntryId && undoStack.some((u) => u.id === quickUndo.undoEntryId)) {
      await performUndo();
      return;
    }
    if (quickUndo.type === 'edit' && quickUndo.revisionId) {
      const allRevs = getSavedRevisions();
      const rev = allRevs.find((r) => r.id === quickUndo.revisionId);
      if (rev) {
        await handleRevertToRevision(rev);
      }
    } else if (quickUndo.type === 'delete' && quickUndo.backupId) {
      const allDels = getDeletedCases();
      const backup = allDels.find((b) => b.id === quickUndo.backupId);
      if (backup) {
        await handleRestoreDeletedCase(backup);
      }
    }
    setQuickUndo(null);
  };

  // Refs to keep global Ctrl+Z / Ctrl+Y keyboard handler always fresh without stale closures
  const performUndoRef = React.useRef(performUndo);
  performUndoRef.current = performUndo;
  const performRedoRef = React.useRef(performRedo);
  performRedoRef.current = performRedo;
  const hasBlockingModalOpenRef = React.useRef(false);

  // Confirmation dialog state (Workspace skill requirement for destructive/mutating operations)
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    isDestructive?: boolean;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Initial Load from localStorage & Initialize Auth
  useEffect(() => {
    let isMounted = true;
    const loadedCases = getSavedCases();
    setCases(loadedCases);

    const loadedFollowUps = getSavedFollowUps();
    setFollowUps(loadedFollowUps);

    const loadedConfig = getSavedSheetConfig();
    setSheetConfig(loadedConfig);

    const loadedRosters = getSavedDutyRosters();
    setDutyRosters(loadedRosters);
    if (loadedRosters.length > 0) {
      setActiveDutyRosterId(loadedRosters[0].id);
    }

    // Initialize Auth Listener & Verify Saved PIN Session against Firestore Server
    const savedPinSession = getSavedPinAdminSession();
    let pinCheckPending = Boolean(savedPinSession && savedPinSession.pinRole && savedPinSession.pinSessionId);

    if (savedPinSession && savedPinSession.pinRole && savedPinSession.pinSessionId) {
      const savedRole = savedPinSession.pinRole;
      const savedSessionId = savedPinSession.pinSessionId;
      verifyPinSessionFromServer(savedRole)
        .then((res) => {
          if (!isMounted) return;
          if (res.status === 'ok') {
            if (!res.session || res.session.sessionId !== savedSessionId) {
              clearPinAdminSession();
              setUser(null);
              setPinTakeoverNotice({
                roleLabel: savedRole === 'admin' ? 'ผู้ดูแลระบบ (Admin PIN)' : 'เจ้าหน้าที่คุมอุทธรณ์ (PIN)',
                deviceLabel: res.session?.deviceLabel,
                loggedInAt: res.session?.loggedInAt,
                isCleared: !res.session,
              });
            } else {
              setUser(savedPinSession);
            }
          } else {
            // Offline fallback: retain session until server sync resumes
            setUser(savedPinSession);
          }
        })
        .catch((err) => {
          console.warn('Boot PIN session verification error:', err);
          if (!isMounted) return;
          setUser(savedPinSession);
        })
        .finally(() => {
          pinCheckPending = false;
          if (isMounted) setAuthInitializing(false);
        });
    }

    const unsubscribe = initAuth(
      (currentUser, accessToken) => {
        if (!isMounted) return;
        setUser(currentUser);
        setToken(accessToken || null);
        if (!pinCheckPending) {
          setAuthInitializing(false);
        }
      },
      () => {
        if (!isMounted) return;
        if (!getSavedPinAdminSession()) {
          setUser(null);
          setToken(null);
        }
        if (!pinCheckPending) {
          setAuthInitializing(false);
        }
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Single-Device PIN Session Enforcement (Latest Login Wins across devices & tabs)
  const activePinAuthUser = isPinAdmin || isPinAppealOfficer ? (user as AppAuthUser) : null;
  const activePinRole: PinSessionRole | undefined = activePinAuthUser
    ? activePinAuthUser.pinRole || (isPinAdmin ? 'admin' : 'appeal_officer')
    : undefined;
  const activePinSessionId = activePinAuthUser?.pinSessionId;

  useEffect(() => {
    if (!activePinRole || !activePinSessionId) return;

    const roleLabel =
      activePinRole === 'admin' ? 'ผู้ดูแลระบบ (Admin PIN)' : 'เจ้าหน้าที่คุมอุทธรณ์ (PIN)';

    const forceSignOutDisplacedPinSession = (notice: PinTakeoverNotice) => {
      clearPinAdminSession(activePinRole);
      setIsAdminPinModalOpen(false);
      setUser(null);
      setToken(null);
      setPinTakeoverNotice(notice);
      showToast('ระบบออกจากระบบอัตโนมัติ เนื่องจากมีการเข้าใช้งานรหัส PIN นี้จากเครื่องอื่นล่าสุด');
    };

    const unsubPinSession = subscribeToPinSession(
      activePinRole,
      ({ session, fromCache, hasPendingWrites }) => {
        if (isClaimingPinRef.current || isVoluntaryLogoutRef.current || hasPendingWrites) {
          return;
        }
        // Only enforce against server-confirmed snapshots to avoid stale local cache false positives
        if (fromCache) return;

        if (!session) {
          forceSignOutDisplacedPinSession({
            roleLabel,
            isCleared: true,
          });
          return;
        }

        if (session.sessionId !== activePinSessionId) {
          forceSignOutDisplacedPinSession({
            roleLabel,
            deviceLabel: session.deviceLabel,
            loggedInAt: session.loggedInAt,
          });
        }
      },
      (err) => {
        console.warn('Real-time PIN session watchdog error:', err);
      }
    );

    // Enforce latest-login-wins per PIN role across tabs (different PIN roles stay independent)
    const roleStorageKey = getPinSessionStorageKey(activePinRole);
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key !== roleStorageKey) return;
      if (isClaimingPinRef.current || isVoluntaryLogoutRef.current) return;

      if (!e.newValue) {
        forceSignOutDisplacedPinSession({
          roleLabel,
          isCleared: true,
        });
        return;
      }

      try {
        const parsed = JSON.parse(e.newValue) as AppAuthUser;
        if (
          parsed?.pinRole === activePinRole &&
          parsed?.pinSessionId &&
          parsed.pinSessionId !== activePinSessionId
        ) {
          forceSignOutDisplacedPinSession({
            roleLabel,
            deviceLabel: parsed.deviceLabel || 'แท็บอื่นในเบราว์เซอร์เดียวกัน',
            loggedInAt: parsed.loggedInAt,
          });
        }
      } catch {
        // Ignore malformed storage values
      }
    };

    window.addEventListener('storage', handleStorageSync);

    return () => {
      unsubPinSession();
      window.removeEventListener('storage', handleStorageSync);
    };
  }, [activePinRole, activePinSessionId]);

  // Real-time Firestore Subscriptions (active for all users, live sync across all devices)
  useEffect(() => {
    // Ensure settings document exists on first boot (never seeds sample cases or overwrites existing data)
    seedInitialFirestoreDataIfEmpty().catch((e) =>
      console.warn('Settings initialization check error:', e)
    );

    // 1. Real-time subscribe to all cases (all clients sync instantly)
    const unsubCases = subscribeToCases(
      (remoteCases) => {
        setConnectionStatus('connected');
        setCases(remoteCases);
        saveCases(remoteCases);
      },
      (err) => {
        console.warn('Real-time cases sync error:', err);
        setConnectionStatus('error');
      }
    );

    // 2. Real-time subscribe to monthly duty rosters
    const unsubRosters = subscribeToDutyRosters(
      (remoteRosters) => {
        setDutyRosters(remoteRosters);
        saveDutyRosters(remoteRosters);
        if (!activeDutyRosterId && remoteRosters[0]) {
          setActiveDutyRosterId(remoteRosters[0].id);
        }
      },
      (err) => {
        console.warn('Real-time duty rosters sync error:', err);
        setConnectionStatus('error');
      }
    );

    // 3. Real-time subscribe to daily follow-ups
    const unsubFollowUps = subscribeToFollowUps(
      (remoteFollowUps) => {
        setFollowUps(remoteFollowUps);
        saveFollowUps(remoteFollowUps);
      },
      (err) => {
        console.warn('Real-time followups sync error:', err);
        setConnectionStatus('error');
      }
    );

    // 4. Real-time subscribe to project permissions
    const unsubSettings = subscribeToProjectSettings(
      (settings) => {
        setProjectSettings(settings);
      },
      (err) => console.warn('Real-time settings sync error:', err)
    );

    // 5. Permission requests (only when user is logged in)
    let unsubRequests: (() => void) | undefined;
    if (user) {
      unsubRequests = subscribeToPermissionRequests(
        (reqs) => {
          setPermissionRequests(reqs);
        },
        (err) => console.warn('Real-time permission requests error:', err)
      );
    }

    // 6. Real-time subscribe to activity logs (ประวัติการทำงาน)
    const unsubLogs = subscribeToActivityLogs(
      (remoteLogs) => {
        if (remoteLogs) {
          setActivityLogs(remoteLogs);
          saveActivityLogs(remoteLogs);
        }
      },
      (err) => console.warn('Real-time activity logs sync error:', err)
    );

    // 7. Real-time subscribe to Word (.docx) templates
    const unsubWordTemplates = subscribeToWordTemplates(
      (remoteTemplates) => {
        setWordTemplates(remoteTemplates);
        saveWordTemplates(remoteTemplates);
      },
      (err) => console.warn('Real-time word templates sync error:', err)
    );

    // 8. Real-time subscribe to System Prosecutor Directory
    const unsubProsecutors = subscribeToProsecutors(
      (remoteProsecutors) => {
        setProsecutors(remoteProsecutors);
        saveProsecutorsToLocal(remoteProsecutors);
      },
      (err) => console.warn('Real-time prosecutors sync error:', err)
    );

    // 9. Real-time subscribe to System Legal Officer Directory
    const unsubLegalOfficers = subscribeToLegalOfficers(
      (remoteOfficers) => {
        setLegalOfficers(remoteOfficers);
        saveLegalOfficersToLocal(remoteOfficers);
      },
      (err) => console.warn('Real-time legal officers sync error:', err)
    );

    // 10. Real-time subscribe to Daily Filing Targets
    const unsubDailyTargets = subscribeToDailyFilingTargets(
      (remoteTargets) => {
        setDailyFilingTargets(remoteTargets);
        saveDailyFilingTargetsToLocal(remoteTargets);
      },
      (err) => console.warn('Real-time daily filing targets sync error:', err)
    );

    return () => {
      unsubCases();
      unsubRosters();
      unsubFollowUps();
      unsubSettings();
      if (unsubRequests) unsubRequests();
      unsubLogs();
      unsubWordTemplates();
      unsubProsecutors();
      unsubLegalOfficers();
      unsubDailyTargets();
    };
  }, [user]);

  // Save to localStorage whenever data changes
  useEffect(() => {
    saveCases(cases);
  }, [cases]);

  useEffect(() => {
    if (activityLogs.length > 0) {
      saveActivityLogs(activityLogs);
    }
  }, [activityLogs]);

  useEffect(() => {
    if (followUps.length > 0) {
      saveFollowUps(followUps);
    }
  }, [followUps]);

  useEffect(() => {
    if (dutyRosters.length > 0) {
      saveDutyRosters(dutyRosters);
    }
  }, [dutyRosters]);

  useEffect(() => {
    saveWordTemplates(wordTemplates);
  }, [wordTemplates]);

  useEffect(() => {
    saveProsecutorsToLocal(prosecutors);
  }, [prosecutors]);

  useEffect(() => {
    saveLegalOfficersToLocal(legalOfficers);
  }, [legalOfficers]);

  useEffect(() => {
    saveDailyFilingTargetsToLocal(dailyFilingTargets);
  }, [dailyFilingTargets]);

  useEffect(() => {
    saveSheetConfig(sheetConfig);
  }, [sheetConfig]);

  // Compute today's duty officer from loaded duty rosters
  const todayDutyOfficer = React.useMemo(() => {
    const todayInfo = getTodayDuty(dutyRosters);
    if (!todayInfo || todayInfo.duty.isHoliday || !todayInfo.duty.officers.length) {
      return undefined;
    }
    return todayInfo.duty.officers[0]?.name;
  }, [dutyRosters]);

  // Auth Handlers
  const handleLogin = async () => {
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        showToast(`ยินดีต้อนรับ ${result.user.displayName || result.user.email}`);
      }
    } catch (err: any) {
      console.error('Login error', err);
      let errorMsg = err.message || 'ไม่สามารถเข้าสู่ระบบ Google ได้ โปรดลองอีกครั้ง';
      const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
      
      if (err.code === 'auth/unauthorized-domain' || err.message?.includes('unauthorized-domain')) {
        errorMsg = `auth/unauthorized-domain: โดเมน "${currentHost}" ยังไม่ได้รับการเพิ่มใน Authorized domains ของ Firebase Console`;
      } else if (err.code === 'auth/operation-not-allowed' || err.message?.includes('operation-not-allowed')) {
        errorMsg = 'auth/operation-not-allowed: โปรดไปที่ Firebase Console > Authentication > Sign-in method แล้วเปิดใช้งาน (Enable) "Google"';
      } else if (err.code === 'auth/popup-blocked' || err.message?.includes('popup-blocked')) {
        errorMsg = 'auth/popup-blocked: เบราว์เซอร์ของคุณบล็อกหน้าต่างป๊อปอัป โปรดกดอนุญาตป๊อปอัป (Pop-up allowed) ที่แถบ URL ด้านบน แล้วลองอีกครั้ง';
      } else if (err.code === 'auth/popup-closed-by-user') {
        errorMsg = 'หน้าต่างเข้าสู่ระบบถูกปิดก่อนทำรายการเสร็จสิ้น โปรดลองใหม่อีกครั้ง';
      } else if (err.code === 'auth/network-request-failed') {
        errorMsg = 'การเชื่อมต่อเครือข่ายขัดข้อง โปรดตรวจสอบอินเทอร์เน็ต';
      } else {
        errorMsg = `เกิดข้อผิดพลาด (${err.code || 'error'}): ${err.message || ''}`;
      }
      
      setLoginError(errorMsg);
      showToast('ไม่สามารถเข้าสู่ระบบได้ โปรดตรวจสอบข้อความแจ้งเตือน');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handlePinLogin = async (pin: string): Promise<{ success: boolean; error?: string }> => {
    isClaimingPinRef.current = true;
    setIsPinLoggingIn(true);
    let attemptedRole: PinSessionRole | undefined;
    try {
      const pinUser = loginWithAdminPin(pin, projectSettings.adminPin || DEFAULT_ADMIN_PIN);
      const pinRole: PinSessionRole = pinUser.pinRole || (pinUser.isPinAdmin ? 'admin' : 'appeal_officer');
      attemptedRole = pinRole;
      const sessionId = pinUser.pinSessionId!;
      const deviceLabel = pinUser.deviceLabel || 'เว็บเบราว์เซอร์';

      await claimPinSession(pinRole, sessionId, deviceLabel);

      setPinTakeoverNotice(null);
      setLoginError(null);
      setUser(pinUser);

      recordCriticalActivity({
        actionType: 'pin_login',
        actionLabel: pinRole === 'admin' ? 'ล็อกอิน Admin PIN (เครื่องล่าสุด)' : 'ล็อกอิน จนท.คุมอุทธรณ์ PIN (เครื่องล่าสุด)',
        actorName: pinUser.displayName || (pinRole === 'admin' ? 'ผู้ดูแลระบบ (Admin PIN)' : 'เจ้าหน้าที่คุมอุทธรณ์ (PIN)'),
        actorRole: pinRole,
        targetTitle: deviceLabel,
        details: `เข้าสู่ระบบด้วยรหัส PIN (${pinRole === 'admin' ? 'ผู้ดูแลระบบ' : 'เจ้าหน้าที่คุมอุทธรณ์'}) จากอุปกรณ์: ${deviceLabel} (จำกัด 1 เครื่องต่อรหัส PIN นี้)`,
        metadata: {
          pinRole,
          deviceLabel,
          sessionIdPrefix: sessionId.slice(0, 12),
        },
      })
        .then((newLog) => {
          setActivityLogs((prev) => {
            const updated = [newLog, ...prev.filter((l) => l.id !== newLog.id)];
            saveActivityLogs(updated);
            return updated;
          });
        })
        .catch((err) => console.warn('pin_login activity log error:', err));

      if (pinUser.isPinAppealOfficer || pin.trim() === '000111') {
        showToast('เข้าสู่ระบบสำเร็จ: เจ้าหน้าที่คุมอุทธรณ์ (ใช้งานได้ 1 เครื่องสำหรับรหัส PIN นี้)');
      } else {
        showToast('เข้าสู่ระบบสำเร็จ: ผู้ดูแลระบบ (ใช้งานได้ 1 เครื่องสำหรับรหัส PIN นี้)');
      }
      return { success: true };
    } catch (err: any) {
      if (attemptedRole) {
        clearPinAdminSession(attemptedRole);
      }
      const rawMsg = err?.message || 'รหัส PIN ไม่ถูกต้อง หรือไม่สามารถยืนยันเซสชันได้';
      let friendlyMsg = rawMsg;
      if (rawMsg.includes('Missing or insufficient permissions') || rawMsg.includes('permission-denied')) {
        friendlyMsg = 'ไม่สามารถยืนยันเซสชันเครื่องเดียวได้ เนื่องจากสิทธิ์ Firestore Rules ยังไม่อนุญาต';
      } else if (rawMsg.includes('offline') || rawMsg.includes('unavailable')) {
        friendlyMsg = 'ไม่สามารถยืนยันเซสชันเครื่องเดียวได้ โปรดตรวจสอบการเชื่อมต่ออินเทอร์เน็ต';
      }
      showToast(friendlyMsg);
      return { success: false, error: friendlyMsg };
    } finally {
      isClaimingPinRef.current = false;
      setIsPinLoggingIn(false);
    }
  };

  const handleGuestLogin = () => {
    setPinTakeoverNotice(null);
    setUser({
      uid: 'viewer-guest',
      email: null,
      displayName: 'ผู้เยี่ยมชม (Viewer)',
      photoURL: null,
      isPinAdmin: false,
    });
    showToast('เข้าชมในโหมดดูข้อมูลทั่วไป (Read-only)');
  };

  const handleLogout = async () => {
    isVoluntaryLogoutRef.current = true;
    const currentPinUser = isPinAdmin || isPinAppealOfficer ? (user as AppAuthUser) : null;
    const currentPinRole: PinSessionRole | undefined = currentPinUser
      ? currentPinUser.pinRole || (isPinAdmin ? 'admin' : 'appeal_officer')
      : undefined;
    const currentPinSessionId = currentPinUser?.pinSessionId;

    try {
      if (currentPinRole && currentPinSessionId) {
        await releasePinSession(currentPinRole, currentPinSessionId);
      }
      await logout(currentPinRole);
      clearPinAdminSession(currentPinRole);
      setPinTakeoverNotice(null);
      setUser(null);
      setToken(null);
      showToast('ออกจากระบบเรียบร้อยแล้ว');
    } finally {
      isVoluntaryLogoutRef.current = false;
    }
  };

  const handleUpdateAdminPin = async (newPin: string) => {
    if (!user || userRole !== 'admin') return;
    try {
      const updated = await updateAdminPin(newPin, projectSettings, user.displayName || user.email || 'admin');
      setProjectSettings(updated);
      logAction(
        'admin_pin_changed',
        'เปลี่ยนรหัส PIN ผู้ดูแลระบบ',
        'Admin PIN',
        'ทำการเปลี่ยนรหัสผ่าน PIN ผู้ดูแลระบบ'
      );
      showToast(`อัปเดตรหัส PIN แอดมินสำเร็จ`);
    } catch (err: any) {
      console.error('Update PIN failed', err);
      showToast('บันทึกรหัส PIN ไม่สำเร็จ: ' + err.message);
      throw err;
    }
  };

  // Permission Request & Management Handlers
  const handleRequestEdit = async (
    note: string,
    requestedRole: 'editor' | 'appeal_officer' = 'appeal_officer'
  ) => {
    if (!user || !user.email) return;
    try {
      await requestEditPermission(
        {
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
        },
        note,
        requestedRole
      );
      showToast(
        requestedRole === 'appeal_officer'
          ? 'ส่งคำขอสิทธิ์เจ้าหน้าที่คุมอุทธรณ์ไปยังแอดมินแล้ว'
          : 'ส่งคำขอสิทธิ์ผู้ร่วมแก้ไขข้อมูลไปยังแอดมินแล้ว'
      );
    } catch (err: any) {
      console.error('Request edit failed:', err);
      showToast('ส่งคำขอไม่สำเร็จ: ' + err.message);
    }
  };

  const handleApproveRequest = async (
    requestId: string,
    userEmail: string,
    role: 'editor' | 'appeal_officer' = 'appeal_officer'
  ) => {
    if (!user?.email) return;
    setIsProcessingPermissions(true);
    try {
      await approveEditPermission(requestId, userEmail, projectSettings, user.email, role);
      logAction(
        'permission_approved',
        'อนุมัติคำขอสิทธิ์',
        userEmail,
        `อนุมัติคำขอสิทธิ์เข้าใช้งานในบทบาท ${role === 'appeal_officer' ? 'เจ้าหน้าที่คุมอุทธรณ์ (ดูสำนวนและกดเสร็จสิ้นเท่านั้น)' : 'ผู้ร่วมแก้ไข'} ให้แก่ ${userEmail}`,
        {
          userEmail,
          approvedRole: role,
          requestId,
        }
      );
      showToast(
        role === 'appeal_officer'
          ? `อนุมัติสิทธิ์เจ้าหน้าที่คุมอุทธรณ์ให้ "${userEmail}" เรียบร้อยแล้ว (ดูสำนวนและกดเสร็จสิ้นเท่านั้น)`
          : `อนุมัติสิทธิ์ผู้ร่วมแก้ไขให้ "${userEmail}" เรียบร้อยแล้ว`
      );
    } catch (err: any) {
      console.error('Approve failed:', err);
      showToast('อนุมัติไม่สำเร็จ: ' + err.message);
    } finally {
      setIsProcessingPermissions(false);
    }
  };

  const handleRejectRequest = async (requestId: string) => {
    setIsProcessingPermissions(true);
    try {
      await rejectEditPermission(requestId);
      logAction(
        'permission_rejected',
        'ปฏิเสธคำขอสิทธิ์',
        `คำขอ ${requestId}`,
        'ปฏิเสธคำขอสิทธิ์เข้าใช้งานระบบ',
        { requestId }
      );
      showToast('ปฏิเสธคำขอสิทธิ์เรียบร้อยแล้ว');
    } catch (err: any) {
      console.error('Reject failed:', err);
      showToast('เกิดข้อผิดพลาด: ' + err.message);
    } finally {
      setIsProcessingPermissions(false);
    }
  };

  const handleAddEditor = async (email: string) => {
    if (!user?.email) return;
    setIsProcessingPermissions(true);
    try {
      await addAllowedEditor(email, projectSettings, user.email);
      logAction(
        'permission_changed',
        'เพิ่มสิทธิ์ผู้ร่วมแก้ไข',
        email,
        `เพิ่มสิทธิ์ผู้ร่วมแก้ไข (Editor) ให้แก่ ${email}`,
        { email, grantedRole: 'editor' }
      );
      showToast(`เพิ่มสิทธิ์ผู้ร่วมแก้ไขให้ "${email}" สำเร็จ`);
    } catch (err: any) {
      console.error('Add editor failed:', err);
      showToast('ไม่สามารถเพิ่มผู้ใช้งานได้: ' + err.message);
    } finally {
      setIsProcessingPermissions(false);
    }
  };

  const handleRemoveEditor = async (email: string) => {
    if (!user?.email) return;
    setIsProcessingPermissions(true);
    try {
      await removeAllowedEditor(email, projectSettings, user.email);
      logAction(
        'permission_changed',
        'เพิกถอนสิทธิ์ผู้ร่วมแก้ไข',
        email,
        `เพิกถอนสิทธิ์ผู้ร่วมแก้ไขของ ${email}`,
        { email, removedRole: 'editor' }
      );
      showToast(`เพิกถอนสิทธิ์ผู้ร่วมแก้ไขของ "${email}" เรียบร้อยแล้ว`);
    } catch (err: any) {
      console.error('Remove editor failed:', err);
      showToast('ไม่สามารถเพิกถอนสิทธิ์ได้: ' + err.message);
    } finally {
      setIsProcessingPermissions(false);
    }
  };

  const handleAddAppealOfficer = async (email: string) => {
    if (!user?.email) return;
    setIsProcessingPermissions(true);
    try {
      await addAllowedAppealOfficer(email, projectSettings, user.email);
      logAction(
        'permission_changed',
        'เพิ่มสิทธิ์จนท.คุมอุทธรณ์',
        email,
        `แต่งตั้งสิทธิ์เจ้าหน้าที่คุมอุทธรณ์ให้แก่ ${email} (มีอำนาจกดเสร็จสิ้นและตรวจดูสำนวน)`,
        { email, grantedRole: 'appeal_officer' }
      );
      showToast(`เพิ่มสิทธิ์เจ้าหน้าที่คุมอุทธรณ์ให้ "${email}" เรียบร้อยแล้ว (ดูสำนวนและกดเสร็จสิ้นเท่านั้น)`);
    } catch (err: any) {
      console.error('Add appeal officer failed:', err);
      showToast('ไม่สามารถเพิ่มผู้ใช้งานได้: ' + err.message);
    } finally {
      setIsProcessingPermissions(false);
    }
  };

  const handleRemoveAppealOfficer = async (email: string) => {
    if (!user?.email) return;
    setIsProcessingPermissions(true);
    try {
      await removeAllowedAppealOfficer(email, projectSettings, user.email);
      logAction(
        'permission_changed',
        'เพิกถอนสิทธิ์จนท.คุมอุทธรณ์',
        email,
        `เพิกถอนสิทธิ์เจ้าหน้าที่คุมอุทธรณ์ของ ${email}`,
        { email, removedRole: 'appeal_officer' }
      );
      showToast(`เพิกถอนสิทธิ์เจ้าหน้าที่คุมอุทธรณ์ของ "${email}" เรียบร้อยแล้ว`);
    } catch (err: any) {
      console.error('Remove appeal officer failed:', err);
      showToast('ไม่สามารถเพิกถอนสิทธิ์ได้: ' + err.message);
    } finally {
      setIsProcessingPermissions(false);
    }
  };

  // Push all local data from this machine to Firestore
  const handlePushLocalToCloud = async () => {
    if (!user || userRole !== 'admin') return;
    setIsPushingLocal(true);
    try {
      const res = await uploadAllLocalDataToFirestore(cases, dutyRosters, followUps);
      showToast(`ส่งข้อมูลขึ้น Cloud สำเร็จ (${res.casesCount} สำนวน, ${res.rostersCount} ตารางเวร, ${res.followUpsCount} รายการตามคำพิพากษา)`);
    } catch (err: any) {
      console.error('Push to cloud error:', err);
      showToast(`ส่งข้อมูลไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsPushingLocal(false);
    }
  };

  // Download JSON Backup (สำหรับแอดมินดาวน์โหลดข้อมูลทั้งหมด สำนวน, ตารางเวรชี้, รายการติดตาม ไปเก็บออฟไลน์)
  const handleDownloadJsonBackup = () => {
    if (userRole !== 'admin') {
      showToast('เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถดาวน์โหลดไฟล์สำรองข้อมูลได้');
      return;
    }

    try {
      const result = downloadApplicationJsonBackup({
        cases,
        dutyRosters,
        followUps,
        userEmail: user?.email || (isPinAdmin ? 'Admin (PIN)' : 'Admin'),
      });

      if (result.success) {
        showToast(
          `ดาวน์โหลดไฟล์สำรองข้อมูล "${result.filename}" เรียบร้อยแล้ว (${result.counts.cases} สำนวน, ${result.counts.dutyRosters} ตารางเวรชี้, ${result.counts.followUps} รายการติดตาม)`
        );
      }
    } catch (err: any) {
      console.error('Download backup failed:', err);
      showToast(`การดาวน์โหลดไฟล์สำรองข้อมูลขัดข้อง: ${err?.message || 'กรุณาลองใหม่อีกครั้ง'}`);
    }
  };

  // Synchronize live with Google Sheets
  const handleSyncWithSheet = async () => {
    if (!sheetConfig) {
      setIsSheetModalOpen(true);
      return;
    }
    const currentToken = token || (await getAccessToken());
    if (!currentToken) {
      showToast('โปรดเข้าสู่ระบบ Google เพื่อซิงค์กับ Google Sheets');
      handleLogin();
      return;
    }

    setIsSyncing(true);
    try {
      // 1. ดึงสำนวนคุมอุทธรณ์
      const remoteCases = await fetchAppealCases(currentToken, sheetConfig.spreadsheetId);
      if (remoteCases.length > 0) {
        setCases(remoteCases);
        saveCases(remoteCases);
      }

      // 2. ดึงรายการติดตามคำพิพากษารายวัน
      const remoteFollowUps = await fetchDailyFollowUps(currentToken, sheetConfig.spreadsheetId);
      if (remoteFollowUps.length > 0) {
        setFollowUps(remoteFollowUps);
        saveFollowUps(remoteFollowUps);
      }

      setSheetConfig({
        ...sheetConfig,
        lastSyncedAt: new Date().toISOString(),
      });

      showToast('ซิงค์ข้อมูลกับ Google Sheets สำเร็จเรียบร้อย');
    } catch (err: any) {
      console.error('Sync failed', err);
      showToast(`การซิงค์ขัดข้อง: ${err.message || 'กรุณาลองใหม่อีกครั้ง'}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // Add new appeal case
  const handleSaveNewCase = async (
    caseData: Omit<AppealCase, 'id' | 'createdAt' | 'updatedAt'>,
    saveToCalendar: boolean
  ) => {
    if (!canEdit) {
      showToast('เฉพาะแอดมินหรือผู้ร่วมแก้ไขเท่านั้นที่สามารถเพิ่มสำนวนได้ (เจ้าหน้าที่คุมอุทธรณ์ไม่มีสิทธิ์เพิ่มสำนวน)');
      return;
    }
    const nowIso = new Date().toISOString();
    const newId = `case_${Date.now()}`;
    const newCase: AppealCase = {
      ...caseData,
      id: newId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    // หากสำนวนใหม่เป็น "สำนวนแยกฟ้องจำเลยที่ปฏิเสธ" ที่สร้างจากสำนวนแรก
    // ให้บันทึกเฉพาะสถานะ "แยกฟ้องเสร็จแล้ว" บนสำนวนแรก โดยไม่แตะต้อง isCompleted ของสำนวนแรกเด็ดขาด
    let updatedParentCase: AppealCase | null = null;
    let baseCases = cases;
    if (newCase.isSeveredCase && newCase.severedFromCaseId) {
      const parentTarget = cases.find((c) => c.id === newCase.severedFromCaseId);
      if (parentTarget) {
        updatedParentCase = {
          ...parentTarget,
          hasPartialDenial: true,
          hasPendingSeveredFiling: true,
          isSeveredFilingCompleted: true,
          severedFilingCompletedDate: parentTarget.severedFilingCompletedDate || newCase.filingDate || getTodayString(),
          severedNewBlackCaseNo: newCase.blackCaseNo,
          severedNewCaseId: newCase.id,
          updatedAt: nowIso,
          // สำนวนแรกยังคงสถานะ isCompleted เดิมไว้ (ไม่ปิดการคุมอุทธรณ์)
        };
        baseCases = cases.map((c) => (c.id === parentTarget.id ? updatedParentCase! : c));
        saveCaseToFirestore(updatedParentCase).catch((e) =>
          console.warn('Firestore update parent split status error:', e)
        );
      }
    }

    // Update state immediately
    const updated = [newCase, ...baseCases];
    setCases(updated);
    saveCases(updated);
    saveCaseToFirestore(newCase).catch((e) => console.warn('Firestore save case error:', e));
    pushUndoEntry(
      {
        type: 'create_case',
        label: `เพิ่มสำนวนคดีดำ ${newCase.blackCaseNo}`,
        requiredRole: 'edit',
        createdCase: newCase,
      },
      `เพิ่มสำนวนดำ ${newCase.blackCaseNo} เรียบร้อยแล้ว`
    );
    const filingProgress = getDailyFilingProgress(newCase.filingDate, updated, dailyFilingTargets);
    if (filingProgress.isTargetSet && filingProgress.isIncomplete) {
      showToast(
        `เพิ่มสำนวนดำ ${newCase.blackCaseNo} แล้ว — ⚠️ ยังกรอกปริมาณสำนวนคดีที่ฟ้องในวันนั้นไม่ครบ (${filingProgress.actualCount}/${filingProgress.expectedCount} สำนวน • ขาดอีก ${filingProgress.remainingCount})`
      );
    } else if (filingProgress.isTargetSet && filingProgress.isComplete) {
      showToast(
        `เพิ่มสำนวนดำ ${newCase.blackCaseNo} แล้ว — ✅ กรอกปริมาณสำนวนคดีที่ฟ้องวันที่ ${formatThaiDate(newCase.filingDate, { short: true })} ครบ ${filingProgress.expectedCount}/${filingProgress.expectedCount} สำนวนแล้ว!`
      );
    } else {
      showToast(`เพิ่มสำนวนดำ ${newCase.blackCaseNo} ครบกำหนด 1 เดือนเรียบร้อยแล้ว`);
    }

    logAction(
      'case_created',
      'เพิ่มสำนวนคดีใหม่',
      `คดีดำ ${newCase.blackCaseNo}`,
      `เพิ่มสำนวนคดีดำ ${newCase.blackCaseNo} เข้าสู่ระบบ (ศาล: ${newCase.court}, อัยการ: ${newCase.responsiblePerson || '-'})`,
      {
        blackCaseNo: newCase.blackCaseNo,
        redCaseNo: newCase.redCaseNo,
        court: newCase.court,
        prosecutorName: newCase.responsiblePerson,
      },
      newId
    );

    // Synchronize to Google Sheets if connected
    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken) {
      try {
        const nextIndex = cases.length + 1;
        const rowIndex = await appendAppealCase(currentToken, sheetConfig.spreadsheetId, newCase, nextIndex);
        // update rowIndex locally
        setCases((prev) =>
          prev.map((c) => (c.id === newId ? { ...c, sheetRowIndex: rowIndex } : c))
        );
      } catch (err) {
        console.error('Failed to append case to Google Sheet', err);
      }
    }

    // Add to Google Calendar if requested
    if (saveToCalendar && currentToken) {
      try {
        const eventId = await createAppealCalendarEvent(currentToken, newCase);
        setCases((prev) =>
          prev.map((c) => (c.id === newId ? { ...c, googleCalendarEventId: eventId } : c))
        );
        showToast('เพิ่มการแจ้งเตือนลงใน Google Calendar เรียบร้อยแล้ว');
      } catch (err: any) {
        console.error('Calendar error', err);
      }
    }
  };

  // Mark Case as Complete (CRITICAL requirement: สำนวนที่เสร็จสิ้นแล้วไม่ต้องแจ้งเตือนอีกต่อไป)
  const handleConfirmComplete = async (
    caseId: string,
    reason: CaseCompletionReason,
    completedDate: string,
    notes?: string,
    isNoAppealConfirmed?: boolean
  ) => {
    const targetCase = cases.find((c) => c.id === caseId);
    if (!targetCase) return;

    const updatedCase: AppealCase = {
      ...targetCase,
      isCompleted: true, // ปิดการแจ้งเตือนถาวร (ยกเว้น อ.กุลชาติ หากยังไม่ยืนยันไม่อุทธรณ์ จะเตือนก่อนครบ 5 วัน)
      completedDate,
      completionReason: reason,
      notes: notes || targetCase.notes,
      isNoAppealConfirmed: isNoAppealConfirmed !== undefined ? isNoAppealConfirmed : targetCase.isNoAppealConfirmed,
      noAppealConfirmedAt: isNoAppealConfirmed ? new Date().toISOString() : targetCase.noAppealConfirmedAt,
      updatedAt: new Date().toISOString(),
    };

    const newCases = cases.map((c) => (c.id === caseId ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore update case error:', e));

    const reasonLabel =
      reason === 'submitted_appellate'
        ? 'เสนออัยการศาลสูงแล้ว'
        : reason === 'appealed'
        ? 'ยื่นอุทธรณ์แล้ว'
        : reason === 'no_appeal'
        ? 'มีคำสั่งไม่อุทธรณ์ / ยุติ'
        : reason === 'finalized'
        ? 'คดีถึงที่สุดแล้ว'
        : reason === 'settled'
        ? 'คู่ความตกลงยอมความกันได้'
        : 'อื่นๆ';

    const rev = recordCaseRevision(
      targetCase,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'status_change',
      `บันทึกเสร็จสิ้นสำนวน: ${reasonLabel}`
    );
    if (rev) {
      setRevisions(getSavedRevisions());
    }
    pushUndoEntry(
      {
        type: 'update_cases',
        label: `เสร็จสิ้นสำนวน ${targetCase.blackCaseNo} (${reasonLabel})`,
        requiredRole: 'complete',
        caseSnapshots: [{ caseId, before: targetCase, after: updatedCase }],
      },
      `บันทึกเสร็จสิ้นสำนวน ${targetCase.blackCaseNo} แล้ว`
    );

    logAction(
      'case_completed',
      'กดเสร็จสิ้นสำนวน',
      `คดีดำ ${targetCase.blackCaseNo}`,
      `บันทึกเสร็จสิ้นสำนวน: ${reasonLabel}${notes ? ` (หมายเหตุ: ${notes})` : ''}`,
      {
        blackCaseNo: targetCase.blackCaseNo,
        redCaseNo: targetCase.redCaseNo,
        court: targetCase.court,
        prosecutorName: targetCase.prosecutorName || targetCase.responsiblePerson,
        reason,
        completionReason: reasonLabel,
        completedDate,
      },
      caseId
    );

    showToast(`สำนวน ${targetCase.blackCaseNo} บันทึกเสร็จสิ้นแล้ว${isNoAppealConfirmed ? ' (ยืนยันไม่อุทธรณ์แล้ว)' : ''}`);

    // Update in Google Sheet if connected
    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && updatedCase.sheetRowIndex) {
      try {
        await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, updatedCase);
      } catch (err) {
        console.error('Failed to update Google Sheet', err);
      }
    }
  };

  // Confirm No Appeal (เฉพาะกรณีเจ้าของสำนวนเป็น อ.กุลชาติ: หยุดการเตือนตอนก่อนครบอุทธรณ์ 5 วัน)
  const handleConfirmNoAppeal = async (caseId: string) => {
    const targetCase = cases.find((c) => c.id === caseId);
    if (!targetCase) return;

    const updatedCase: AppealCase = {
      ...targetCase,
      isNoAppealConfirmed: true,
      noAppealConfirmedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const newCases = cases.map((c) => (c.id === caseId ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore no appeal confirm error:', e));

    const rev = recordCaseRevision(
      targetCase,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'status_change',
      'ยืนยันสำนวนไม่อุทธรณ์'
    );
    if (rev) setRevisions(getSavedRevisions());
    pushUndoEntry(
      {
        type: 'update_cases',
        label: `ยืนยันไม่อุทธรณ์ ${targetCase.blackCaseNo}`,
        requiredRole: 'complete',
        caseSnapshots: [{ caseId, before: targetCase, after: updatedCase }],
      },
      `ยืนยันสำนวน ${targetCase.blackCaseNo} ไม่อุทธรณ์แล้ว`
    );

    logAction(
      'case_completed',
      'ยืนยันไม่อุทธรณ์',
      `คดีดำ ${targetCase.blackCaseNo}`,
      `ยืนยันสำนวนไม่อุทธรณ์แล้ว (หยุดการแจ้งเตือน)`,
      {
        blackCaseNo: targetCase.blackCaseNo,
        prosecutorName: targetCase.prosecutorName || targetCase.responsiblePerson,
        court: targetCase.court,
      },
      caseId
    );

    showToast(`ยืนยันสำนวน ${targetCase.blackCaseNo} ไม่อุทธรณ์แล้ว (หยุดการแจ้งเตือนเรียบร้อย)`);

    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && updatedCase.sheetRowIndex) {
      try {
        await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, updatedCase);
      } catch (err) {
        console.error('Failed to update Google Sheet', err);
      }
    }
  };

  // ยืนยันว่าวันพิพากษาที่ห่างจากวันฟ้องเกิน 5 วันถูกต้องตามจริง (หยุดการแจ้งเตือนตรวจสอบวันพิพากษาสำหรับสำนวนนี้)
  const handleConfirmJudgmentDateGap = async (caseId: string) => {
    const targetCase = cases.find((c) => c.id === caseId);
    if (!targetCase) return;

    const updatedCase: AppealCase = {
      ...targetCase,
      judgmentDateGapConfirmed: true,
      judgmentDateGapConfirmedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const newCases = cases.map((c) => (c.id === caseId ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore judgment gap confirm error:', e));

    const rev = recordCaseRevision(
      targetCase,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'status_change',
      'ยืนยันวันพิพากษาถูกต้อง'
    );
    if (rev) setRevisions(getSavedRevisions());

    pushUndoEntry(
      {
        type: 'update_cases',
        label: `ยืนยันวันพิพากษาถูกต้อง ${targetCase.blackCaseNo}`,
        requiredRole: 'complete',
        caseSnapshots: [{ caseId, before: targetCase, after: updatedCase }],
      },
      `ยืนยันวันพิพากษาของคดีดำ ${targetCase.blackCaseNo} ถูกต้องแล้ว`
    );

    showToast(`ยืนยันวันพิพากษาคดีดำ ${targetCase.blackCaseNo} ถูกต้องแล้ว (หยุดเตือนสำหรับสำนวนนี้)`);
  };

  // หยุดแจ้งเตือนแยกฟ้องสำหรับสำนวนที่ศาลไม่ได้สั่งแยกฟ้อง
  const handleDismissSeveredAlert = async (caseId: string) => {
    const targetCase = cases.find((c) => c.id === caseId);
    if (!targetCase) return;

    const updatedCase: AppealCase = {
      ...targetCase,
      severedAlertDismissed: true,
      severedAlertDismissedAt: new Date().toISOString(),
      severedAlertDismissedReason: 'ตรวจสอบเบื้องต้นแล้ว: ศาลไม่ได้สั่งแยกฟ้อง',
      updatedAt: new Date().toISOString(),
    };

    const newCases = cases.map((c) => (c.id === caseId ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore dismiss severed alert error:', e));

    const rev = recordCaseRevision(
      targetCase,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'status_change',
      'ตรวจสอบเบื้องต้นแล้ว: ศาลไม่ได้สั่งแยกฟ้อง (หยุดเตือน)'
    );
    if (rev) setRevisions(getSavedRevisions());

    pushUndoEntry(
      {
        type: 'update_cases',
        label: `หยุดเตือนแยกฟ้อง ${targetCase.blackCaseNo} (ศาลไม่ได้สั่งแยกฟ้อง)`,
        requiredRole: 'complete',
        caseSnapshots: [{ caseId, before: targetCase, after: updatedCase }],
      },
      `ตรวจสอบเบื้องต้นแล้ว: คดีดำ ${targetCase.blackCaseNo} ศาลไม่ได้สั่งแยกฟ้อง (หยุดเตือน)`
    );

    logAction(
      'case_updated',
      'ตรวจสอบเบื้องต้น: ศาลไม่ได้สั่งแยกฟ้อง',
      `คดีดำ ${targetCase.blackCaseNo}`,
      'ตรวจสอบแล้วพบว่าศาลไม่ได้สั่งแยกฟ้อง จึงหยุดการแจ้งเตือนเบื้องต้น',
      {
        blackCaseNo: targetCase.blackCaseNo,
        reason: 'ตรวจสอบเบื้องต้นแล้ว: ศาลไม่ได้สั่งแยกฟ้อง',
      },
      caseId
    );

    showToast(`ตรวจสอบเบื้องต้นแล้ว: คดีดำ ${targetCase.blackCaseNo} ศาลไม่ได้สั่งแยกฟ้อง (หยุดเตือน)`);
  };

  // ยืนยันจากคำเตือนเบื้องต้นในหมายเหตุว่า "ศาลสั่งแยกฟ้อง" -> เปิดเตือนแยกฟ้อง 7 วัน และคุมอุทธรณ์สำนวนแรก
  const handleConfirmCourtOrderedSplit = async (caseItem: AppealCase) => {
    if (!canEdit && !canComplete) {
      showToast('คุณไม่มีสิทธิ์ยืนยันคำสั่งแยกฟ้อง');
      return;
    }
    const targetCase = cases.find((c) => c.id === caseItem.id);
    if (!targetCase) return;

    const daysLimit = targetCase.severedFilingDaysLimit || 7;
    const orderDate =
      targetCase.severedFilingOrderDate ||
      targetCase.judgmentDate ||
      targetCase.filingDate ||
      getTodayString();
    const deadlineDate =
      targetCase.severedFilingDeadline ||
      calculateSeveredDeadline(orderDate, daysLimit).deadlineDate;

    const updatedCase: AppealCase = {
      ...targetCase,
      hasMultipleDefendants: true,
      hasPartialDenial: true,
      hasPendingSeveredFiling: true,
      severedFilingDaysLimit: daysLimit,
      severedFilingOrderDate: orderDate,
      severedFilingDeadline: deadlineDate,
      severedAlertDismissed: false,
      severedAlertDismissedAt: undefined,
      severedAlertDismissedReason: undefined,
      isCompleted: targetCase.isCompleted,
      updatedAt: new Date().toISOString(),
    };

    const newCases = cases.map((c) => (c.id === targetCase.id ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) =>
      console.warn('Firestore confirm court ordered split error:', e)
    );

    const rev = recordCaseRevision(
      targetCase,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'status_change',
      `ยืนยันศาลสั่งแยกฟ้อง (เปิดเตือน ${daysLimit} วัน และคุมอุทธรณ์สำนวนแรก)`
    );
    if (rev) setRevisions(getSavedRevisions());

    pushUndoEntry(
      {
        type: 'update_cases',
        label: `ยืนยันศาลสั่งแยกฟ้อง ${targetCase.blackCaseNo}`,
        requiredRole: 'complete',
        caseSnapshots: [{ caseId: targetCase.id, before: targetCase, after: updatedCase }],
      },
      `ยืนยันศาลสั่งแยกฟ้องคดีดำ ${targetCase.blackCaseNo} แล้ว`
    );

    logAction(
      'case_updated',
      'ยืนยันศาลสั่งแยกฟ้อง',
      `คดีดำ ${targetCase.blackCaseNo}`,
      `ยืนยันจากหมายเหตุว่าศาลสั่งแยกฟ้อง (เปิดเตือนภายใน ${daysLimit} วัน ครบ ${deadlineDate} พร้อมคุมอุทธรณ์สำนวนแรก)`,
      {
        blackCaseNo: targetCase.blackCaseNo,
        severedFilingDeadline: deadlineDate,
      },
      targetCase.id
    );

    showToast(
      `ยืนยันศาลสั่งแยกฟ้องคดีดำ ${targetCase.blackCaseNo} — เปิดเตือน ${daysLimit} วัน และคุมอุทธรณ์สำนวนแรกแล้ว (เมื่อฟ้องสำนวนแยกฟ้องให้เลือกเพิ่มสำนวนฟ้องประจำวัน)`
    );
  };

  // บันทึกสถานะ "แยกฟ้องจำเลยที่ปฏิเสธเสร็จสิ้นแล้ว" โดยแยกขาดจาก "สำนวนแรกเสร็จสิ้น (isCompleted)" เด็ดขาด
  const handleMarkSeveredCompleted = async (caseItem: AppealCase, newBlackNo?: string) => {
    if (!canEdit && !canComplete) {
      showToast('คุณไม่มีสิทธิ์บันทึกสถานะแยกฟ้อง');
      return;
    }
    const targetCase = cases.find((c) => c.id === caseItem.id);
    if (!targetCase) return;

    const cleanNewBlackNo = newBlackNo?.trim() || targetCase.severedNewBlackCaseNo;
    const completedSplitDate = targetCase.severedFilingCompletedDate || getTodayString();
    const updatedCase: AppealCase = {
      ...targetCase,
      hasPartialDenial: true,
      hasPendingSeveredFiling: true,
      isSeveredFilingCompleted: true,
      severedFilingCompletedDate: completedSplitDate,
      severedNewBlackCaseNo: cleanNewBlackNo || undefined,
      // สำคัญ: คงสถานะ isCompleted ของสำนวนแรกไว้ตามเดิม ห้ามปิดการคุมอุทธรณ์ของสำนวนแรก
      isCompleted: targetCase.isCompleted,
      completedDate: targetCase.completedDate,
      completionReason: targetCase.completionReason,
      updatedAt: new Date().toISOString(),
    };

    const newCases = cases.map((c) => (c.id === targetCase.id ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore mark severed completed error:', e));

    const rev = recordCaseRevision(
      targetCase,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'status_change',
      `บันทึกแยกฟ้องเสร็จแล้ว${cleanNewBlackNo ? ` (ดำใหม่ ${cleanNewBlackNo})` : ''} — สำนวนแรกยังคุมอุทธรณ์แยกต่างหาก`
    );
    if (rev) setRevisions(getSavedRevisions());

    pushUndoEntry(
      {
        type: 'update_cases',
        label: `บันทึกแยกฟ้องเสร็จ ${targetCase.blackCaseNo}`,
        requiredRole: 'complete',
        caseSnapshots: [{ caseId: targetCase.id, before: targetCase, after: updatedCase }],
      },
      `บันทึกแยกฟ้องคดีดำ ${targetCase.blackCaseNo} เสร็จสิ้นแล้ว`
    );

    logAction(
      'severed_filing_completed',
      'แยกฟ้องจำเลยที่ปฏิเสธเสร็จสิ้น',
      `คดีดำ ${targetCase.blackCaseNo}`,
      `บันทึกยื่นแยกฟ้องเสร็จแล้ว${cleanNewBlackNo ? ` (สำนวนแยกฟ้องใหม่: ${cleanNewBlackNo})` : ''} — คงสถานะคุมอุทธรณ์ของสำนวนแรกแยกไว้ตามเดิม`,
      {
        blackCaseNo: targetCase.blackCaseNo,
        severedNewBlackCaseNo: cleanNewBlackNo,
        firstCaseCompleted: Boolean(targetCase.isCompleted),
      },
      targetCase.id
    );

    showToast(
      targetCase.isCompleted
        ? `บันทึก "แยกฟ้องเสร็จแล้ว" คดีดำ ${targetCase.blackCaseNo} เรียบร้อย`
        : `บันทึก "แยกฟ้องเสร็จแล้ว" คดีดำ ${targetCase.blackCaseNo} — สำนวนแรกยังคงคุมอุทธรณ์อยู่ตามปกติ`
    );
  };

  // เปิดฟอร์มสร้าง "สำนวนแยกฟ้องใหม่" ที่เชื่อมโยงกับสำนวนแรก
  const handleCreateSeveredCase = (parentCase: AppealCase) => {
    if (!canEdit) {
      showToast('เฉพาะแอดมินหรือผู้ร่วมแก้ไขเท่านั้นที่สามารถสร้างสำนวนแยกฟ้องใหม่ได้');
      return;
    }
    const prefill = createSeveredCasePrefill(parentCase);
    const todayStr = getTodayString();
    setAddCaseInitialFilingDate(todayStr);
    setAddCaseInitialPrefill({
      ...prefill,
      filingDate: todayStr,
    });
    setIsAddCaseOpen(true);
  };

  // Reopen Case if marked complete by mistake
  const handleReopenCase = async (caseId: string) => {
    const targetCase = cases.find((c) => c.id === caseId);
    if (!targetCase) return;

    const updatedCase: AppealCase = {
      ...targetCase,
      isCompleted: false, // กลับมาแจ้งเตือนใหม่
      completedDate: undefined,
      completionReason: undefined,
      updatedAt: new Date().toISOString(),
    };

    const newCases = cases.map((c) => (c.id === caseId ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore reopen error:', e));

    const rev = recordCaseRevision(
      targetCase,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'status_change',
      'ยกเลิกเสร็จสิ้น (เปิดสำนวนใหม่)'
    );
    if (rev) setRevisions(getSavedRevisions());
    pushUndoEntry(
      {
        type: 'update_cases',
        label: `ยกเลิกเสร็จสิ้น ${targetCase.blackCaseNo}`,
        requiredRole: 'complete',
        caseSnapshots: [{ caseId, before: targetCase, after: updatedCase }],
      },
      `เปิดสำนวน ${targetCase.blackCaseNo} ใหม่แล้ว`
    );

    logAction(
      'case_completion_undone',
      'ยกเลิกเสร็จสิ้นสำนวน',
      `คดีดำ ${targetCase.blackCaseNo}`,
      `เปิดสำนวนใหม่และเริ่มการติดตามแจ้งเตือนอีกครั้ง`,
      {
        blackCaseNo: targetCase.blackCaseNo,
        redCaseNo: targetCase.redCaseNo,
        court: targetCase.court,
      },
      caseId
    );

    showToast(`เปิดสำนวน ${targetCase.blackCaseNo} ใหม่ (เริ่มการติดตามและแจ้งเตือนอีกครั้ง)`);

    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && updatedCase.sheetRowIndex) {
      try {
        await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, updatedCase);
      } catch (err) {
        console.error('Failed to update sheet', err);
      }
    }
  };

  // ปรับปุ่มเวรชี้: แค่กดแล้วขึ้นว่าเสนอเวรชี้ทันที โดยไม่ต้องเข้าไปกรอกข้อมูลอะไร
  // และให้สามารถแก้ไขหรือยกเลิกได้หากกดเสนอเวรชี้ไปแล้ว
  const handleToggleSubmitToDuty = async (caseItem: AppealCase) => {
    if (!canEdit) {
      showToast('เฉพาะแอดมินหรือผู้ร่วมแก้ไขเท่านั้นที่สามารถเสนอเวรชี้ได้');
      return;
    }

    if (!caseItem.isSubmittedToDuty) {
      // 1. ยังไม่เสนอเวรชี้: แค่กดแล้วบันทึกสถานะเสนอเวรชี้ทันที ไม่ต้องกรอกอะไร
      const submissionDate = getTodayString();
      const dutyOfficer = caseItem.prosecutorName || todayDutyOfficer || '';

      const updatedCase: AppealCase = {
        ...caseItem,
        isSubmittedToDuty: true,
        submittedToDutyDate: submissionDate,
        submittedToDutyOfficer: dutyOfficer,
        updatedAt: new Date().toISOString(),
      };

      const newCases = cases.map((c) => (c.id === caseItem.id ? updatedCase : c));
      setCases(newCases);
      saveCases(newCases);
      saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore submit to duty error:', e));

      const rev = recordCaseRevision(
        caseItem,
        updatedCase,
        {
          name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
          role: userRole,
          email: user?.email || undefined,
        },
        'status_change',
        `เสนอเวรชี้ (${dutyOfficer || 'เวรชี้'})`
      );
      if (rev) setRevisions(getSavedRevisions());
      pushUndoEntry(
        {
          type: 'update_cases',
          label: `เสนอเวรชี้ ${caseItem.blackCaseNo}`,
          requiredRole: 'edit',
          caseSnapshots: [{ caseId: caseItem.id, before: caseItem, after: updatedCase }],
        },
        `สำนวน ${caseItem.blackCaseNo} เสนอเวรชี้แล้ว`
      );

      logAction(
        'duty_submitted',
        'เสนอเวรชี้',
        `คดีดำ ${caseItem.blackCaseNo}`,
        `เสนอสำนวนให้อัยการเวรชี้ (${dutyOfficer || 'เวรชี้'})`,
        {
          blackCaseNo: caseItem.blackCaseNo,
          dutyOfficer,
        },
        caseItem.id
      );

      showToast(`สำนวน ${caseItem.blackCaseNo} เสนอเวรชี้แล้ว เรียบร้อย`);

      const currentToken = token || (await getAccessToken());
      if (sheetConfig && currentToken && updatedCase.sheetRowIndex) {
        try {
          await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, updatedCase);
        } catch (err) {
          console.error('Failed to update Google Sheet', err);
        }
      }
    } else {
      // 2. หากเสนอเวรชี้ไปแล้ว: ให้เปิดหน้าต่างแก้ไขข้อมูลเวรชี้ หรือกดยกเลิกสถานะได้
      setSelectedCaseForSubmitDuty(caseItem);
    }
  };

  // เสนอเวรชี้ (หากกดแล้วยังคงคุมระยะเวลาอุทธรณ์อยู่จนกว่าจะกดเสร็จสิ้น)
  const handleConfirmSubmitToDuty = async (
    caseId: string,
    dutyOfficer: string,
    submissionDate: string,
    notes?: string
  ) => {
    const targetCase = cases.find((c) => c.id === caseId);
    if (!targetCase) return;

    const updatedCase: AppealCase = {
      ...targetCase,
      isSubmittedToDuty: true,
      submittedToDutyDate: submissionDate,
      submittedToDutyOfficer: dutyOfficer,
      submittedToDutyNotes: notes !== undefined ? notes : targetCase.submittedToDutyNotes,
      updatedAt: new Date().toISOString(),
      // ข้อกำหนดสำคัญ: ยังคงคุมระยะเวลาอุทธรณ์อยู่จนกว่าจะกดเสร็จสิ้น (isCompleted ยังคงเป็นค่าเดิม)
    };

    const newCases = cases.map((c) => (c.id === caseId ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore submit to duty error:', e));

    const rev = recordCaseRevision(
      targetCase,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'status_change',
      `เสนอเวรชี้ (${dutyOfficer})`
    );
    if (rev) setRevisions(getSavedRevisions());
    pushUndoEntry(
      {
        type: 'update_cases',
        label: `เสนอเวรชี้ ${targetCase.blackCaseNo} (${dutyOfficer})`,
        requiredRole: 'edit',
        caseSnapshots: [{ caseId, before: targetCase, after: updatedCase }],
      },
      `สำนวน ${targetCase.blackCaseNo} เสนอเวรชี้ (${dutyOfficer}) แล้ว`
    );

    logAction(
      'duty_submitted',
      'เสนอเวรชี้',
      `คดีดำ ${targetCase.blackCaseNo}`,
      `เสนอสำนวนให้อัยการเวรชี้ (${dutyOfficer}) วันที่ ${formatThaiDate(submissionDate)}${notes ? ` (หมายเหตุ: ${notes})` : ''}`,
      {
        blackCaseNo: targetCase.blackCaseNo,
        dutyOfficer,
        submissionDate,
        notes,
      },
      caseId
    );

    showToast(`สำนวน ${targetCase.blackCaseNo} เสนอเวรชี้ (${dutyOfficer}) แล้ว (ยังคงคุมระยะเวลาอุทธรณ์ตามปกติ)`);

    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && updatedCase.sheetRowIndex) {
      try {
        await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, updatedCase);
      } catch (err) {
        console.error('Failed to update Google Sheet', err);
      }
    }
  };

  // ยกเลิกสถานะเสนอเวรชี้
  const handleCancelSubmitToDuty = async (caseId: string) => {
    const targetCase = cases.find((c) => c.id === caseId);
    if (!targetCase) return;

    const updatedCase: AppealCase = {
      ...targetCase,
      isSubmittedToDuty: false,
      submittedToDutyDate: undefined,
      submittedToDutyOfficer: undefined,
      submittedToDutyNotes: undefined,
      updatedAt: new Date().toISOString(),
    };

    const newCases = cases.map((c) => (c.id === caseId ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore cancel submit to duty error:', e));

    const rev = recordCaseRevision(
      targetCase,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'status_change',
      'ยกเลิกสถานะเสนอเวรชี้'
    );
    if (rev) setRevisions(getSavedRevisions());
    pushUndoEntry(
      {
        type: 'update_cases',
        label: `ยกเลิกเสนอเวรชี้ ${targetCase.blackCaseNo}`,
        requiredRole: 'edit',
        caseSnapshots: [{ caseId, before: targetCase, after: updatedCase }],
      },
      `ยกเลิกสถานะเสนอเวรชี้ ${targetCase.blackCaseNo} แล้ว`
    );

    logAction(
      'duty_cancelled',
      'ยกเลิกเสนอเวรชี้',
      `คดีดำ ${targetCase.blackCaseNo}`,
      `ยกเลิกสถานะเสนอเวรชี้สำหรับสำนวน ${targetCase.blackCaseNo}`,
      {
        blackCaseNo: targetCase.blackCaseNo,
      },
      caseId
    );

    showToast(`ยกเลิกสถานะเสนอเวรชี้สำหรับสำนวน ${targetCase.blackCaseNo} เรียบร้อยแล้ว`);

    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && updatedCase.sheetRowIndex) {
      try {
        await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, updatedCase);
      } catch (err) {
        console.error('Failed to update Google Sheet', err);
      }
    }
  };

  // Extend / Edit / Revert Appeal Deadline
  const handleConfirmExtend = async (
    caseId: string,
    newDeadline: string | null,
    extensionCount: number,
    notes?: string
  ) => {
    const targetCase = cases.find((c) => c.id === caseId);
    if (!targetCase) return;

    let updatedCase: AppealCase;
    if (!newDeadline) {
      const { extendedDeadline: _ed, extensionCount: _ec, ...rest } = targetCase;
      updatedCase = {
        ...rest,
        notes: notes ? `${targetCase.notes || ''} | ${notes}` : targetCase.notes,
        updatedAt: new Date().toISOString(),
      };
      delete updatedCase.extendedDeadline;
      delete updatedCase.extensionCount;

      logAction(
        'deadline_reverted',
        'ยกเลิกการขยายเวลา',
        `คดีดำ ${targetCase.blackCaseNo}`,
        `ยกเลิกการขยายเวลาอุทธรณ์ คืนค่าวันครบกำหนดเดิม (${formatThaiDate(targetCase.appealDeadline || '')})`,
        {
          blackCaseNo: targetCase.blackCaseNo,
          court: targetCase.court,
          previousValue: targetCase.extendedDeadline,
        },
        caseId
      );

      showToast(`ยกเลิกการขยายเวลาสำนวน ${targetCase.blackCaseNo} คืนค่าวันครบกำหนดเดิมเรียบร้อยแล้ว`);
    } else {
      updatedCase = {
        ...targetCase,
        extendedDeadline: newDeadline,
        extensionCount,
        notes: notes ? `${targetCase.notes || ''} | ${notes}` : targetCase.notes,
        updatedAt: new Date().toISOString(),
      };

      logAction(
        'deadline_extended',
        'ขยายระยะเวลาอุทธรณ์',
        `คดีดำ ${targetCase.blackCaseNo}`,
        `ขยายระยะเวลาอุทธรณ์ครั้งที่ ${extensionCount} เป็น ${formatThaiDate(newDeadline)}${notes ? ` (เหตุผล: ${notes})` : ''}`,
        {
          blackCaseNo: targetCase.blackCaseNo,
          court: targetCase.court,
          previousValue: targetCase.extendedDeadline || targetCase.appealDeadline,
          newValue: newDeadline,
          extensionCount,
          reason: notes,
        },
        caseId
      );

      showToast(`บันทึกวันขยายเวลาอุทธรณ์สำนวน ${targetCase.blackCaseNo} เป็น ${formatThaiDate(newDeadline)} (ครั้งที่ ${extensionCount}) เรียบร้อยแล้ว`);
    }

    const rev = recordCaseRevision(
      targetCase,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'extension',
      `ขยายระยะเวลาอุทธรณ์ครั้งที่ ${extensionCount} เป็น ${newDeadline ? formatThaiDate(newDeadline) : '-'}`
    );
    if (rev) {
      setRevisions(getSavedRevisions());
    }
    pushUndoEntry(
      {
        type: 'update_cases',
        label: `${newDeadline ? 'ขยายเวลาอุทธรณ์' : 'ยกเลิกขยายเวลา'} ${targetCase.blackCaseNo}`,
        requiredRole: 'edit',
        caseSnapshots: [{ caseId, before: targetCase, after: updatedCase }],
      },
      newDeadline ? `ขยายเวลาอุทธรณ์ ${targetCase.blackCaseNo} แล้ว` : `ยกเลิกขยายเวลา ${targetCase.blackCaseNo} แล้ว`
    );

    const newCases = cases.map((c) => (c.id === caseId ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore extend error:', e));

    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && updatedCase.sheetRowIndex) {
      try {
        await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, updatedCase);
      } catch (err) {
        console.error('Failed to update sheet', err);
      }
    }
  };

  // Delete Case with confirmation modal (MANDATORY per Workspace skill destructive operation rule)
  const handleDeleteCase = (caseId: string) => {
    if (!canEdit) {
      showToast('เฉพาะแอดมินหรือผู้ร่วมแก้ไขเท่านั้นที่สามารถลบสำนวนได้ (เจ้าหน้าที่คุมอุทธรณ์ไม่มีสิทธิ์ลบสำนวน)');
      return;
    }
    const targetCase = cases.find((c) => c.id === caseId);
    if (!targetCase) return;

    setConfirmDialog({
      isOpen: true,
      title: 'ยืนยันการลบสำนวนคุมอุทธรณ์',
      message: `คุณแน่ใจหรือไม่ว่าต้องการลบสำนวนคดีดำ ${targetCase.blackCaseNo} (แดง ${targetCase.redCaseNo}) ออกจากระบบ? (ระบบจะเก็บสำรองไว้ในถังขยะและสามารถกู้คืนกลับมาได้)`,
      confirmText: 'ลบสำนวน',
      isDestructive: true,
      onConfirm: () => {
        const remaining = cases.filter((c) => c.id !== caseId);
        setCases(remaining);
        saveCases(remaining);
        deleteCaseFromFirestore(caseId).catch((e) => console.warn('Firestore delete error:', e));

        const backup = recordDeletedCase(
          targetCase,
          {
            name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
            role: userRole,
          }
        );
        setDeletedCases(getDeletedCases());
        pushUndoEntry(
          {
            type: 'delete_case',
            label: `ลบสำนวน ${targetCase.blackCaseNo}`,
            requiredRole: 'edit',
            deletedCase: targetCase,
            backupId: backup.id,
          },
          `ลบสำนวน ${targetCase.blackCaseNo} แล้ว (กู้คืนได้)`
        );

        logAction(
          'case_deleted',
          'ลบสำนวนคดี',
          `คดีดำ ${targetCase.blackCaseNo}`,
          `ลบสำนวนคดีดำ ${targetCase.blackCaseNo} ออกจากระบบ (สำรองไว้ในระบบกู้คืน)`,
          {
            blackCaseNo: targetCase.blackCaseNo,
            redCaseNo: targetCase.redCaseNo,
            court: targetCase.court,
          },
          caseId
        );

        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        showToast(`ลบสำนวน ${targetCase.blackCaseNo} เรียบร้อยแล้ว (สามารถกู้คืนได้จากเมนูย้อนหลังข้อมูล)`);
      },
    });
  };

  // Calendar quick sync
  const handleSyncCalendarSingle = async (caseItem: AppealCase) => {
    const currentToken = token || (await getAccessToken());
    if (!currentToken) {
      showToast('โปรดเข้าสู่ระบบ Google เพื่อเพิ่มลง Google Calendar');
      handleLogin();
      return;
    }

    try {
      const eventId = await createAppealCalendarEvent(currentToken, caseItem);
      const newCases = cases.map((c) => (c.id === caseItem.id ? { ...c, googleCalendarEventId: eventId } : c));
      setCases(newCases);
      saveCases(newCases);
      showToast(`เพิ่มการแจ้งเตือนสำนวน ${caseItem.blackCaseNo} ลงใน Google Calendar เรียบร้อยแล้ว`);
    } catch (err: any) {
      showToast(`ไม่สามารถเพิ่มปฏิทินได้: ${err.message || 'เกิดข้อผิดพลาด'}`);
    }
  };

  // Google Docs Handlers for Daily Cases & Judgments
  const handleSaveJudgment = (caseId: string, judgmentText: string, docUrl?: string, docId?: string) => {
    const prevCase = cases.find((c) => c.id === caseId);
    const updated = cases.map((c) =>
      c.id === caseId
        ? {
            ...c,
            fullJudgmentText: judgmentText,
            googleDocUrl: docUrl || c.googleDocUrl,
            googleDocId: docId || c.googleDocId,
            updatedAt: new Date().toISOString(),
          }
        : c
    );
    setCases(updated);
    saveCases(updated);
    const targetCase = updated.find((c) => c.id === caseId);
    if (targetCase) {
      saveCaseToFirestore(targetCase).catch((e) => console.warn('Firestore judgment save error:', e));
      if (prevCase) {
        const rev = recordCaseRevision(
          prevCase,
          targetCase,
          {
            name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
            role: userRole,
            email: user?.email || undefined,
          },
          'judgment',
          'บันทึกคำพิพากษา / เชื่อม Google Docs'
        );
        if (rev) setRevisions(getSavedRevisions());
        pushUndoEntry(
          {
            type: 'update_cases',
            label: `บันทึกคำพิพากษา ${targetCase.blackCaseNo}`,
            requiredRole: 'edit',
            caseSnapshots: [{ caseId, before: prevCase, after: targetCase }],
          },
          `บันทึกคำพิพากษา ${targetCase.blackCaseNo} แล้ว`
        );
      }
      logAction(
        'judgment_recorded',
        'บันทึกคำพิพากษา',
        `คดีดำ ${targetCase.blackCaseNo}`,
        `บันทึกคำพิพากษาฉบับเต็มของสำนวนคดีดำ ${targetCase.blackCaseNo}`,
        {
          blackCaseNo: targetCase.blackCaseNo,
          court: targetCase.court,
          prosecutorName: targetCase.prosecutorName || targetCase.responsiblePerson,
        },
        caseId
      );
    }
    showToast('บันทึกคำพิพากษาและเชื่อมโยง Google Docs เรียบร้อยแล้ว');
  };

  const handleExportDailyDoc = async (filingDate: string, casesInGroup: AppealCase[]) => {
    const currentToken = token || (await getAccessToken());
    if (!currentToken) {
      showToast('โปรดเข้าสู่ระบบ Google เพื่อสร้าง Google Docs');
      handleLogin();
      return;
    }

    try {
      showToast('กำลังสร้างเอกสาร Google Docs สำหรับคดีที่ฟ้องในวันนี้...');
      const result = await createDailyFilingDoc(currentToken, filingDate, casesInGroup);
      showToast(`สร้างเอกสาร Google Docs สำเร็จ: "${result.docTitle}"`);
      // Update googleDocUrl for these cases
      const updated = cases.map((c) =>
        c.filingDate === filingDate
          ? {
              ...c,
              googleDocUrl: c.googleDocUrl || result.docUrl,
              googleDocId: c.googleDocId || result.docId,
            }
          : c
      );
      setCases(updated);
      saveCases(updated);
      window.open(result.docUrl, '_blank');
    } catch (err: any) {
      console.error('Failed to create daily filing doc', err);
      showToast(`เกิดข้อผิดพลาดในการสร้าง Google Doc: ${err.message}`);
    }
  };

  // Email Alert Handlers (3 days & 1 day in advance)
  const handleSendAllUrgentEmails = async () => {
    const currentToken = token || (await getAccessToken());
    if (!currentToken) {
      showToast('โปรดเข้าสู่ระบบ Google เพื่อส่งอีเมลแจ้งเตือนผ่าน Gmail');
      handleLogin();
      return;
    }

    const emailToSend = user?.email || 'naratipsrearj@gmail.com';
    showToast('กำลังตรวจสอบและส่งอีเมลแจ้งเตือนคดีใกล้ครบกำหนด (3 วัน / 1 วัน)...');

    try {
      const result = await checkAndSendAutomaticEmailAlerts(
        currentToken,
        emailToSend,
        cases,
        sentAlertHistory
      );

      setSentAlertHistory(result.updatedHistory);
      localStorage.setItem('sent_email_alert_history', JSON.stringify(result.updatedHistory));

      if (result.sentCount > 0) {
        showToast(`ส่งอีเมลแจ้งเตือนสำเร็จ ${result.sentCount} คดี ไปยัง ${emailToSend}`);
      } else {
        showToast('ไม่มีคดีใหม่ที่ตรงเงื่อนไขเตือน 3 วัน / 1 วันในวันนี้ หรือได้ส่งไปแล้ว');
      }
    } catch (err: any) {
      console.error('Failed to send email alerts', err);
      showToast(`การส่งอีเมลขัดข้อง: ${err.message || 'โปรดลองใหม่อีกครั้ง'}`);
    }
  };

  // Court Appointment Handlers (นัดคุ้มครองสิทธิ, สืบเสาะ หรืออื่นๆ)
  const handleSaveAppointment = async (
    caseId: string,
    appointmentData: {
      appointmentType: CourtAppointmentType;
      appointmentTypeName?: string;
      appointmentDate?: string;
      appointmentTime?: string;
      appointmentCourtRoom?: string;
      appointmentNotes?: string;
      subsequentAppointments?: CaseAppointment[];
      isRequisitionCase?: boolean;
      requisitionDate?: string;
    },
    syncToCalendar?: boolean
  ) => {
    const prevCase = cases.find((c) => c.id === caseId);
    const updated = cases.map((c) => {
      if (c.id !== caseId) return c;
      const isConfessed = isCaseConfessed(c);
      const safeType = isConfessed && appointmentData.appointmentType === 'rights_protection'
        ? 'none'
        : appointmentData.appointmentType;
      const safeDate = isConfessed && appointmentData.appointmentType === 'rights_protection'
        ? undefined
        : appointmentData.appointmentDate;
      const safeSubsequent = isConfessed
        ? (appointmentData.subsequentAppointments || []).filter((a) => a.type !== 'rights_protection')
        : appointmentData.subsequentAppointments;

      return {
        ...c,
        ...appointmentData,
        appointmentType: safeType,
        appointmentDate: safeDate,
        subsequentAppointments: safeSubsequent,
        updatedAt: new Date().toISOString(),
      };
    });
    setCases(updated);
    saveCases(updated);

    const targetCase = updated.find((c) => c.id === caseId);
    if (targetCase) {
      saveCaseToFirestore(targetCase).catch((e) => console.warn('Firestore appointment error:', e));
      if (prevCase) {
        const rev = recordCaseRevision(
          prevCase,
          targetCase,
          {
            name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
            role: userRole,
            email: user?.email || undefined,
          },
          'status_change',
          'บันทึกขั้นตอนวันนัดของศาล'
        );
        if (rev) setRevisions(getSavedRevisions());
        pushUndoEntry(
          {
            type: 'update_cases',
            label: `บันทึกวันนัด ${targetCase.blackCaseNo}`,
            requiredRole: 'edit',
            caseSnapshots: [{ caseId, before: prevCase, after: targetCase }],
          },
          `บันทึกวันนัดของศาล ${targetCase.blackCaseNo} แล้ว`
        );
      }
    }
    showToast(`บันทึกขั้นตอนนัดของศาลสำหรับสำนวน ${targetCase?.blackCaseNo || ''} เรียบร้อยแล้ว`);

    // Update in Google Sheet if connected
    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && targetCase && targetCase.sheetRowIndex) {
      try {
        await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, targetCase);
      } catch (err) {
        console.error('Failed to update Google Sheet', err);
      }
    }

    if (syncToCalendar && appointmentData.appointmentDate && targetCase) {
      if (currentToken) {
        try {
          const apptLabel = getAppointmentLabel(appointmentData.appointmentType, appointmentData.appointmentTypeName);
          await createAppealCalendarEvent(currentToken, {
            ...targetCase,
            appealDeadline: appointmentData.appointmentDate,
            notes: `[นัดศาล: ${apptLabel}] ${appointmentData.appointmentNotes || ''}`,
          });
          showToast(`บันทึกวันนัดลงใน Google Calendar เรียบร้อยแล้ว`);
        } catch (err: any) {
          console.error('Failed to sync appointment to calendar', err);
        }
      }
    }
  };

  // Edit / Update Case Handlers (สำหรับเพิ่มเติมหรือแก้ไขข้อมูลสำนวนคดีที่ฟ้องในแต่ละวัน)
  const handleSaveEditedCase = async (updatedCase: AppealCase) => {
    if (!canEdit) {
      showToast('เฉพาะแอดมินหรือผู้ร่วมแก้ไขเท่านั้นที่สามารถแก้ไขข้อมูลคดีได้ (เจ้าหน้าที่คุมอุทธรณ์สามารถกดได้เฉพาะเสร็จสิ้นสำนวน)');
      return;
    }

    const prevCase = cases.find((c) => c.id === updatedCase.id);
    if (prevCase) {
      const rev = recordCaseRevision(
        prevCase,
        updatedCase,
        {
          name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
          role: userRole,
          email: user?.email || undefined,
        },
        'edit',
        'แก้ไขข้อมูลสำนวน'
      );
      if (rev) {
        setRevisions(getSavedRevisions());
      }
      pushUndoEntry(
        {
          type: 'update_cases',
          label: `แก้ไขข้อมูลสำนวน ${updatedCase.blackCaseNo}`,
          requiredRole: 'edit',
          caseSnapshots: [{ caseId: updatedCase.id, before: prevCase, after: updatedCase }],
        },
        `แก้ไขสำนวน ${updatedCase.blackCaseNo} เรียบร้อยแล้ว`
      );
    }

    let newCases = cases.map((c) => (c.id === updatedCase.id ? updatedCase : c));

    // หากมีการเชื่อมโยงเป็นสำนวนแยกฟ้องจากสำนวนเดิม ให้เชื่อมโยงกลับไปยังสำนวนแรกโดยไม่แตะต้องสถานะคุมอุทธรณ์ (isCompleted) ของสำนวนแรก
    if (updatedCase.isSeveredCase && updatedCase.severedFromCaseId) {
      const parentTarget = newCases.find((c) => c.id === updatedCase.severedFromCaseId && c.id !== updatedCase.id);
      if (
        parentTarget &&
        (parentTarget.severedNewCaseId !== updatedCase.id ||
          parentTarget.severedNewBlackCaseNo !== updatedCase.blackCaseNo ||
          !parentTarget.isSeveredFilingCompleted)
      ) {
        const updatedParent: AppealCase = {
          ...parentTarget,
          hasPartialDenial: true,
          hasPendingSeveredFiling: true,
          isSeveredFilingCompleted: true,
          severedFilingCompletedDate:
            parentTarget.severedFilingCompletedDate || updatedCase.filingDate || getTodayString(),
          severedNewBlackCaseNo: updatedCase.blackCaseNo,
          severedNewCaseId: updatedCase.id,
          updatedAt: new Date().toISOString(),
        };
        newCases = newCases.map((c) => (c.id === parentTarget.id ? updatedParent : c));
        saveCaseToFirestore(updatedParent).catch((e) =>
          console.warn('Firestore update parent split link error:', e)
        );
      }
    }

    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore update case error:', e));

    logAction(
      'case_updated',
      'แก้ไขข้อมูลสำนวน',
      `คดีดำ ${updatedCase.blackCaseNo}`,
      `แก้ไขข้อมูลสำนวนคดีดำ ${updatedCase.blackCaseNo} (อัยการ: ${updatedCase.prosecutorName || updatedCase.responsiblePerson || '-'}, ศาล: ${updatedCase.court})`,
      {
        blackCaseNo: updatedCase.blackCaseNo,
        redCaseNo: updatedCase.redCaseNo,
        court: updatedCase.court,
        prosecutorName: updatedCase.prosecutorName || updatedCase.responsiblePerson,
      },
      updatedCase.id
    );

    showToast(`บันทึกการแก้ไขข้อมูลสำนวน ${updatedCase.blackCaseNo} เรียบร้อยแล้ว`);

    // Update in Google Sheet if connected
    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && updatedCase.sheetRowIndex) {
      try {
        await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, updatedCase);
      } catch (err) {
        console.error('Failed to update Google Sheet', err);
      }
    }
  };

  // Quick Assign Duty Officer to Case (กำหนดเวรชี้ให้คดีจากตารางเวรชี้ประจำเดือน)
  const handleQuickAssignOfficer = async (caseId: string, officerName: string) => {
    if (!canEdit) {
      showToast('เฉพาะแอดมินหรือผู้ร่วมแก้ไขเท่านั้นที่สามารถกำหนดเวรชี้ได้');
      return;
    }
    const targetCase = cases.find((c) => c.id === caseId);
    if (!targetCase) return;

    const updatedCase: AppealCase = {
      ...targetCase,
      prosecutorName: officerName,
      // Do not overwrite responsiblePerson (อัยการเจ้าของสำนวน) with duty officer
      responsiblePerson: targetCase.responsiblePerson || '',
      updatedAt: new Date().toISOString(),
    };

    const newCases = cases.map((c) => (c.id === caseId ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore assign officer error:', e));

    const rev = recordCaseRevision(
      targetCase,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'edit',
      `กำหนดเวรชี้ (${officerName})`
    );
    if (rev) setRevisions(getSavedRevisions());
    pushUndoEntry(
      {
        type: 'update_cases',
        label: `กำหนดเวรชี้ ${targetCase.blackCaseNo}`,
        requiredRole: 'edit',
        caseSnapshots: [{ caseId, before: targetCase, after: updatedCase }],
      },
      `กำหนดเวรชี้ "${officerName}" ให้ ${targetCase.blackCaseNo} แล้ว`
    );

    showToast(`กำหนดเวรชี้ "${officerName}" ให้สำนวนคดีดำ ${targetCase.blackCaseNo} เรียบร้อยแล้ว`);

    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && updatedCase.sheetRowIndex) {
      try {
        await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, updatedCase);
      } catch (err) {
        console.error('Failed to update officer in Google Sheet', err);
      }
    }
  };

  // Batch Assign Duty Officer to All Cases filed on Date that lack a prosecutor
  const handleBatchAssignOfficerToDate = async (filingDate: string, officerName: string) => {
    if (!canEdit) {
      showToast('เฉพาะแอดมินหรือผู้ร่วมแก้ไขเท่านั้นที่สามารถกำหนดเวรชี้ได้');
      return;
    }
    const unassignedCases = cases.filter(
      (c) => c.filingDate === filingDate && (!c.prosecutorName || !c.prosecutorName.trim())
    );
    if (unassignedCases.length === 0) {
      showToast('ทุกสำนวนในวันนี้มีชื่ออัยการเวรชี้แล้ว');
      return;
    }

    const changedSnapshots: Array<{ caseId: string; before: AppealCase; after: AppealCase }> = [];
    const updatedCases = cases.map((c) => {
      if (c.filingDate === filingDate && (!c.prosecutorName || !c.prosecutorName.trim())) {
        const after = {
          ...c,
          prosecutorName: officerName,
          // Do not overwrite responsiblePerson (อัยการเจ้าของสำนวน) with duty officer
          responsiblePerson: c.responsiblePerson || '',
          updatedAt: new Date().toISOString(),
        };
        changedSnapshots.push({ caseId: c.id, before: c, after });
        return after;
      }
      return c;
    });

    setCases(updatedCases);
    saveCases(updatedCases);

    const changedCases = changedSnapshots.map((s) => s.after);
    saveCasesBatchToFirestore(changedCases).catch((e: any) =>
      console.warn('Firestore batch assign error:', e)
    );
    if (changedSnapshots.length > 0) {
      pushUndoEntry(
        {
          type: 'update_cases',
          label: `เชื่อมโยงเวรชี้ "${officerName}" (${changedSnapshots.length} สำนวน)`,
          requiredRole: 'edit',
          caseSnapshots: changedSnapshots,
        },
        `เชื่อมโยงเวรชี้ "${officerName}" ให้ ${changedSnapshots.length} สำนวนแล้ว`
      );
    }

    showToast(`เชื่อมโยงอัยการเวรชี้ "${officerName}" ให้ ${unassignedCases.length} สำนวนเรียบร้อยแล้ว`);
  };

  // Quick Change Plea Status (เปลี่ยนสถานะคำให้การจำเลยเป็น รับสารภาพ, ปฏิเสธ, เบิกฟ้อง, หรือรอนัด)
  const handleQuickChangePleaStatus = async (
    caseItem: AppealCase,
    newStatus: 'confessed' | 'denied' | 'pending' | 'requisition' | 'unspecified'
  ) => {
    if (!canEdit) {
      showToast('เฉพาะแอดมินหรือผู้ร่วมแก้ไขเท่านั้นที่สามารถแก้ไขคำให้การได้');
      return;
    }
    let updatedCase: AppealCase;
    if (newStatus === 'confessed') {
      updatedCase = {
        ...caseItem,
        isUnspecifiedStage: false,
        courtStageStatus: 'confessed',
        defendantPlea: 'confessed',
        isRequisitionCase: false,
        appointmentType: (caseItem.appointmentType === 'requisition' || caseItem.appointmentType === 'rights_protection') ? 'none' : caseItem.appointmentType,
        updatedAt: new Date().toISOString(),
      };
      if (updatedCase.subsequentAppointments) {
        updatedCase.subsequentAppointments = updatedCase.subsequentAppointments.filter((a) => a.type !== 'rights_protection');
      }
      showToast(`เลือกสถานะสำนวนคดีดำ ${caseItem.blackCaseNo} เป็น "จำเลยรับสารภาพ" (สีเหลือง) เรียบร้อยแล้ว`);
    } else if (newStatus === 'denied') {
      updatedCase = {
        ...caseItem,
        isUnspecifiedStage: false,
        courtStageStatus: 'rights_protection',
        defendantPlea: 'denied',
        isRequisitionCase: false,
        hasJudgment: false,
        judgmentDate: undefined,
        judgmentOutcome: 'อยู่ระหว่างนัดคุ้มครองสิทธิ (จำเลยให้การปฏิเสธ)',
        appealDeadline: undefined,
        extendedDeadline: undefined,
        extensionCount: undefined,
        appointmentType: (!caseItem.appointmentType || caseItem.appointmentType === 'none' || caseItem.appointmentType === 'requisition') ? 'rights_protection' : caseItem.appointmentType,
        appointmentTypeName: (!caseItem.appointmentType || caseItem.appointmentType === 'none' || caseItem.appointmentType === 'requisition') ? 'นัดคุ้มครองสิทธิ' : caseItem.appointmentTypeName,
        appointmentDate: caseItem.appointmentDate || getTodayString(),
        updatedAt: new Date().toISOString(),
      };
      showToast(`เลือกสถานะสำนวนคดีดำ ${caseItem.blackCaseNo} เป็น "จำเลยให้การปฏิเสธ / คุ้มครองสิทธิ" (สีส้ม) เรียบร้อยแล้ว`);
    } else if (newStatus === 'requisition') {
      updatedCase = {
        ...caseItem,
        isUnspecifiedStage: false,
        courtStageStatus: 'requisition',
        isRequisitionCase: true,
        appointmentType: 'requisition',
        appointmentTypeName: 'สำนวนเบิกฟ้อง',
        appointmentDate: caseItem.appointmentDate || getTodayString(),
        requisitionDate: caseItem.requisitionDate || caseItem.appointmentDate || getTodayString(),
        defendantPlea: 'pending',
        hasJudgment: false,
        judgmentDate: undefined,
        judgmentOutcome: 'สำนวนเบิกฟ้อง (รอเบิกตัวมาฟ้อง / ยังไม่ทราบคำให้การ)',
        appealDeadline: undefined,
        extendedDeadline: undefined,
        extensionCount: undefined,
        updatedAt: new Date().toISOString(),
      };
      showToast(`เลือกสถานะสำนวนคดีดำ ${caseItem.blackCaseNo} เป็น "สำนวนมีเบิกฟ้อง" (สีเขียว) เรียบร้อยแล้ว`);
    } else if (newStatus === 'unspecified') {
      updatedCase = {
        ...caseItem,
        isUnspecifiedStage: true,
        courtStageStatus: 'unspecified',
        defendantPlea: undefined,
        appointmentType: 'none',
        hasJudgment: false,
        judgmentDate: undefined,
        judgmentOutcome: '',
        appealDeadline: undefined,
        extendedDeadline: undefined,
        extensionCount: undefined,
        isRequisitionCase: false,
        updatedAt: new Date().toISOString(),
      };
      showToast(`ปรับสถานะสำนวนคดีดำ ${caseItem.blackCaseNo} เป็น "ยังไม่เลือกสถานะ (คุมสำนวนฟ้องไว้ก่อน)" (สีแดงเตือน) เรียบร้อยแล้ว`);
    } else {
      updatedCase = {
        ...caseItem,
        isUnspecifiedStage: false,
        courtStageStatus: 'other',
        defendantPlea: 'pending',
        isRequisitionCase: false,
        updatedAt: new Date().toISOString(),
      };
      showToast(`เลือกสถานะสำนวนคดีดำ ${caseItem.blackCaseNo} เป็น "มีนัดอื่นๆ / ยังไม่ทราบคำให้การ" (สีฟ้า) เรียบร้อยแล้ว`);
    }

    const newCases = cases.map((c) => (c.id === caseItem.id ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e: any) => console.warn('Firestore update case error:', e));

    const pleaLabelMap: Record<string, string> = {
      confessed: 'จำเลยรับสารภาพ',
      denied: 'จำเลยปฏิเสธ / คุ้มครองสิทธิ',
      requisition: 'สำนวนเบิกฟ้อง',
      unspecified: 'ยังไม่เลือกสถานะ',
      pending: 'มีนัดอื่นๆ / รอนัด',
    };
    const rev = recordCaseRevision(
      caseItem,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'status_change',
      `ปรับสถานะเป็น: ${pleaLabelMap[newStatus] || newStatus}`
    );
    if (rev) setRevisions(getSavedRevisions());
    pushUndoEntry(
      {
        type: 'update_cases',
        label: `เปลี่ยนสถานะ ${caseItem.blackCaseNo} (${pleaLabelMap[newStatus] || newStatus})`,
        requiredRole: 'edit',
        caseSnapshots: [{ caseId: caseItem.id, before: caseItem, after: updatedCase }],
      },
      `เปลี่ยนสถานะ ${caseItem.blackCaseNo} เป็น "${pleaLabelMap[newStatus] || newStatus}" แล้ว`
    );

    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && updatedCase.sheetRowIndex) {
      try {
        await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, updatedCase);
      } catch (err) {
        console.error('Failed to update case status in Google Sheet', err);
      }
    }
  };

  // Quick Change Requisition Case Status (รองรับการเรียกใช้เดิม)
  const handleQuickChangeRequisitionStatus = async (caseItem: AppealCase, newStatus: 'confessed' | 'denied') => {
    return handleQuickChangePleaStatus(caseItem, newStatus);
  };

  // สลับสถานะสำนวนจำหน่ายคดีออกจากสารบบชั่วคราวเนื่องจากจำเลยหลบหนี
  // หากเป็น true -> จำหน่ายคดีชั่วคราว ไม่ต้องคุมอุทธรณ์ระหว่างหลบหนี
  // หากเป็น false -> จับกุมตัวได้แล้ว กลับมาคุมอุทธรณ์ตามเดิมทันที
  const handleToggleTemporaryDischarge = async (
    caseItem: AppealCase,
    isDischarged: boolean,
    recapturedDate?: string
  ) => {
    if (!canEdit) {
      showToast('เฉพาะแอดมินหรือผู้ร่วมแก้ไขเท่านั้นที่สามารถเปลี่ยนสถานะจำหน่ายชั่วคราวได้');
      return;
    }

    const updatedCase: AppealCase = {
      ...caseItem,
      isTemporarilyDischarged: isDischarged,
      temporaryDischargeDate: isDischarged ? (caseItem.temporaryDischargeDate || getTodayString()) : caseItem.temporaryDischargeDate,
      recapturedDate: !isDischarged ? (recapturedDate || getTodayString()) : undefined,
      courtStageStatus: isDischarged ? 'temporarily_discharged' : (caseItem.courtStageStatus === 'temporarily_discharged' ? 'confessed' : caseItem.courtStageStatus),
      updatedAt: new Date().toISOString(),
    };

    const newCases = cases.map((c) => (c.id === caseItem.id ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e: any) => console.warn('Firestore toggle temp discharge error:', e));

    const rev = recordCaseRevision(
      caseItem,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'status_change',
      isDischarged ? 'จำหน่ายคดีชั่วคราว (หลบหนี)' : 'จับกุมตัวแล้ว (กลับมาคุมอุทธรณ์)'
    );
    if (rev) setRevisions(getSavedRevisions());
    pushUndoEntry(
      {
        type: 'update_cases',
        label: `${isDischarged ? 'จำหน่ายชั่วคราว' : 'จับกุมตัว/คุมอุทธรณ์'} ${caseItem.blackCaseNo}`,
        requiredRole: 'edit',
        caseSnapshots: [{ caseId: caseItem.id, before: caseItem, after: updatedCase }],
      },
      `${isDischarged ? 'จำหน่ายชั่วคราว' : 'กลับมาคุมอุทธรณ์'} ${caseItem.blackCaseNo} แล้ว`
    );

    if (isDischarged) {
      showToast(`สำนวนคดีดำ ${caseItem.blackCaseNo} จำหน่ายคดีออกจากสารบบชั่วคราวแล้ว (ไม่ต้องคุมอุทธรณ์)`);
    } else {
      showToast(`🟢 จำเลยสำนวนคดีดำ ${caseItem.blackCaseNo} ถูกจับกุมตัวแล้ว — กลับมาคุมอุทธรณ์ตามเดิมเรียบร้อย`);
    }

    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && updatedCase.sheetRowIndex) {
      try {
        await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, updatedCase);
      } catch (err) {
        console.error('Failed to update Google Sheet', err);
      }
    }
  };

  // Record Judgment for case transitioning from pending hearings to appeal tracking
  const handleSaveJudgmentDate = async (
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
  ) => {
    const target = cases.find((c) => c.id === caseId);
    if (!target) return;

    const judgmentDateChanged = judgmentData.judgmentDate !== target.judgmentDate;
    const resolvedGapConfirmed =
      judgmentData.judgmentDateGapConfirmed !== undefined
        ? judgmentData.judgmentDateGapConfirmed
        : judgmentDateChanged
          ? false
          : target.judgmentDateGapConfirmed;

    const updatedCase: AppealCase = {
      ...target,
      hasJudgment: true,
      judgmentDate: judgmentData.judgmentDate,
      judgmentDateGapConfirmed: resolvedGapConfirmed,
      judgmentDateGapConfirmedAt: resolvedGapConfirmed
        ? target.judgmentDateGapConfirmedAt || new Date().toISOString()
        : undefined,
      redCaseNo: judgmentData.redCaseNo || target.redCaseNo,
      judgmentOutcome: judgmentData.judgmentOutcome || target.judgmentOutcome,
      fullJudgmentText:
        judgmentData.fullJudgmentText !== undefined ? judgmentData.fullJudgmentText : target.fullJudgmentText,
      appealDeadline: judgmentData.appealDeadline,
      judgmentPhotoUrl:
        judgmentData.judgmentPhotoUrl !== undefined ? judgmentData.judgmentPhotoUrl : target.judgmentPhotoUrl,
      judgmentPhotoName:
        judgmentData.judgmentPhotoName !== undefined ? judgmentData.judgmentPhotoName : target.judgmentPhotoName,
      judgmentVerified:
        judgmentData.judgmentVerified !== undefined ? judgmentData.judgmentVerified : target.judgmentVerified,
      judgmentVerifiedBy:
        judgmentData.judgmentVerifiedBy !== undefined ? judgmentData.judgmentVerifiedBy : target.judgmentVerifiedBy,
      judgmentRecheckNotes:
        judgmentData.judgmentRecheckNotes !== undefined ? judgmentData.judgmentRecheckNotes : target.judgmentRecheckNotes,
      updatedAt: new Date().toISOString(),
    };

    const newCases = cases.map((c) => (c.id === caseId ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore record judgment error:', e));

    const rev = recordCaseRevision(
      target,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'judgment',
      'บันทึกคำพิพากษาและคุมอุทธรณ์ 1 เดือน'
    );
    if (rev) setRevisions(getSavedRevisions());
    pushUndoEntry(
      {
        type: 'update_cases',
        label: `บันทึกคำพิพากษา ${target.blackCaseNo}`,
        requiredRole: 'edit',
        caseSnapshots: [{ caseId, before: target, after: updatedCase }],
      },
      `บันทึกคำพิพากษา ${target.blackCaseNo} แล้ว`
    );

    showToast(`บันทึกคำพิพากษาคดีดำ ${target.blackCaseNo} และเริ่มคุมอุทธรณ์ 1 เดือนแล้ว`);

    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && updatedCase.sheetRowIndex) {
      try {
        await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, updatedCase);
      } catch (err) {
        console.error('Failed to update Google Sheet', err);
      }
    }

    if (syncToCalendar && currentToken) {
      try {
        await createAppealCalendarEvent(currentToken, updatedCase);
        showToast('เพิ่มการแจ้งเตือนวันครบอุทธรณ์ 1 เดือนลงใน Google Calendar เรียบร้อยแล้ว');
      } catch (err) {
        console.error('Failed to sync to calendar', err);
      }
    }
  };

  // Recheck handlers: Save verified judgment text & screenshot photo
  const handleSaveCaseRecheck = async (
    caseId: string,
    judgmentText: string,
    photoUrl?: string,
    photoName?: string,
    isVerified?: boolean,
    verifiedBy?: string,
    notes?: string
  ) => {
    const target = cases.find((c) => c.id === caseId);
    if (!target) return;

    const updatedCase: AppealCase = {
      ...target,
      fullJudgmentText: judgmentText,
      judgmentOutcome: target.judgmentOutcome || (judgmentText.slice(0, 80) + (judgmentText.length > 80 ? '...' : '')),
      judgmentPhotoUrl: photoUrl !== undefined ? photoUrl : target.judgmentPhotoUrl,
      judgmentPhotoName: photoName !== undefined ? photoName : target.judgmentPhotoName,
      judgmentVerified: isVerified !== undefined ? isVerified : target.judgmentVerified,
      judgmentVerifiedBy: verifiedBy || target.judgmentVerifiedBy,
      judgmentRecheckNotes: notes !== undefined ? notes : target.judgmentRecheckNotes,
      updatedAt: new Date().toISOString(),
    };

    const newCases = cases.map((c) => (c.id === caseId ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore save recheck error:', e));

    const rev = recordCaseRevision(
      target,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'edit',
      'บันทึกการตรวจทานคำพิพากษา'
    );
    if (rev) setRevisions(getSavedRevisions());
    pushUndoEntry(
      {
        type: 'update_cases',
        label: `ตรวจทานคำพิพากษา ${target.blackCaseNo}`,
        requiredRole: 'edit',
        caseSnapshots: [{ caseId, before: target, after: updatedCase }],
      },
      `บันทึกการตรวจทานคำพิพากษา ${target.blackCaseNo} แล้ว`
    );

    showToast(`บันทึกการตรวจทานคำพิพากษาคดีดำ ${target.blackCaseNo} เรียบร้อยแล้ว`);
  };

  const handleSaveFollowUpRecheck = async (
    followUpId: string,
    judgmentSummary: string,
    photoUrl?: string,
    photoName?: string,
    isVerified?: boolean,
    verifiedBy?: string,
    notes?: string
  ) => {
    const target = followUps.find((f) => f.id === followUpId);
    if (!target) return;

    const updatedFollowUp: DailyJudgmentFollowUp = {
      ...target,
      judgmentSummary,
      judgmentPhotoUrl: photoUrl !== undefined ? photoUrl : target.judgmentPhotoUrl,
      judgmentPhotoName: photoName !== undefined ? photoName : target.judgmentPhotoName,
      judgmentVerified: isVerified !== undefined ? isVerified : target.judgmentVerified,
      judgmentVerifiedBy: verifiedBy || target.judgmentVerifiedBy,
      notes: notes !== undefined ? notes : target.notes,
    };

    const newFollowUps = followUps.map((f) => (f.id === followUpId ? updatedFollowUp : f));
    setFollowUps(newFollowUps);
    saveFollowUps(newFollowUps);
    saveFollowUpToFirestore(updatedFollowUp).catch((e) => console.warn('Firestore save follow-up recheck error:', e));
    showToast(`บันทึกการตรวจทานคำพิพากษาคดี ${target.caseNumber} เรียบร้อยแล้ว`);
  };

  const handleOpenCaseRecheck = (caseItem: AppealCase) => {
    setRecheckTarget({ type: 'case', data: caseItem });
    setIsRecheckModalOpen(true);
  };

  const handleOpenFollowUpRecheck = (followUp: DailyJudgmentFollowUp) => {
    setRecheckTarget({ type: 'followup', data: followUp });
    setIsRecheckModalOpen(true);
  };

  // Clear Judgment (ปรับสถานะเป็นยังไม่กรอกคำพิพากษา)
  const handleClearJudgment = async (caseId: string) => {
    const target = cases.find((c) => c.id === caseId);
    if (!target) return;

    const updatedCase: AppealCase = {
      ...target,
      hasJudgment: false,
      judgmentDate: undefined,
      judgmentOutcome: undefined,
      fullJudgmentText: undefined,
      appealDeadline: undefined,
      extendedDeadline: undefined,
      extensionCount: undefined,
      updatedAt: new Date().toISOString(),
    };

    const newCases = cases.map((c) => (c.id === caseId ? updatedCase : c));
    setCases(newCases);
    saveCases(newCases);
    saveCaseToFirestore(updatedCase).catch((e) => console.warn('Firestore clear judgment error:', e));

    const rev = recordCaseRevision(
      target,
      updatedCase,
      {
        name: user?.displayName || (isPinAdmin ? 'Admin (PIN)' : isPinAppealOfficer ? 'จนท.คุมอุทธรณ์' : 'ผู้ใช้งาน'),
        role: userRole,
        email: user?.email || undefined,
      },
      'status_change',
      'ล้างคำพิพากษา (ยังไม่กรอกคำพิพากษา)'
    );
    if (rev) setRevisions(getSavedRevisions());
    pushUndoEntry(
      {
        type: 'update_cases',
        label: `ล้างคำพิพากษา ${target.blackCaseNo}`,
        requiredRole: 'edit',
        caseSnapshots: [{ caseId, before: target, after: updatedCase }],
      },
      `ปรับสถานะ ${target.blackCaseNo} เป็น "ยังไม่กรอกคำพิพากษา" แล้ว`
    );

    showToast(`ปรับสถานะสำนวนดำ ${target.blackCaseNo} เป็น "ยังไม่กรอกคำพิพากษา" เรียบร้อยแล้ว`);

    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && updatedCase.sheetRowIndex) {
      try {
        await updateAppealCaseInSheet(currentToken, sheetConfig.spreadsheetId, updatedCase);
      } catch (err) {
        console.error('Failed to update Google Sheet', err);
      }
    }
  };

  // Daily Judgment Follow-Up Handlers
  const handleAddFollowUp = async (itemData: Omit<DailyJudgmentFollowUp, 'id' | 'createdAt'>) => {
    const newId = `followup_${Date.now()}`;
    const newItem: DailyJudgmentFollowUp = {
      ...itemData,
      id: newId,
      createdAt: new Date().toISOString(),
    };

    const updated = [newItem, ...followUps];
    setFollowUps(updated);
    saveFollowUps(updated);
    saveFollowUpToFirestore(newItem).catch((e) => console.warn('Firestore followup save error:', e));
    showToast(`บันทึกคดีตามคำพิพากษา ${newItem.caseNumber} ประจำวันที่ ${newItem.followUpDate} แล้ว`);

    // Synchronize to Google Sheets
    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken) {
      try {
        const nextIdx = followUps.length + 1;
        const rowIndex = await appendFollowUpToSheet(currentToken, sheetConfig.spreadsheetId, newItem, nextIdx);
        setFollowUps((prev) =>
          prev.map((f) => (f.id === newId ? { ...f, sheetRowIndex: rowIndex } : f))
        );
      } catch (err) {
        console.error('Failed to append follow-up to Google Sheets', err);
      }
    }
  };

  const handleUpdateFollowUp = async (item: DailyJudgmentFollowUp) => {
    const updated = followUps.map((f) => (f.id === item.id ? item : f));
    setFollowUps(updated);
    saveFollowUps(updated);
    saveFollowUpToFirestore(item).catch((e) => console.warn('Firestore update followup error:', e));
    showToast(`อัปเดตสถานะคดี ${item.caseNumber} เรียบร้อยแล้ว`);

    const currentToken = token || (await getAccessToken());
    if (sheetConfig && currentToken && item.sheetRowIndex) {
      try {
        await updateFollowUpInSheet(currentToken, sheetConfig.spreadsheetId, item);
      } catch (err) {
        console.error('Failed to update follow-up in sheet', err);
      }
    }
  };

  const handleDeleteFollowUp = (id: string) => {
    const target = followUps.find((f) => f.id === id);
    if (!target) return;

    setConfirmDialog({
      isOpen: true,
      title: 'ลบรายการตามคำพิพากษารายวัน',
      message: `ต้องการลบรายการคดี ${target.caseNumber} ประจำวันที่ ${target.followUpDate} หรือไม่?`,
      confirmText: 'ลบรายการ',
      isDestructive: true,
      onConfirm: () => {
        const remaining = followUps.filter((f) => f.id !== id);
        setFollowUps(remaining);
        saveFollowUps(remaining);
        deleteFollowUpFromFirestore(id).catch((e) => console.warn('Firestore delete followup error:', e));
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        showToast('ลบรายการตามคำพิพากษาเรียบร้อยแล้ว');
      },
    });
  };

  // Transfer from Daily Judgment Follow-up to 1-Month Appeal Tracker
  const handleTransferToAppealTracker = (item: DailyJudgmentFollowUp) => {
    // Open add case modal with pre-filled details
    setAddCaseInitialFilingDate(item.followUpDate);
    // Mark follow-up as transferred
    handleUpdateFollowUp({
      ...item,
      status: 'delivered',
      transferredToAppealTracker: true,
    });
    // Open Add Case Modal
    setIsAddCaseOpen(true);
    showToast(`นำข้อมูล ${item.caseNumber} มาเปิดฟอร์มคุมระยะเวลาอุทธรณ์ 1 เดือน`);
  };

  // Duty Roster Handlers (ตารางเวรชี้ประจำเดือน)
  const handleRosterUploaded = (newRoster: MonthlyDutyRoster) => {
    setDutyRosters((prev) => {
      const filtered = prev.filter((r) => r.monthYear !== newRoster.monthYear);
      return [newRoster, ...filtered];
    });
    setActiveDutyRosterId(newRoster.id);
    setActiveTab('duty_roster');
    saveDutyRosterToFirestore(newRoster).catch((e) => console.warn('Firestore roster save error:', e));

    logAction(
      'roster_uploaded',
      'อัปโหลดตารางเวรชี้',
      newRoster.monthNameThai,
      `อัปโหลดตารางเวรชี้ประจำเดือน ${newRoster.monthNameThai} (${newRoster.totalDays} วัน)`,
      { monthYear: newRoster.monthYear, totalDays: newRoster.totalDays }
    );

    showToast(`เพิ่มตารางเวรชี้ "${newRoster.monthNameThai}" เรียบร้อยแล้ว`);
  };

  const handleDeleteDutyRoster = (rosterId: string) => {
    const target = dutyRosters.find((r) => r.id === rosterId);
    if (!target) return;

    setConfirmDialog({
      isOpen: true,
      title: 'ลบตารางเวรชี้ประจำเดือน',
      message: `ต้องการลบข้อมูลตารางเวรชี้ของ "${target.monthNameThai}" หรือไม่?`,
      confirmText: 'ลบตารางเวร',
      isDestructive: true,
      onConfirm: () => {
        const remaining = dutyRosters.filter((r) => r.id !== rosterId);
        setDutyRosters(remaining);
        saveDutyRosters(remaining);
        deleteDutyRosterFromFirestore(rosterId).catch((e) => console.warn('Firestore roster delete error:', e));
        if (remaining.length > 0) {
          setActiveDutyRosterId(remaining[0].id);
        }
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        showToast('ลบตารางเวรชี้เรียบร้อยแล้ว');
      },
    });
  };

  const handleUpdateDutyRecord = (rosterId: string, updatedRecord: DailyDutyRecord) => {
    const updated = dutyRosters.map((r) => {
      if (r.id === rosterId) {
        return {
          ...r,
          duties: r.duties.map((d) => (d.id === updatedRecord.id || d.date === updatedRecord.date ? updatedRecord : d)),
        };
      }
      return r;
    });
    setDutyRosters(updated);
    saveDutyRosters(updated);
    const target = updated.find((r) => r.id === rosterId);
    if (target) {
      saveDutyRosterToFirestore(target).catch((e) => console.warn('Firestore duty record save error:', e));
    }
  };

  const handleUseOfficerForNewCase = (officerName: string, date: string) => {
    setAddCaseInitialFilingDate(date);
    setAddCaseInitialResponsiblePerson(officerName);
    setIsAddCaseOpen(true);
    showToast(`นำชื่อเวรชี้ "${officerName}" มาเปิดฟอร์มสร้างสำนวนใหม่`);
  };

  const handleFilterCasesByOfficer = (officerName: string) => {
    setGlobalVoiceQuery(officerName);
    setActiveTab('all');
    showToast(`กรองดูสำนวนของ: ${officerName}`);
  };

  const handleOpenWordTemplateModal = (
    caseItem?: AppealCase | null,
    initialTab: 'export' | 'manage' | 'guide' = 'export'
  ) => {
    setWordTemplateModalState({
      isOpen: true,
      caseItem: caseItem || null,
      initialTab,
    });
  };

  const handleSaveWordTemplate = async (template: WordTemplate, isNew: boolean) => {
    await saveWordTemplateToFirestore(template);
    setWordTemplates((prev) => {
      const next = [template, ...prev.filter((t) => t.id !== template.id)];
      saveWordTemplates(next);
      return next;
    });
    logAction(
      'word_template_uploaded',
      isNew ? 'อัปโหลดแม่แบบ Word (.docx)' : 'แก้ไขแม่แบบ Word (.docx)',
      template.name,
      `${isNew ? 'อัปโหลด' : 'อัปเดต'}แม่แบบ "${template.name}" (${template.fileName}, พบ ${template.detectedPlaceholders.length} ตัวแปร)`,
      { templateId: template.id, fileName: template.fileName },
      template.id
    );
  };

  const handleDeleteWordTemplate = async (template: WordTemplate) => {
    await deleteWordTemplateFromFirestore(template.id);
    setWordTemplates((prev) => {
      const next = prev.filter((t) => t.id !== template.id);
      saveWordTemplates(next);
      return next;
    });
    logAction(
      'word_template_deleted',
      'ลบแม่แบบ Word (.docx)',
      template.name,
      `ลบแม่แบบ Word "${template.name}" (${template.fileName}) ออกจากระบบ`,
      { templateId: template.id, fileName: template.fileName },
      template.id
    );
  };

  const handleSaveProsecutor = async (input: {
    id?: string;
    fullName: string;
    shortName?: string;
    position?: string;
  }): Promise<ProsecutorProfile> => {
    const cleanFullName = input.fullName.trim();
    const existingById = input.id ? prosecutors.find((p) => p.id === input.id) : undefined;
    const existingByName = !existingById
      ? prosecutors.find((p) => p.fullName.trim().toLowerCase() === cleanFullName.toLowerCase())
      : undefined;
    const target = existingById || existingByName;
    const now = new Date().toISOString();
    const isNew = !target;

    const cleanShortName =
      input.shortName !== undefined
        ? input.shortName.trim() || undefined
        : target?.shortName || suggestShortNameFromFullName(cleanFullName) || undefined;

    const cleanPosition =
      input.position !== undefined ? input.position.trim() || undefined : target?.position;

    const actorName = isPinAdmin
      ? 'ผู้ดูแลระบบ (Admin PIN)'
      : isPinAppealOfficer
        ? 'เจ้าหน้าที่คุมอุทธรณ์ (PIN)'
        : user?.displayName || user?.email || 'ผู้ใช้งาน';

    const profile: ProsecutorProfile = {
      id: target?.id || generateProsecutorId(),
      fullName: cleanFullName,
      shortName: cleanShortName,
      position: cleanPosition,
      createdBy: target?.createdBy || actorName,
      createdAt: target?.createdAt || now,
      updatedAt: now,
    };

    try {
      await saveProsecutorToFirestore(profile);
    } catch (err) {
      console.warn('Firestore save prosecutor fallback to local:', err);
    }

    setProsecutors((prev) => {
      const filtered = prev.filter((p) => p.id !== profile.id);
      const next = [profile, ...filtered].sort((a, b) => a.fullName.localeCompare(b.fullName, 'th'));
      saveProsecutorsToLocal(next);
      return next;
    });

    logAction(
      'prosecutor_added',
      isNew ? 'เพิ่มชื่ออัยการในระบบ' : 'แก้ไขข้อมูลอัยการในระบบ',
      profile.fullName,
      `${isNew ? 'เพิ่มรายชื่อ' : 'อัปเดตข้อมูล'} "${profile.fullName}"${profile.shortName ? ` (ชื่อย่อ: ${profile.shortName})` : ''}`,
      { prosecutorId: profile.id, shortName: profile.shortName || '' },
      profile.id
    );

    showToast(
      isNew
        ? `เพิ่มรายชื่อ "${profile.fullName}"${profile.shortName ? ` (ย่อ: ${profile.shortName})` : ''} เข้าระบบแล้ว`
        : `อัปเดตข้อมูล "${profile.fullName}" เรียบร้อยแล้ว`
    );

    return profile;
  };

  const handleDeleteProsecutor = async (prosecutor: ProsecutorProfile) => {
    try {
      await deleteProsecutorFromFirestore(prosecutor.id);
    } catch (err) {
      console.warn('Firestore delete prosecutor fallback to local:', err);
    }

    setProsecutors((prev) => {
      const next = prev.filter((p) => p.id !== prosecutor.id);
      saveProsecutorsToLocal(next);
      return next;
    });

    logAction(
      'prosecutor_deleted',
      'ลบชื่ออัยการออกจากระบบ',
      prosecutor.fullName,
      `ลบรายชื่อ "${prosecutor.fullName}"${prosecutor.shortName ? ` (ชื่อย่อ: ${prosecutor.shortName})` : ''} ออกจากระบบ`,
      { prosecutorId: prosecutor.id },
      prosecutor.id
    );

    showToast(`ลบรายชื่อ "${prosecutor.fullName}" ออกจากระบบแล้ว`);
  };

  const handleSaveLegalOfficer = async (input: {
    id?: string;
    fullName: string;
    shortName?: string;
    position?: string;
  }): Promise<LegalOfficerProfile> => {
    const cleanFullName = input.fullName.trim();
    const existingById = input.id ? legalOfficers.find((p) => p.id === input.id) : undefined;
    const existingByName = !existingById
      ? legalOfficers.find((p) => p.fullName.trim().toLowerCase() === cleanFullName.toLowerCase())
      : undefined;
    const target = existingById || existingByName;
    const now = new Date().toISOString();
    const isNew = !target;

    const cleanShortName =
      input.shortName !== undefined
        ? input.shortName.trim() || undefined
        : target?.shortName || suggestShortNameFromFullName(cleanFullName) || undefined;

    const cleanPosition =
      input.position !== undefined ? input.position.trim() || undefined : target?.position;

    const actorName = isPinAdmin
      ? 'ผู้ดูแลระบบ (Admin PIN)'
      : isPinAppealOfficer
        ? 'เจ้าหน้าที่คุมอุทธรณ์ (PIN)'
        : user?.displayName || user?.email || 'ผู้ใช้งาน';

    const profile: LegalOfficerProfile = {
      id: target?.id || generateLegalOfficerId(),
      fullName: cleanFullName,
      shortName: cleanShortName,
      position: cleanPosition,
      createdBy: target?.createdBy || actorName,
      createdAt: target?.createdAt || now,
      updatedAt: now,
    };

    try {
      await saveLegalOfficerToFirestore(profile);
    } catch (err) {
      console.warn('Firestore save legal officer fallback to local:', err);
    }

    setLegalOfficers((prev) => {
      const filtered = prev.filter((p) => p.id !== profile.id);
      const next = [profile, ...filtered].sort((a, b) => a.fullName.localeCompare(b.fullName, 'th'));
      saveLegalOfficersToLocal(next);
      return next;
    });

    logAction(
      'legal_officer_added',
      isNew ? 'เพิ่มชื่อนิติกรในระบบ' : 'แก้ไขข้อมูลนิติกรในระบบ',
      profile.fullName,
      `${isNew ? 'เพิ่มรายชื่อนิติกร' : 'อัปเดตข้อมูลนิติกร'} "${profile.fullName}"${profile.shortName ? ` (ชื่อย่อ: ${profile.shortName})` : ''}`,
      { legalOfficerId: profile.id, shortName: profile.shortName || '' },
      profile.id
    );

    showToast(
      isNew
        ? `เพิ่มรายชื่อนิติกร "${profile.fullName}"${profile.shortName ? ` (ย่อ: ${profile.shortName})` : ''} เข้าระบบแล้ว`
        : `อัปเดตข้อมูลนิติกร "${profile.fullName}" เรียบร้อยแล้ว`
    );

    return profile;
  };

  const handleDeleteLegalOfficer = async (officer: LegalOfficerProfile) => {
    try {
      await deleteLegalOfficerFromFirestore(officer.id);
    } catch (err) {
      console.warn('Firestore delete legal officer fallback to local:', err);
    }

    setLegalOfficers((prev) => {
      const next = prev.filter((p) => p.id !== officer.id);
      saveLegalOfficersToLocal(next);
      return next;
    });

    logAction(
      'legal_officer_deleted',
      'ลบชื่อนิติกรออกจากระบบ',
      officer.fullName,
      `ลบรายชื่อนิติกร "${officer.fullName}"${officer.shortName ? ` (ชื่อย่อ: ${officer.shortName})` : ''} ออกจากระบบ`,
      { legalOfficerId: officer.id },
      officer.id
    );

    showToast(`ลบรายชื่อนิติกร "${officer.fullName}" ออกจากระบบแล้ว`);
  };

  const handleSaveDailyFilingTarget = async (filingDate: string, expectedCount: number | null) => {
    if (!canEdit) {
      showToast('เฉพาะแอดมินหรือผู้ร่วมแก้ไขเท่านั้นที่สามารถกำหนดยอดสำนวนประจำวันได้');
      return;
    }
    const cleanDate = (filingDate || '').trim();
    if (!isValidFilingDateStr(cleanDate)) return;

    const actorName = isPinAdmin
      ? 'ผู้ดูแลระบบ (Admin PIN)'
      : isPinAppealOfficer
        ? 'เจ้าหน้าที่คุมอุทธรณ์ (PIN)'
        : user?.displayName || user?.email || 'ผู้ใช้งาน';
    const now = new Date().toISOString();

    if (expectedCount === null || expectedCount <= 0) {
      try {
        await deleteDailyFilingTargetFromFirestore(cleanDate);
      } catch (err) {
        console.warn('Firestore delete daily filing target fallback to local:', err);
      }
      setDailyFilingTargets((prev) => {
        const next = prev.filter((t) => t.filingDate !== cleanDate);
        saveDailyFilingTargetsToLocal(next);
        return next;
      });
      logAction(
        'daily_filing_target_updated',
        'ล้างยอดปริมาณสำนวนประจำวัน',
        `วันที่ฟ้อง ${formatThaiDate(cleanDate)}`,
        `ล้างเป้าหมายปริมาณสำนวนที่ฟ้องในวันที่ ${formatThaiDate(cleanDate)}`,
        { filingDate: cleanDate },
        cleanDate
      );
      showToast(`ล้างยอดปริมาณสำนวนวันที่ ${formatThaiDate(cleanDate, { short: true })} แล้ว`);
      return;
    }

    const clamped = Math.max(1, Math.min(500, Math.round(expectedCount)));
    const targetRecord: DailyFilingTarget = {
      filingDate: cleanDate,
      expectedCount: clamped,
      updatedBy: actorName,
      updatedAt: now,
    };

    try {
      await saveDailyFilingTargetToFirestore(targetRecord);
    } catch (err) {
      console.warn('Firestore save daily filing target fallback to local:', err);
    }

    setDailyFilingTargets((prev) => {
      const filtered = prev.filter((t) => t.filingDate !== cleanDate);
      const next = [targetRecord, ...filtered].sort((a, b) => b.filingDate.localeCompare(a.filingDate));
      saveDailyFilingTargetsToLocal(next);
      return next;
    });

    const actualOnDate = cases.filter((c) => (c.filingDate || '').trim() === cleanDate).length;
    logAction(
      'daily_filing_target_updated',
      'กำหนดปริมาณสำนวนประจำวัน',
      `วันที่ฟ้อง ${formatThaiDate(cleanDate)}`,
      `ตั้งยอดปริมาณสำนวนที่ฟ้องวันที่ ${formatThaiDate(cleanDate)} เป็น ${clamped} สำนวน (กรอกแล้ว ${actualOnDate} สำนวน)`,
      { filingDate: cleanDate, newValue: String(clamped) },
      cleanDate
    );

    if (actualOnDate < clamped) {
      showToast(
        `บันทึกยอดวันที่ ${formatThaiDate(cleanDate, { short: true })} เป็น ${clamped} สำนวน (⚠️ ยังกรอกไม่ครบ ขาดอีก ${clamped - actualOnDate} สำนวน)`
      );
    } else {
      showToast(
        `บันทึกยอดวันที่ ${formatThaiDate(cleanDate, { short: true })} เป็น ${clamped} สำนวน (กรอกแล้ว ${actualOnDate} สำนวน)`
      );
    }
  };

  hasBlockingModalOpenRef.current = Boolean(
    authInitializing ||
      !user ||
      isAddCaseOpen ||
      isEditCaseOpen ||
      !!selectedCaseForDetail ||
      isRecordJudgmentOpen ||
      selectedCaseForComplete ||
      selectedCaseForSubmitDuty ||
      selectedCaseForExtend ||
      selectedCaseForCourtPetition ||
      selectedCaseForJudgmentDoc ||
      selectedCaseForEmailAlert ||
      selectedCaseForAppointment ||
      isRecheckModalOpen ||
      isUploadDutyModalOpen ||
      isPermissionsModalOpen ||
      isBackupViewerOpen ||
      isActivityLogOpen ||
      isRevisionModalOpen ||
      isAdminPinModalOpen ||
      isRequestEditModalOpen ||
      isSheetModalOpen ||
      isRulesGuideOpen ||
      monthlyPdfExportState.isOpen ||
      wordTemplateModalState.isOpen ||
      isProsecutorDirectoryOpen ||
      isLegalOfficerDirectoryOpen ||
      confirmDialog.isOpen
  );

  // Global Keyboard Shortcuts: Ctrl+Z (Undo) & Ctrl+Y / Ctrl+Shift+Z (Redo)
  useEffect(() => {
    const handleGlobalUndoRedoKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (hasBlockingModalOpenRef.current) return;

      const target = e.target as HTMLElement | null;
      const isTextInput = Boolean(
        target &&
          (target.tagName === 'TEXTAREA' ||
            target.isContentEditable ||
            (target.tagName === 'INPUT' &&
              !['checkbox', 'radio', 'button', 'submit', 'reset', 'file'].includes(
                (target as HTMLInputElement).type?.toLowerCase() || 'text'
              )))
      );
      if (isTextInput) return;

      const isKeyZ = e.key.toLowerCase() === 'z' || e.code === 'KeyZ';
      const isKeyY = e.key.toLowerCase() === 'y' || e.code === 'KeyY';

      if (isKeyZ && !e.shiftKey) {
        e.preventDefault();
        performUndoRef.current();
      } else if (isKeyY || (isKeyZ && e.shiftKey)) {
        e.preventDefault();
        performRedoRef.current();
      }
    };

    window.addEventListener('keydown', handleGlobalUndoRedoKeyDown);
    return () => {
      window.removeEventListener('keydown', handleGlobalUndoRedoKeyDown);
    };
  }, []);

  // 1. Auth Initializing Loader
  if (authInitializing) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-white font-['Sarabun',sans-serif]">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 mb-4 animate-pulse">
          <Scale className="w-8 h-8" />
        </div>
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-semibold tracking-wide">กำลังเชื่อมต่อระบบและตรวจสอบสิทธิ์...</span>
        </div>
        <p className="text-xs text-slate-400 mt-2">ระบบคุมระยะเวลาอุทธรณ์ 1 เดือนและสารบบคดีประจำวัน</p>
      </div>
    );
  }

  // 2. Authentication Gate: If not logged in, show LoginScreen
  if (!user) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        onPinLogin={handlePinLogin}
        onGuestLogin={handleGuestLogin}
        isLoggingIn={isLoggingIn}
        isPinLoggingIn={isPinLoggingIn}
        loginError={loginError}
        pinTakeoverNotice={pinTakeoverNotice}
        onDismissTakeoverNotice={() => setPinTakeoverNotice(null)}
        adminPin={projectSettings.adminPin || DEFAULT_ADMIN_PIN}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col selection:bg-amber-100 selection:text-amber-900 font-['Sarabun',sans-serif]">
      {/* Toast Notification with Quick Undo */}
      {(toastMessage || quickUndo) && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900/95 backdrop-blur-sm text-white text-xs px-4 py-3 rounded-2xl shadow-2xl border border-slate-700/80 flex items-center gap-3 animate-in slide-in-from-bottom-5 max-w-[92vw]">
          <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0 animate-pulse" />
          <span className="font-medium text-slate-100">{quickUndo?.message || toastMessage}</span>
          {quickUndo && (canEdit || canComplete) && (
            <div className="ml-1 flex items-center gap-1.5 shrink-0">
              {undoStack.length > 0 && (
                <button
                  onClick={handleQuickUndo}
                  className="px-2.5 py-1.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold rounded-xl flex items-center gap-1.5 transition-all shadow-md hover:scale-105 active:scale-95 cursor-pointer"
                  title="ย้อนกลับไปเหตุการณ์ก่อนแก้ไขทันที (คีย์ลัด Ctrl + Z)"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>ย้อนกลับ</span>
                  <kbd className="hidden sm:inline-block px-1.5 py-0.2 bg-slate-950/20 text-slate-950 rounded text-[10px] font-mono border border-slate-950/20">
                    Ctrl+Z
                  </kbd>
                </button>
              )}
              {redoStack.length > 0 && (
                <button
                  onClick={performRedo}
                  className="px-2.5 py-1.5 bg-gradient-to-r from-sky-400 to-sky-500 hover:from-sky-300 hover:to-sky-400 text-slate-950 font-bold rounded-xl flex items-center gap-1.5 transition-all shadow-md hover:scale-105 active:scale-95 cursor-pointer"
                  title="ไปข้างหน้า (ทำซ้ำเหตุการณ์ที่เพิ่งย้อนกลับ) (คีย์ลัด Ctrl + Y)"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                  <span>ไปข้างหน้า</span>
                  <kbd className="hidden sm:inline-block px-1.5 py-0.2 bg-slate-950/20 text-slate-950 rounded text-[10px] font-mono border border-slate-950/20">
                    Ctrl+Y
                  </kbd>
                </button>
              )}
            </div>
          )}
          <button
            onClick={() => {
              setToastMessage(null);
              setQuickUndo(null);
            }}
            className="p-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
            title="ปิดการแจ้งเตือน"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header */}
      <Header
        user={user}
        token={token}
        role={userRole}
        pendingRequestsCount={permissionRequests.filter((r) => r.status === 'pending').length}
        sheetConfig={sheetConfig}
        todayDutyOfficer={todayDutyOfficer}
        onOpenDutyRoster={() => setActiveTab('duty_roster')}
        onLogin={handleLogin}
        onOpenAdminPinLogin={() => setIsAdminPinModalOpen(true)}
        onLogout={handleLogout}
        onOpenSheetSettings={() => setIsSheetModalOpen(true)}
        onOpenPermissionsModal={() => setIsPermissionsModalOpen(true)}
        onRequestEditPermission={() => setIsRequestEditModalOpen(true)}
        onSync={handleSyncWithSheet}
        isSyncing={isSyncing}
        onPushLocalToCloud={handlePushLocalToCloud}
        isPushingLocal={isPushingLocal}
        onDownloadBackup={userRole === 'admin' ? handleDownloadJsonBackup : undefined}
        onOpenBackupViewer={() => setIsBackupViewerOpen(true)}
        onOpenActivityLog={userRole === 'admin' ? () => handleOpenActivityLog() : undefined}
        activityLogsCount={userRole === 'admin' ? activityLogs.length : 0}
        onOpenRevisions={canEdit ? () => handleOpenRevisions() : undefined}
        revisionsCount={revisions.length}
        onUndo={(canEdit || canComplete) ? performUndo : undefined}
        undoCount={undoStack.length}
        lastUndoLabel={undoStack[0]?.label}
        onRedo={(canEdit || canComplete) ? performRedo : undefined}
        redoCount={redoStack.length}
        lastRedoLabel={redoStack[0]?.label}
        connectionStatus={connectionStatus}
        firebaseProjectId={FIREBASE_PROJECT_ID}
        onOpenRulesGuide={() => setIsRulesGuideOpen(true)}
        onOpenWordTemplates={() => handleOpenWordTemplateModal(null, wordTemplates.length > 0 ? 'export' : 'manage')}
        wordTemplatesCount={wordTemplates.length}
        onOpenProsecutors={() => setIsProsecutorDirectoryOpen(true)}
        prosecutorsCount={prosecutors.length}
        onOpenLegalOfficers={() => setIsLegalOfficerDirectoryOpen(true)}
        legalOfficersCount={legalOfficers.length}
      />

      {/* Main Container */}
      <main className="flex-1 w-full max-w-[1650px] mx-auto px-3 sm:px-4 lg:px-6 py-5">
        {/* Firebase Permission Warning Banner if Rules Block Access */}
        {connectionStatus === 'error' && (
          <div className="mb-5 bg-gradient-to-r from-rose-950 via-slate-900 to-slate-900 text-white rounded-2xl p-4 border border-rose-500/40 shadow-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 animate-in fade-in">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center flex-shrink-0 border border-rose-500/30">
                <ShieldAlert className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-white font-['Prompt']">
                    การซิงค์เรียลไทม์กับ Firebase ({FIREBASE_PROJECT_ID}) ยังติดสิทธิ์ (Permission Denied)
                  </span>
                  <span className="bg-rose-500/20 text-rose-300 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-rose-500/30">
                    เครื่องอื่นจะไม่เห็นข้อมูล
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  ฐานข้อมูล Firebase ของโปรเจ็กต์ <strong className="text-white font-mono">{FIREBASE_PROJECT_ID}</strong> ยังไม่ได้เปิด Security Rules ให้อนุญาตอ่าน/เขียน ทำให้เครื่องอื่นถูกปฏิเสธการเชื่อมต่อ
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
              <button
                type="button"
                onClick={() => setIsRulesGuideOpen(true)}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-4 py-2.5 rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Sparkles className="w-4 h-4 text-slate-950" />
                <span>คลิกดูวิธีเปิดสิทธิ์ใน Firebase Console (1 นาที)</span>
              </button>
            </div>
          </div>
        )}

        {/* Viewer Mode Info Banner */}
        {userRole === 'viewer' && (
          <div className="mb-5 bg-gradient-to-r from-blue-900/90 via-slate-900 to-slate-900 text-white rounded-2xl p-4 border border-blue-500/30 shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 animate-in fade-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center flex-shrink-0 border border-blue-400/30">
                <Eye className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-white font-['Prompt']">
                    คุณกำลังเข้าชมในโหมดดูข้อมูล (Read-Only)
                  </span>
                  <span className="bg-blue-400/20 text-blue-200 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-blue-400/30">
                    Real-time Active
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  ข้อมูลสำนวนคดีและตารางเวรชี้อัปเดตเป็นปัจจุบันแบบเรียลไทม์จากแอดมิน ({ADMIN_EMAIL}) หากมีรหัส PIN แอดมิน สามารถกดปลดล็อคสิทธิ์แก้ไขได้ทันที
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
              <button
                type="button"
                onClick={() => setIsAdminPinModalOpen(true)}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-4 py-2.5 rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>🔑 ปลดล็อคแอดมินด้วย PIN</span>
              </button>
              <button
                type="button"
                onClick={() => setIsRequestEditModalOpen(true)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-xs font-semibold px-3.5 py-2.5 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4 text-blue-400" />
                <span>ขอสิทธิ์แก้ไข</span>
              </button>
            </div>
          </div>
        )}

        {/* KPI Stats Overview */}
        <StatsSummary
          cases={cases}
          followUps={followUps}
          activeFilter={statsFilter}
          onSelectFilter={(filterId) => {
            setStatsFilter(filterId);
            if (filterId === 'followups' || filterId === 'today') {
              setActiveTab('filing_date');
            } else {
              setActiveTab('all');
            }
          }}
        />

        {/* Urgent Impending Deadline Alert Banner */}
        <UrgentAlertBanner
          cases={cases}
          dailyFilingTargets={dailyFilingTargets}
          onAddNewCaseForDate={canEdit ? (dateStr) => {
            setAddCaseInitialFilingDate(dateStr);
            setIsAddCaseOpen(true);
          } : undefined}
          onJumpToFilingDate={(dateStr) => {
            setAddCaseInitialFilingDate(dateStr);
            setActiveTab('filing_date');
          }}
          onSaveDailyFilingTarget={canEdit ? handleSaveDailyFilingTarget : undefined}
          onViewCaseDetail={(caseItem) => setSelectedCaseForDetail(caseItem)}
          onMarkComplete={(caseItem) => setSelectedCaseForComplete(caseItem)}
          onExtendDeadline={(caseItem) => setSelectedCaseForExtend(caseItem)}
          onConfirmNoAppeal={handleConfirmNoAppeal}
          onConfirmJudgmentDateGap={handleConfirmJudgmentDateGap}
          onMarkSeveredCompleted={(canEdit || canComplete) ? handleMarkSeveredCompleted : undefined}
          onCreateSeveredCase={canEdit ? handleCreateSeveredCase : undefined}
          onConfirmCourtOrderedSplit={(canEdit || canComplete) ? handleConfirmCourtOrderedSplit : undefined}
          onDismissSeveredAlert={handleDismissSeveredAlert}
          onSubmitToDuty={handleToggleSubmitToDuty}
          onSyncCalendar={handleSyncCalendarSingle}
          onSendEmailAlert={(caseItem) => setSelectedCaseForEmailAlert(caseItem)}
          onSendAllUrgentEmails={handleSendAllUrgentEmails}
          onQuickChangeRequisitionStatus={handleQuickChangeRequisitionStatus}
          onQuickChangePleaStatus={handleQuickChangePleaStatus}
          onRecordJudgment={(caseItem) => {
            setSelectedCaseForRecordJudgment(caseItem);
            setIsRecordJudgmentOpen(true);
          }}
          onEditCase={(caseItem) => {
            setSelectedCaseForEdit(caseItem);
            setIsEditCaseOpen(true);
          }}
        />

        {/* Voice-to-Text Search Bar */}
        <VoiceSearchBar
          currentQuery={globalVoiceQuery}
          onSearch={(query, type) => {
            setGlobalVoiceQuery(query);
            if (query.includes('เวร') || query.includes('เวรชี้')) {
              setActiveTab('duty_roster');
              showToast(`สลับไปที่ตารางเวรชี้ประจำเดือน: ${query}`);
            } else if (type === 'filing_date' || query.includes('ฟ้อง')) {
              setActiveTab('filing_date');
              showToast(`สลับไปแท็บ "วันที่ฟ้อง" เพื่อค้นหา: ${query}`);
            } else if (type === 'black' || type === 'red' || query.includes('ดำ') || query.includes('แดง')) {
              setActiveTab('all');
              showToast(`ค้นหาหมายเลขคดี: ${query}`);
            }
          }}
          onSelectFilingDate={(dateQuery) => {
            setGlobalVoiceQuery(dateQuery);
            setActiveTab('filing_date');
            showToast(`ค้นหาคดีที่ยื่นฟ้อง: ${dateQuery}`);
          }}
        />

        {/* Tab Navigation */}
        <div className="bg-white border border-slate-200 rounded-2xl p-2 mb-5 shadow-2xs flex flex-col 2xl:flex-row items-stretch 2xl:items-center justify-between gap-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-1.5 flex-1">
            {/* Tab 1: สำนวนคุมอุทธรณ์ทั้งหมด */}
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3 py-2.5 rounded-xl text-left transition flex items-center gap-2.5 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-slate-900 ${
                activeTab === 'all'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-50/70 hover:bg-slate-100 text-slate-900 border border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  activeTab === 'all'
                    ? 'bg-white/15 text-amber-300'
                    : 'bg-slate-200/80 text-slate-800'
                }`}
              >
                <Scale className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold font-['Prompt'] leading-tight whitespace-nowrap truncate">
                  สำนวนคุมอุทธรณ์ทั้งหมด
                </div>
                <div
                  className={`text-xs font-medium mt-0.5 tabular-nums whitespace-nowrap truncate ${
                    activeTab === 'all' ? 'text-amber-200' : 'text-slate-600'
                  }`}
                >
                  ทั้งหมด {cases.length} สำนวน
                </div>
              </div>
            </button>

            {/* Tab 2: วันที่ฟ้อง */}
            <button
              type="button"
              onClick={() => setActiveTab('filing_date')}
              className={`px-3 py-2.5 rounded-xl text-left transition flex items-center gap-2.5 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                activeTab === 'filing_date'
                  ? 'bg-indigo-700 text-white shadow-xs'
                  : 'bg-slate-50/70 hover:bg-indigo-50/70 text-slate-900 border border-slate-200/80 hover:border-indigo-300'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  activeTab === 'filing_date'
                    ? 'bg-white/15 text-white'
                    : 'bg-indigo-100 text-indigo-700'
                }`}
              >
                <Calendar className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold font-['Prompt'] leading-tight whitespace-nowrap truncate">
                  วันที่ฟ้อง
                </div>
                <div
                  className={`text-xs font-medium mt-0.5 whitespace-nowrap truncate ${
                    activeTab === 'filing_date' ? 'text-indigo-100' : 'text-slate-600'
                  }`}
                >
                  เลือกดูและจัดการรายวัน
                </div>
              </div>
            </button>

            {/* Tab 3: ตารางเวรชี้ประจำเดือน */}
            <button
              type="button"
              onClick={() => setActiveTab('duty_roster')}
              className={`px-3 py-2.5 rounded-xl text-left transition flex items-center gap-2.5 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-amber-600 ${
                activeTab === 'duty_roster'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-slate-50/70 hover:bg-amber-50/70 text-slate-900 border border-slate-200/80 hover:border-amber-300'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  activeTab === 'duty_roster'
                    ? 'bg-white/20 text-white'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                <UserCheck className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold font-['Prompt'] leading-tight whitespace-nowrap truncate">
                  ตารางเวรชี้ประจำเดือน
                </div>
                <div
                  className={`text-xs font-medium mt-0.5 tabular-nums whitespace-nowrap truncate ${
                    activeTab === 'duty_roster' ? 'text-amber-50' : 'text-slate-600'
                  }`}
                >
                  {dutyRosters.length} รอบเดือน
                </div>
              </div>
            </button>

            {/* Tab 4: สรุปสิ้นเดือน (แยกรายอัยการ) */}
            <button
              type="button"
              onClick={() => setActiveTab('monthly_prosecutor')}
              className={`px-3 py-2.5 rounded-xl text-left transition flex items-center gap-2.5 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                activeTab === 'monthly_prosecutor'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-slate-50/70 hover:bg-emerald-50/70 text-slate-900 border border-slate-200/80 hover:border-emerald-300'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  activeTab === 'monthly_prosecutor'
                    ? 'bg-white/15 text-emerald-100'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                <BarChart3 className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold font-['Prompt'] leading-tight whitespace-nowrap truncate">
                  สรุปสิ้นเดือน (รายอัยการ)
                </div>
                <div
                  className={`text-xs font-medium mt-0.5 whitespace-nowrap truncate ${
                    activeTab === 'monthly_prosecutor' ? 'text-emerald-100' : 'text-slate-600'
                  }`}
                >
                  รับสารภาพ · ปฏิเสธ
                </div>
              </div>
            </button>

            {/* Tab 5: ปฏิทินนัดอัยการรายเดือน */}
            <button
              type="button"
              onClick={() => setActiveTab('prosecutor_hearings')}
              className={`px-3 py-2.5 rounded-xl text-left transition flex items-center gap-2.5 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-700 ${
                activeTab === 'prosecutor_hearings'
                  ? 'bg-blue-800 text-white shadow-xs'
                  : 'bg-slate-50/70 hover:bg-blue-50/70 text-slate-900 border border-slate-200/80 hover:border-blue-300'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  activeTab === 'prosecutor_hearings'
                    ? 'bg-white/15 text-amber-300'
                    : 'bg-blue-100 text-blue-800'
                }`}
              >
                <Calendar className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold font-['Prompt'] leading-tight whitespace-nowrap truncate">
                  ปฏิทินนัดอัยการรายเดือน
                </div>
                <div
                  className={`text-xs font-medium mt-0.5 whitespace-nowrap truncate ${
                    activeTab === 'prosecutor_hearings' ? 'text-blue-100' : 'text-slate-600'
                  }`}
                >
                  คุ้มครองสิทธิ · สืบเสาะ · นัดต่างๆ
                </div>
              </div>
            </button>

            {/* Tab 6: บัญชีสรุปอุทธรณ์ ≤ 10 วัน (ยังไม่เสนอเวรชี้) */}
            <button
              type="button"
              onClick={() => setActiveTab('appeal_10day_pending_duty')}
              className={`px-3 py-2.5 rounded-xl text-left transition flex items-center gap-2.5 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-rose-700 ${
                activeTab === 'appeal_10day_pending_duty'
                  ? 'bg-rose-700 text-white shadow-xs'
                  : pendingDuty10DaySummary.totalCount > 0
                  ? 'bg-rose-50/90 hover:bg-rose-100/80 text-rose-950 border border-rose-200 hover:border-rose-400'
                  : 'bg-slate-50/70 hover:bg-rose-50/60 text-slate-900 border border-slate-200/80 hover:border-rose-300'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  activeTab === 'appeal_10day_pending_duty'
                    ? 'bg-white/15 text-amber-200'
                    : pendingDuty10DaySummary.totalCount > 0
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                <ShieldAlert className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold font-['Prompt'] leading-tight whitespace-nowrap truncate">
                  บัญชีสรุปอุทธรณ์ ≤ 10 วัน
                </div>
                <div
                  className={`text-xs font-semibold mt-0.5 tabular-nums whitespace-nowrap truncate ${
                    activeTab === 'appeal_10day_pending_duty'
                      ? 'text-rose-100'
                      : pendingDuty10DaySummary.totalCount > 0
                      ? 'text-rose-700'
                      : 'text-slate-600'
                  }`}
                >
                  ยังไม่เสนอเวรชี้ ({pendingDuty10DaySummary.totalCount})
                </div>
              </div>
            </button>
          </div>

          {canEdit && (
            <div className="flex items-stretch shrink-0 2xl:pl-2 2xl:border-l 2xl:border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setAddCaseInitialFilingDate(undefined);
                  setAddCaseInitialResponsiblePerson(undefined);
                  setIsAddCaseOpen(true);
                }}
                className="w-full 2xl:w-auto bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold px-4 py-3 rounded-xl flex items-center justify-center gap-2 transition shadow-xs cursor-pointer active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>เพิ่มสำนวนคุมอุทธรณ์ 1 เดือน</span>
              </button>
            </div>
          )}
        </div>

        {/* Tab 1: All Appeal Cases Table View */}
        {activeTab === 'all' && (
          <CaseTable
            cases={cases}
            prosecutors={prosecutors}
            canEdit={canEdit}
            canComplete={canComplete}
            initialFilter={statsFilter}
            externalSearchTerm={globalVoiceQuery}
            onMarkComplete={(caseItem) => setSelectedCaseForComplete(caseItem)}
            onExtendDeadline={(caseItem) => setSelectedCaseForExtend(caseItem)}
            onConfirmNoAppeal={handleConfirmNoAppeal}
            onRecordJudgment={(caseItem) => {
              setSelectedCaseForRecordJudgment(caseItem);
              setIsRecordJudgmentOpen(true);
            }}
            onOpenJudgmentRecheck={handleOpenCaseRecheck}
            onEditCase={(caseItem) => {
              setSelectedCaseForEdit(caseItem);
              setIsEditCaseOpen(true);
            }}
            onSyncCalendar={handleSyncCalendarSingle}
            onOpenJudgmentDoc={(caseItem) => setSelectedCaseForJudgmentDoc(caseItem)}
            onSendEmailAlert={(caseItem) => setSelectedCaseForEmailAlert(caseItem)}
            onOpenAppointmentModal={(caseItem) => setSelectedCaseForAppointment(caseItem)}
            onDeleteCase={handleDeleteCase}
            onAddNewCase={() => setIsAddCaseOpen(true)}
            onCreateSeveredCase={canEdit ? handleCreateSeveredCase : undefined}
            onOpenCourtPetition={(caseItem) => setSelectedCaseForCourtPetition({ caseItem })}
            onOpenWordTemplateExport={(caseItem) => handleOpenWordTemplateModal(caseItem, 'export')}
            onQuickChangeRequisitionStatus={handleQuickChangeRequisitionStatus}
            onQuickChangePleaStatus={handleQuickChangePleaStatus}
            onOpenSubmitToDuty={handleToggleSubmitToDuty}
            onToggleTemporaryDischarge={handleToggleTemporaryDischarge}
            onOpenActivityLog={userRole === 'admin' ? handleOpenActivityLog : undefined}
            onOpenCaseRevisions={canEdit ? handleOpenRevisions : undefined}
            onOpenMonthlyPdfExport={(opts) =>
              setMonthlyPdfExportState({
                isOpen: true,
                prosecutorName: opts?.prosecutorName,
              })
            }
            onToast={showToast}
          />
        )}

        {/* Tab 2: วันที่ฟ้อง (เลือกวันที่ต้องการ แล้วปรากฎจำนวนคดีที่ฟ้องในวันนั้น) */}
        {activeTab === 'filing_date' && (
          <DailyFilingByDateView
            cases={cases}
            dutyRosters={dutyRosters}
            canEdit={canEdit}
            canComplete={canComplete}
            token={token}
            sheetConfig={sheetConfig}
            initialSelectedDate={addCaseInitialFilingDate}
            externalDateSearch={globalVoiceQuery}
            onMarkComplete={(caseItem) => setSelectedCaseForComplete(caseItem)}
            onConfirmNoAppeal={handleConfirmNoAppeal}
            onExtendDeadline={(caseItem) => setSelectedCaseForExtend(caseItem)}
            onEditCase={(caseItem) => {
              setSelectedCaseForEdit(caseItem);
              setIsEditCaseOpen(true);
            }}
            onRecordJudgment={(caseItem) => {
              setSelectedCaseForRecordJudgment(caseItem);
              setIsRecordJudgmentOpen(true);
            }}
            onOpenJudgmentRecheck={handleOpenCaseRecheck}
            onOpenJudgmentDoc={(caseItem) => setSelectedCaseForJudgmentDoc(caseItem)}
            onExportDailyDoc={handleExportDailyDoc}
            onOpenAppointmentModal={(caseItem) => setSelectedCaseForAppointment(caseItem)}
            onAddNewCaseForDate={(dateStr) => {
              setAddCaseInitialFilingDate(dateStr);
              setIsAddCaseOpen(true);
            }}
            onQuickAssignOfficer={handleQuickAssignOfficer}
            onBatchAssignOfficerToDate={handleBatchAssignOfficerToDate}
            onDeleteCase={handleDeleteCase}
            onOpenCourtPetition={(caseItem) => setSelectedCaseForCourtPetition({ caseItem })}
            onOpenWordTemplateExport={(caseItem) => handleOpenWordTemplateModal(caseItem, 'export')}
            onQuickChangeRequisitionStatus={handleQuickChangeRequisitionStatus}
            onQuickChangePleaStatus={handleQuickChangePleaStatus}
            onOpenMonthlyProsecutorSummary={(yearMonth) => {
              setMonthlySummaryInitialMonth(yearMonth);
              setActiveTab('monthly_prosecutor');
            }}
            onOpenSubmitToDuty={handleToggleSubmitToDuty}
            onToggleTemporaryDischarge={handleToggleTemporaryDischarge}
            onMarkSeveredCompleted={(canEdit || canComplete) ? handleMarkSeveredCompleted : undefined}
            onCreateSeveredCase={canEdit ? handleCreateSeveredCase : undefined}
            dailyFilingTargets={dailyFilingTargets}
            onSaveDailyFilingTarget={canEdit ? handleSaveDailyFilingTarget : undefined}
            onToast={showToast}
          />
        )}

        {/* Tab 3: Monthly Duty Roster (พิมพ์กรอกตารางเวรชี้ประจำเดือน) */}
        {activeTab === 'duty_roster' && (
          <DutyRosterView
            rosters={dutyRosters}
            activeRosterId={activeDutyRosterId}
            canEdit={canEdit}
            onSelectRoster={(id) => setActiveDutyRosterId(id)}
            onOpenUploadModal={() => {
              setDutyRosterEditTargetId(undefined);
              setIsUploadDutyModalOpen(true);
            }}
            onOpenEditRosterModal={(id) => {
              setDutyRosterEditTargetId(id);
              setIsUploadDutyModalOpen(true);
            }}
            onDeleteRoster={handleDeleteDutyRoster}
            onUpdateDutyRecord={handleUpdateDutyRecord}
            onUseOfficerForNewCase={handleUseOfficerForNewCase}
            onFilterCasesByOfficer={handleFilterCasesByOfficer}
            showToast={showToast}
          />
        )}

        {/* Tab 4: Monthly Prosecutor Filing Summary (ทุกสิ้นเดือน สรุปปริมาณคดีแยกรายอัยการ พร้อมรับสารภาพ/ปฏิเสธ) */}
        {activeTab === 'monthly_prosecutor' && (
          <MonthlyProsecutorSummaryView
            cases={cases}
            dutyRosters={dutyRosters}
            prosecutors={prosecutors}
            initialYearMonth={monthlySummaryInitialMonth}
            canEdit={canEdit}
            canComplete={canComplete}
            onSelectCase={(caseItem) => {
              setSelectedCaseForEdit(caseItem);
              setIsEditCaseOpen(true);
            }}
            onUpdateCase={handleSaveEditedCase}
            onQuickChangePleaStatus={handleQuickChangePleaStatus}
            onOpenAppointmentModal={(caseItem) => setSelectedCaseForAppointment(caseItem)}
            onOpenSubmitToDuty={handleToggleSubmitToDuty}
            onMarkComplete={(caseItem) => setSelectedCaseForComplete(caseItem)}
            onAddNewCaseForDate={(dateStr) => {
              setAddCaseInitialFilingDate(dateStr);
              setIsAddCaseOpen(true);
            }}
            onOpenMonthlyPdfExport={(opts) =>
              setMonthlyPdfExportState({
                isOpen: true,
                yearMonth: opts?.yearMonth,
                prosecutorName: opts?.prosecutorName,
              })
            }
            onOpenWordTemplateExport={(caseItem) => handleOpenWordTemplateModal(caseItem, 'export')}
            onToast={showToast}
          />
        )}

        {/* Tab 5: Monthly Prosecutor Court Hearing Calendar (ปฏิทินเชื่อมโยงฐานข้อมูลอัยการ คุ้มครองสิทธิ • สืบเสาะ • นัดต่างๆ รายเดือน) */}
        {activeTab === 'prosecutor_hearings' && (
          <MonthlyProsecutorHearingScheduleView
            cases={cases}
            dutyRosters={dutyRosters}
            prosecutors={prosecutors}
            initialYearMonth={monthlySummaryInitialMonth}
            canEdit={canEdit}
            canComplete={canComplete}
            onSelectCase={(caseItem) => {
              setSelectedCaseForEdit(caseItem);
              setIsEditCaseOpen(true);
            }}
            onOpenAppointmentModal={(caseItem) => setSelectedCaseForAppointment(caseItem)}
            onOpenSubmitToDuty={handleToggleSubmitToDuty}
            onMarkComplete={(caseItem) => setSelectedCaseForComplete(caseItem)}
            onAddNewCaseForDate={(dateStr) => {
              setAddCaseInitialFilingDate(dateStr);
              setIsAddCaseOpen(true);
            }}
            onOpenWordTemplateExport={(caseItem) => handleOpenWordTemplateModal(caseItem, 'export')}
            onToast={showToast}
          />
        )}

        {/* Tab 6: บัญชีสรุปสำนวนใกล้ครบอุทธรณ์ ≤ 10 วัน ที่ยังไม่กดเสนอเวรชี้ */}
        {activeTab === 'appeal_10day_pending_duty' && (
          <Appeal10DayPendingDutyLedgerView
            cases={cases}
            canEdit={canEdit}
            canComplete={canComplete}
            onOpenSubmitToDuty={handleToggleSubmitToDuty}
            onEditCase={(caseItem) => {
              setSelectedCaseForEdit(caseItem);
              setIsEditCaseOpen(true);
            }}
            onExtendDeadline={(caseItem) => setSelectedCaseForExtend(caseItem)}
            onMarkComplete={(caseItem) => setSelectedCaseForComplete(caseItem)}
            onOpenWordTemplateExport={(caseItem) => handleOpenWordTemplateModal(caseItem, 'export')}
            onToast={showToast}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12 py-5 text-center text-xs text-slate-500">
        <div className="max-w-[1650px] mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-amber-600" />
            <span className="font-semibold text-slate-700">ระบบคุมระยะเวลาอุทธรณ์ 1 เดือน</span>
            <span>(นับแต่วันมีคำพิพากษา ตาม ป.วิ.พ. ม.229 / ป.วิ.อ. ม.198)</span>
          </div>
          <div className="text-slate-400 text-[11px]">
            เชื่อมต่อ Google Sheets และระบบตารางเวรชี้อัยการประจำเดือน • ซิงค์แบบเรียลไทม์
          </div>
        </div>
      </footer>

      {/* Modals */}
      {isAddCaseOpen && (
        <AddCaseModal
          isOpen={isAddCaseOpen}
          onClose={() => {
            setIsAddCaseOpen(false);
            setAddCaseInitialResponsiblePerson(undefined);
            setAddCaseInitialPrefill(undefined);
          }}
          onSave={handleSaveNewCase}
          initialFilingDate={addCaseInitialFilingDate}
          initialResponsiblePerson={addCaseInitialResponsiblePerson}
          initialPrefillCase={addCaseInitialPrefill}
          suggestedDutyOfficer={todayDutyOfficer}
          dutyRosters={dutyRosters}
          hasSheetConnected={!!sheetConfig}
          existingCases={cases}
          prosecutors={prosecutors}
          onSaveProsecutor={(canEdit || canComplete) ? handleSaveProsecutor : undefined}
          onDeleteProsecutor={(canEdit || canComplete) ? handleDeleteProsecutor : undefined}
          onOpenProsecutorDirectory={() => setIsProsecutorDirectoryOpen(true)}
          dailyFilingTargets={dailyFilingTargets}
          onSaveDailyFilingTarget={canEdit ? handleSaveDailyFilingTarget : undefined}
        />
      )}

      {isUploadDutyModalOpen && (
        <DutyRosterEntryModal
          isOpen={isUploadDutyModalOpen}
          onClose={() => {
            setIsUploadDutyModalOpen(false);
            setDutyRosterEditTargetId(undefined);
          }}
          onSuccess={handleRosterUploaded}
          existingRosters={dutyRosters}
          existingCases={cases}
          initialRosterId={dutyRosterEditTargetId}
          showToast={showToast}
        />
      )}

      <CompleteModal
        isOpen={!!selectedCaseForComplete}
        caseItem={selectedCaseForComplete}
        onClose={() => setSelectedCaseForComplete(null)}
        onConfirmComplete={handleConfirmComplete}
        onReopenCase={handleReopenCase}
      />

      <SubmitToDutyModal
        isOpen={!!selectedCaseForSubmitDuty}
        caseItem={selectedCaseForSubmitDuty}
        dutyRosters={dutyRosters}
        existingCases={cases}
        onClose={() => setSelectedCaseForSubmitDuty(null)}
        onConfirmSubmitToDuty={handleConfirmSubmitToDuty}
        onCancelSubmitToDuty={handleCancelSubmitToDuty}
        onToast={showToast}
      />

      <ExtendDeadlineModal
        isOpen={!!selectedCaseForExtend}
        caseItem={selectedCaseForExtend}
        onClose={() => setSelectedCaseForExtend(null)}
        onConfirmExtend={handleConfirmExtend}
        token={token}
        onToast={showToast}
        onOpenCourtPetition={(caseItem, newDeadline, extensionCount) => {
          setSelectedCaseForExtend(null);
          setSelectedCaseForCourtPetition({ caseItem, newDeadline, extensionCount });
        }}
      />

      <CourtPetitionModal
        isOpen={!!selectedCaseForCourtPetition}
        caseItem={selectedCaseForCourtPetition?.caseItem || null}
        defaultNewDeadline={selectedCaseForCourtPetition?.newDeadline}
        defaultExtensionCount={selectedCaseForCourtPetition?.extensionCount}
        token={token}
        onToast={showToast}
        onClose={() => setSelectedCaseForCourtPetition(null)}
      />

      <JudgmentDocModal
        isOpen={!!selectedCaseForJudgmentDoc}
        caseItem={selectedCaseForJudgmentDoc}
        token={token}
        onClose={() => setSelectedCaseForJudgmentDoc(null)}
        onSaveJudgment={handleSaveJudgment}
        onLoginPrompt={handleLogin}
      />

      <EmailAlertModal
        isOpen={!!selectedCaseForEmailAlert}
        caseItem={selectedCaseForEmailAlert}
        currentUserEmail={user?.email || 'naratipsrearj@gmail.com'}
        token={token}
        onClose={() => setSelectedCaseForEmailAlert(null)}
        onLoginPrompt={handleLogin}
        onEmailSentSuccess={(caseItem, recipient) => {
          showToast(`ส่งอีเมลแจ้งเตือนคดีดำ ${caseItem.blackCaseNo} ไปยัง ${recipient} สำเร็จแล้ว`);
        }}
      />

      <CourtAppointmentModal
        isOpen={!!selectedCaseForAppointment}
        caseItem={selectedCaseForAppointment}
        onClose={() => setSelectedCaseForAppointment(null)}
        onSaveAppointment={handleSaveAppointment}
      />

      {/* Case Detail Modal (ดูรายละเอียดสำนวนคดีจากหน้าแจ้งเตือนต่างๆ) */}
      <CaseDetailModal
        isOpen={!!activeCaseForDetail}
        caseItem={activeCaseForDetail}
        allCases={cases}
        onClose={() => setSelectedCaseForDetail(null)}
        onSelectLinkedCase={(linkedCase) => setSelectedCaseForDetail(linkedCase)}
        canEdit={canEdit}
        canComplete={canComplete}
        onEditCase={(caseItem) => {
          setSelectedCaseForEdit(caseItem);
          setIsEditCaseOpen(true);
        }}
        onMarkComplete={(caseItem) => setSelectedCaseForComplete(caseItem)}
        onExtendDeadline={(caseItem) => setSelectedCaseForExtend(caseItem)}
        onRecordJudgment={(caseItem) => {
          setSelectedCaseForRecordJudgment(caseItem);
          setIsRecordJudgmentOpen(true);
        }}
        onOpenRecheck={handleOpenCaseRecheck}
        onOpenRevisions={handleOpenRevisions}
        onOpenWordTemplateExport={(caseItem) => handleOpenWordTemplateModal(caseItem, 'export')}
      />

      {/* Edit Case Modal (สำหรับแก้ไขเพื่อเพิ่มเติมข้อมูลหรือแก้ไขข้อมูลที่กรอกไปแล้ว) */}
      <EditCaseModal
        isOpen={isEditCaseOpen && !!selectedCaseForEdit}
        caseItem={selectedCaseForEdit}
        readOnly={!canEdit}
        onClose={() => {
          setIsEditCaseOpen(false);
          setSelectedCaseForEdit(null);
        }}
        onSave={handleSaveEditedCase}
        onOpenCourtPetition={(caseItem: AppealCase, newDeadline?: string, extensionCount?: number) => {
          setIsEditCaseOpen(false);
          setSelectedCaseForEdit(null);
          setSelectedCaseForCourtPetition({ caseItem, newDeadline, extensionCount });
        }}
        onOpenWordTemplateExport={(caseItem: AppealCase) => {
          setIsEditCaseOpen(false);
          setSelectedCaseForEdit(null);
          handleOpenWordTemplateModal(caseItem, 'export');
        }}
        suggestedDutyOfficer={todayDutyOfficer}
        dutyRosters={dutyRosters}
        existingCases={cases}
        onOpenRevisions={handleOpenRevisions}
        prosecutors={prosecutors}
        onSaveProsecutor={(canEdit || canComplete) ? handleSaveProsecutor : undefined}
        onDeleteProsecutor={(canEdit || canComplete) ? handleDeleteProsecutor : undefined}
        onOpenProsecutorDirectory={() => setIsProsecutorDirectoryOpen(true)}
      />

      {/* Record Judgment Modal (สำหรับบันทึกคำพิพากษาและเริ่มคุมอุทธรณ์ 1 เดือนเมื่อศาลตัดสิน) */}
      <RecordJudgmentModal
        isOpen={isRecordJudgmentOpen && !!selectedCaseForRecordJudgment}
        caseItem={selectedCaseForRecordJudgment}
        existingCases={cases}
        onClose={() => {
          setIsRecordJudgmentOpen(false);
          setSelectedCaseForRecordJudgment(null);
        }}
        onSaveJudgmentDate={handleSaveJudgmentDate}
        onClearJudgment={handleClearJudgment}
        onOpenFullRecheckModal={(c) => handleOpenCaseRecheck(c)}
        onOpenCourtPetition={(caseItem, newDeadline, extensionCount) => {
          setIsRecordJudgmentOpen(false);
          setSelectedCaseForRecordJudgment(null);
          setSelectedCaseForCourtPetition({ caseItem, newDeadline, extensionCount });
        }}
      />

      {/* Judgment Recheck Modal (ตรวจทานเทียบเคียงข้อความคำพิพากษากับภาพถ่าย/แคปหน้าจอต้นฉบับ แบบแบ่ง 2 ฝั่ง) */}
      <JudgmentRecheckModal
        isOpen={isRecheckModalOpen && !!recheckTarget}
        target={recheckTarget}
        onClose={() => {
          setIsRecheckModalOpen(false);
          setRecheckTarget(null);
        }}
        token={token}
        onSaveCaseRecheck={handleSaveCaseRecheck}
        onSaveFollowUpRecheck={handleSaveFollowUpRecheck}
        onLoginPrompt={handleLogin}
      />

      {/* User Permissions Management Modal (Admin only) */}
      <UserPermissionsModal
        isOpen={isPermissionsModalOpen}
        onClose={() => setIsPermissionsModalOpen(false)}
        settings={projectSettings}
        requests={permissionRequests}
        onApproveRequest={handleApproveRequest}
        onRejectRequest={handleRejectRequest}
        onAddEditor={handleAddEditor}
        onRemoveEditor={handleRemoveEditor}
        onAddAppealOfficer={handleAddAppealOfficer}
        onRemoveAppealOfficer={handleRemoveAppealOfficer}
        onUpdateAdminPin={handleUpdateAdminPin}
        onDownloadBackup={userRole === 'admin' ? handleDownloadJsonBackup : undefined}
        onOpenBackupViewer={() => setIsBackupViewerOpen(true)}
        backupCounts={{ cases: cases.length, dutyRosters: dutyRosters.length, followUps: followUps.length }}
        isProcessing={isProcessingPermissions}
      />

      {/* JSON Backup Viewer Modal */}
      <BackupViewerModal
        isOpen={isBackupViewerOpen}
        onClose={() => setIsBackupViewerOpen(false)}
        currentCases={cases}
        currentDutyRosters={dutyRosters}
        currentFollowUps={followUps}
        userEmail={user?.email || (isPinAdmin ? 'Admin (PIN)' : undefined)}
        onToast={showToast}
      />

      {/* Activity Log (ประวัติการทำงาน) Modal - เข้าดูได้เฉพาะแอดมินเท่านั้น */}
      {userRole === 'admin' && (
        <ActivityLogModal
          isOpen={isActivityLogOpen}
          onClose={() => setIsActivityLogOpen(false)}
          logs={activityLogs}
          initialCaseFilter={activityLogCaseFilter}
          onSelectCase={(caseNumber) => {
            setGlobalVoiceQuery(caseNumber);
            setActiveTab('all');
          }}
          onRefresh={() => {
            showToast('รีเฟรชประวัติกิจกรรมเรียบร้อย');
          }}
        />
      )}

      {/* Case Revision History & Rollback Modal (ระบบย้อนกลับข้อมูลที่กรอกไปแล้วและกู้คืนสำนวน) */}
      <CaseRevisionHistoryModal
        isOpen={isRevisionModalOpen}
        onClose={() => {
          setIsRevisionModalOpen(false);
          setRevisionFilterCaseId(undefined);
          setRevisionFilterBlackNo(undefined);
        }}
        revisions={revisions}
        deletedCases={deletedCases}
        initialCaseId={revisionFilterCaseId}
        initialBlackCaseNo={revisionFilterBlackNo}
        canRevert={canEdit}
        onRevertToRevision={handleRevertToRevision}
        onRestoreDeletedCase={handleRestoreDeletedCase}
        onRefresh={() => {
          setRevisions(getSavedRevisions());
          setDeletedCases(getDeletedCases());
          showToast('รีเฟรชประวัติการย้อนหลังเรียบร้อย');
        }}
      />

      {/* Admin PIN Login Modal (Quick Unlock for Viewers or Guests) */}
      <AdminLoginModal
        isOpen={isAdminPinModalOpen}
        onClose={() => setIsAdminPinModalOpen(false)}
        onSuccess={handlePinLogin}
        adminPin={projectSettings.adminPin || DEFAULT_ADMIN_PIN}
      />

      {/* Request Edit Permission Modal (Viewers) */}
      {user && (
        <RequestEditModal
          isOpen={isRequestEditModalOpen}
          onClose={() => setIsRequestEditModalOpen(false)}
          user={user}
          onRequest={handleRequestEdit}
          existingRequestStatus={
            permissionRequests.find(
              (r) => r.email.toLowerCase() === (user.email || '').toLowerCase()
            )?.status || null
          }
        />
      )}

      <SpreadsheetModal
        isOpen={isSheetModalOpen}
        onClose={() => setIsSheetModalOpen(false)}
        token={token}
        currentConfig={sheetConfig}
        onConnectSpreadsheet={(cfg) => {
          setSheetConfig(cfg);
          showToast(`เชื่อมต่อ Google Sheets: "${cfg.spreadsheetTitle}" เรียบร้อยแล้ว`);
          handleSyncWithSheet();
        }}
        onDisconnectSpreadsheet={() => {
          setSheetConfig(null);
          showToast('ยกเลิกการเชื่อมต่อ Google Sheets เรียบร้อย');
        }}
        onLoginPrompt={handleLogin}
      />

      <WordTemplateModal
        isOpen={wordTemplateModalState.isOpen}
        onClose={() => setWordTemplateModalState({ isOpen: false })}
        templates={wordTemplates}
        cases={cases}
        initialCaseItem={wordTemplateModalState.caseItem || null}
        initialTab={wordTemplateModalState.initialTab || 'export'}
        canManageTemplates={canEdit}
        uploaderName={
          isPinAdmin
            ? 'ผู้ดูแลระบบ (Admin PIN)'
            : user?.displayName || user?.email || 'ผู้ใช้งาน'
        }
        onSaveTemplate={handleSaveWordTemplate}
        onDeleteTemplate={handleDeleteWordTemplate}
        prosecutors={prosecutors}
        canManageProsecutors={canEdit || canComplete}
        onSaveProsecutor={handleSaveProsecutor}
        onDeleteProsecutor={handleDeleteProsecutor}
        onOpenProsecutorDirectory={() => setIsProsecutorDirectoryOpen(true)}
        legalOfficers={legalOfficers}
        canManageLegalOfficers={canEdit || canComplete}
        onSaveLegalOfficer={handleSaveLegalOfficer}
        onDeleteLegalOfficer={handleDeleteLegalOfficer}
        onOpenLegalOfficerDirectory={() => setIsLegalOfficerDirectoryOpen(true)}
        onToast={showToast}
      />

      <ProsecutorDirectoryModal
        isOpen={isProsecutorDirectoryOpen}
        onClose={() => setIsProsecutorDirectoryOpen(false)}
        prosecutors={prosecutors}
        cases={cases}
        dutyRosters={dutyRosters}
        canManage={canEdit || canComplete}
        onSaveProsecutor={handleSaveProsecutor}
        onDeleteProsecutor={handleDeleteProsecutor}
        onToast={showToast}
      />

      <LegalOfficerDirectoryModal
        isOpen={isLegalOfficerDirectoryOpen}
        onClose={() => setIsLegalOfficerDirectoryOpen(false)}
        legalOfficers={legalOfficers}
        dutyRosters={dutyRosters}
        canManage={canEdit || canComplete}
        onSaveLegalOfficer={handleSaveLegalOfficer}
        onDeleteLegalOfficer={handleDeleteLegalOfficer}
        onToast={showToast}
      />

      <ConfirmationDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmText={confirmDialog.confirmText}
        isDestructive={confirmDialog.isDestructive}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
      />

      <FirebaseRulesGuideModal
        isOpen={isRulesGuideOpen}
        onClose={() => setIsRulesGuideOpen(false)}
        projectId={FIREBASE_PROJECT_ID}
        onRetryConnection={checkConnection}
      />

      <MonthlyPdfExportModal
        isOpen={monthlyPdfExportState.isOpen}
        onClose={() => setMonthlyPdfExportState({ isOpen: false })}
        cases={cases}
        prosecutors={prosecutors}
        initialYearMonth={monthlyPdfExportState.yearMonth}
        initialProsecutor={monthlyPdfExportState.prosecutorName}
        onToast={showToast}
      />
      <OfflineIndicator />
    </div>
  );
}
