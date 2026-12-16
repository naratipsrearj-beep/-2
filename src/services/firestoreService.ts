import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  onSnapshot,
  deleteDoc,
  writeBatch,
  getDocFromServer,
  deleteField,
  runTransaction,
  query,
  limit
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { AppealCase, MonthlyDutyRoster, DailyJudgmentFollowUp, ActivityLog, WordTemplate, ProsecutorProfile, LegalOfficerProfile, DailyFilingTarget } from '../types/appeal';
import { isSampleCaseId } from './storageService';
import { auth } from './auth';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Initialize Firebase App & Firestore singleton
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const customDbId =
  firebaseConfig.firestoreDatabaseId &&
  firebaseConfig.firestoreDatabaseId !== '(default)' &&
  firebaseConfig.firestoreDatabaseId.trim() !== ''
    ? firebaseConfig.firestoreDatabaseId
    : undefined;
export const db = customDbId ? getFirestore(app, customDbId) : getFirestore(app);

export const ADMIN_EMAIL = 'naratipsrearj@gmail.com';
export const DEFAULT_ADMIN_PIN = '951753';
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

/**
 * Test real-time connection status to Firestore (single lightweight doc read to preserve quota)
 */
export async function testConnectionStatus(): Promise<{
  success: boolean;
  error?: string;
  code?: string;
  projectId: string;
}> {
  try {
    await getDocFromServer(doc(db, 'settings', 'permissions'));
    return { success: true, projectId: firebaseConfig.projectId };
  } catch (err: any) {
    console.warn('testConnectionStatus error:', err);
    return {
      success: false,
      code: err.code || 'unknown',
      error: err.message || String(err),
      projectId: firebaseConfig.projectId,
    };
  }
}

export type UserRole = 'admin' | 'editor' | 'appeal_officer' | 'viewer';

export interface ProjectSettings {
  adminEmail: string;
  allowedEditors: string[];
  allowedAppealOfficers?: string[]; // เจ้าหน้าที่คุมอุทธรณ์: ดูสำนวนได้ และกดได้แค่เสร็จสิ้นเท่านั้น
  adminPin?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PermissionRequest {
  id: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  requestedAt: string;
  requestedRole?: 'editor' | 'appeal_officer';
  status: 'pending' | 'approved' | 'rejected';
  note?: string;
}

// Default settings
export const DEFAULT_SETTINGS: ProjectSettings = {
  adminEmail: ADMIN_EMAIL,
  allowedEditors: [],
  allowedAppealOfficers: [],
  adminPin: DEFAULT_ADMIN_PIN,
  updatedAt: new Date().toISOString(),
};

/**
 * Validate connection on boot as mandated by Firebase skill
 */
export async function testFirestoreConnection() {
  try {
    await getDocFromServer(doc(db, 'settings', 'permissions'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration or network connection.');
    }
  }
}

/**
 * Check user role
 */
export const APPEAL_OFFICER_PIN = '000111';

export function getUserRole(
  email: string | null | undefined,
  settings: ProjectSettings = DEFAULT_SETTINGS,
  isPinAdmin?: boolean,
  isPinAppealOfficer?: boolean
): UserRole {
  if (isPinAdmin) {
    return 'admin';
  }
  if (isPinAppealOfficer) {
    return 'appeal_officer';
  }
  if (!email) return 'viewer';
  const cleanEmail = email.toLowerCase().trim();

  // Project Owner / Main Admin
  if (cleanEmail === ADMIN_EMAIL.toLowerCase()) {
    return 'admin';
  }

  // Allowed editors list authorized by Admin
  const isAllowedEditor = (settings.allowedEditors || []).some(
    (e) => e.toLowerCase().trim() === cleanEmail
  );
  if (isAllowedEditor) {
    return 'editor';
  }

  // Allowed appeal officers list authorized by Admin (ดูสำนวนได้ และกดได้แค่เสร็จสิ้นเท่านั้น)
  const isAllowedAppealOfficer = (settings.allowedAppealOfficers || []).some(
    (e) => e.toLowerCase().trim() === cleanEmail
  );
  if (isAllowedAppealOfficer) {
    return 'appeal_officer';
  }

  return 'viewer';
}

export async function updateAdminPin(
  newPin: string,
  currentSettings: ProjectSettings,
  updatedBy: string = 'admin'
) {
  const settingsRef = doc(db, 'settings', 'permissions');
  const cleanPin = (newPin || DEFAULT_ADMIN_PIN).trim();
  const updated: ProjectSettings = {
    ...currentSettings,
    adminPin: cleanPin,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };
  await setDoc(settingsRef, updated, { merge: true });
  return updated;
}

/**
 * สิทธิ์แก้ไขข้อมูลทั้งหมด (เพิ่ม, ลบ, แก้ไข, กรอกคำพิพากษา, ขยายเวลา)
 */
export function canUserEdit(role: UserRole): boolean {
  return role === 'admin' || role === 'editor';
}

/**
 * สิทธิ์กดเสร็จสิ้นสำนวน (แอดมิน, ผู้มีสิทธิ์แก้ไข, และเจ้าหน้าที่คุมอุทธรณ์)
 */
export function canUserComplete(role: UserRole): boolean {
  return role === 'admin' || role === 'editor' || role === 'appeal_officer';
}

/**
 * ตรวจสอบว่าเป็นเจ้าหน้าที่คุมอุทธรณ์ (ดูสำนวนได้ และกดได้แค่เสร็จสิ้นเท่านั้น)
 */
export function isAppealOfficer(role: UserRole): boolean {
  return role === 'appeal_officer';
}

/**
 * Real-time subscription to cases collection
 */
export function subscribeToCases(
  onData: (cases: AppealCase[]) => void,
  onError?: (err: Error) => void
) {
  const casesCol = collection(db, 'cases');
  return onSnapshot(
    casesCol,
    (snapshot) => {
      const casesList: AppealCase[] = [];
      const sampleIdsToRemove: string[] = [];
      snapshot.forEach((d) => {
        if (isSampleCaseId(d.id)) {
          sampleIdsToRemove.push(d.id);
          return;
        }
        const data = d.data();
        casesList.push({
          id: d.id,
          ...data,
        } as AppealCase);
      });
      if (sampleIdsToRemove.length > 0) {
        sampleIdsToRemove.forEach((sampleId) => {
          deleteDoc(doc(db, 'cases', sampleId)).catch((e) =>
            console.warn('Auto-cleanup sample case error:', sampleId, e)
          );
        });
      }
      // Sort descending by filingDate or createdAt
      casesList.sort((a, b) => {
        const dateA = a.filingDate || a.createdAt || '';
        const dateB = b.filingDate || b.createdAt || '';
        return dateB.localeCompare(dateA);
      });
      onData(casesList);
    },
    (err) => {
      console.warn('Firestore cases snapshot error:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Real-time subscription to monthly duty rosters
 */
export function subscribeToDutyRosters(
  onData: (rosters: MonthlyDutyRoster[]) => void,
  onError?: (err: Error) => void
) {
  const rostersCol = collection(db, 'duty_rosters');
  return onSnapshot(
    rostersCol,
    (snapshot) => {
      const list: MonthlyDutyRoster[] = [];
      snapshot.forEach((d) => {
        list.push({
          id: d.id,
          ...d.data(),
        } as MonthlyDutyRoster);
      });
      // Sort descending by monthYear
      list.sort((a, b) => b.monthYear.localeCompare(a.monthYear));
      onData(list);
    },
    (err) => {
      console.warn('Firestore duty rosters snapshot error:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Real-time subscription to project permissions settings
 */
export function subscribeToProjectSettings(
  onData: (settings: ProjectSettings) => void,
  onError?: (err: Error) => void
) {
  const settingsDocRef = doc(db, 'settings', 'permissions');
  return onSnapshot(
    settingsDocRef,
    (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as ProjectSettings;
        onData({
          adminEmail: data.adminEmail || ADMIN_EMAIL,
          allowedEditors: data.allowedEditors || [],
          allowedAppealOfficers: data.allowedAppealOfficers || [],
          adminPin: data.adminPin || DEFAULT_ADMIN_PIN,
          updatedAt: data.updatedAt,
          updatedBy: data.updatedBy,
        });
      } else {
        onData(DEFAULT_SETTINGS);
      }
    },
    (err) => {
      console.warn('Firestore settings snapshot error:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Real-time subscription to activity logs collection (ประวัติการทำงาน)
 */
export function subscribeToActivityLogs(
  onData: (logs: ActivityLog[]) => void,
  onError?: (err: Error) => void
) {
  const logsCol = collection(db, 'activity_logs');
  return onSnapshot(
    logsCol,
    (snapshot) => {
      const list: ActivityLog[] = [];
      snapshot.forEach((d) => {
        list.push({
          id: d.id,
          ...d.data(),
        } as ActivityLog);
      });
      // Sort descending by timestamp (latest first)
      list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
      onData(list);
    },
    (err) => {
      console.warn('Firestore activity logs snapshot error:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Save activity log to Firestore
 */
export async function saveActivityLogToFirestore(log: ActivityLog): Promise<void> {
  const docRef = doc(db, 'activity_logs', log.id);
  const cleanData = JSON.parse(JSON.stringify(log));
  await setDoc(docRef, cleanData, { merge: true });
}

/**
 * Record a critical activity in Firestore
 */
export async function recordCriticalActivity(
  action: Omit<ActivityLog, 'id' | 'timestamp'> & { id?: string; timestamp?: string }
): Promise<ActivityLog> {
  const newLog: ActivityLog = {
    id: action.id || `act_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
    timestamp: action.timestamp || new Date().toISOString(),
    ...action,
  };

  try {
    await saveActivityLogToFirestore(newLog);
  } catch (err) {
    console.warn('Failed to save activity log to Firestore:', err);
  }

  return newLog;
}

/**
 * Helper to prepare case data for Firestore with proper deleteField() for cleared/deleted fields
 */
function prepareCaseDataForFirestore(caseItem: AppealCase): Record<string, any> {
  const cleanData: Record<string, any> = JSON.parse(JSON.stringify(caseItem));

  // Explicitly delete optional fields in Firestore when they are empty or undefined
  if (!caseItem.redCaseNo || !caseItem.redCaseNo.trim()) {
    cleanData.redCaseNo = deleteField();
  }
  if (!caseItem.judgmentDate) {
    cleanData.judgmentDate = deleteField();
  }
  if (!caseItem.judgmentOutcome) {
    cleanData.judgmentOutcome = deleteField();
  }
  if (!caseItem.fullJudgmentText) {
    cleanData.fullJudgmentText = deleteField();
  }
  if (!caseItem.appealDeadline) {
    cleanData.appealDeadline = deleteField();
  }
  if (!caseItem.extendedDeadline) {
    cleanData.extendedDeadline = deleteField();
  }
  if (!caseItem.extensionCount) {
    cleanData.extensionCount = deleteField();
  }
  if (!caseItem.receivedNumberS1) {
    cleanData.receivedNumberS1 = deleteField();
  }
  if (!caseItem.filingNumberS4) {
    cleanData.filingNumberS4 = deleteField();
  }
  if (!caseItem.prosecutorName) {
    cleanData.prosecutorName = deleteField();
  }
  if (!caseItem.submittedToDutyOfficer) {
    cleanData.submittedToDutyOfficer = deleteField();
  }
  if (!caseItem.appointmentDate) {
    cleanData.appointmentDate = deleteField();
  }
  if (!caseItem.appointmentType || caseItem.appointmentType === 'none') {
    cleanData.appointmentType = deleteField();
    cleanData.appointmentTypeName = deleteField();
  }
  if (!caseItem.appointmentTime) {
    cleanData.appointmentTime = deleteField();
  }
  if (!caseItem.appointmentCourtRoom) {
    cleanData.appointmentCourtRoom = deleteField();
  }
  if (!caseItem.appointmentNotes) {
    cleanData.appointmentNotes = deleteField();
  }
  if (!caseItem.subsequentAppointments || caseItem.subsequentAppointments.length === 0) {
    cleanData.subsequentAppointments = deleteField();
  }
  if (!caseItem.judgmentPhotoUrl) {
    cleanData.judgmentPhotoUrl = deleteField();
  }
  if (!caseItem.judgmentPhotoName) {
    cleanData.judgmentPhotoName = deleteField();
  }
  if (!caseItem.judgmentVerifiedBy) {
    cleanData.judgmentVerifiedBy = deleteField();
  }
  if (!caseItem.judgmentRecheckNotes) {
    cleanData.judgmentRecheckNotes = deleteField();
  }
  if (!caseItem.severedFromCaseId) {
    cleanData.severedFromCaseId = deleteField();
  }
  if (!caseItem.originalBlackCaseNo) {
    cleanData.originalBlackCaseNo = deleteField();
  }
  if (!caseItem.originalRedCaseNo) {
    cleanData.originalRedCaseNo = deleteField();
  }
  if (!caseItem.originalReceivedNumberS1) {
    cleanData.originalReceivedNumberS1 = deleteField();
  }
  if (!caseItem.originalFilingNumberS4) {
    cleanData.originalFilingNumberS4 = deleteField();
  }
  if (!caseItem.severedOrderDate) {
    cleanData.severedOrderDate = deleteField();
  }
  if (!caseItem.severedDeadlineDate) {
    cleanData.severedDeadlineDate = deleteField();
  }
  if (!caseItem.severedNotes) {
    cleanData.severedNotes = deleteField();
  }
  if (!caseItem.severedNewBlackCaseNo) {
    cleanData.severedNewBlackCaseNo = deleteField();
  }
  if (!caseItem.temporaryDischargeDate) {
    cleanData.temporaryDischargeDate = deleteField();
  }
  if (!caseItem.arrestWarrantNo) {
    cleanData.arrestWarrantNo = deleteField();
  }
  if (!caseItem.arrestWarrantDate) {
    cleanData.arrestWarrantDate = deleteField();
  }
  if (!caseItem.recapturedDate) {
    cleanData.recapturedDate = deleteField();
  }
  if (!caseItem.temporaryDischargeNotes) {
    cleanData.temporaryDischargeNotes = deleteField();
  }
  if (!caseItem.completedDate) {
    cleanData.completedDate = deleteField();
  }
  if (!caseItem.completionReason) {
    cleanData.completionReason = deleteField();
  }
  if (!caseItem.submittedToDutyDate) {
    cleanData.submittedToDutyDate = deleteField();
  }
  if (!caseItem.submittedToDutyNotes) {
    cleanData.submittedToDutyNotes = deleteField();
  }
  if (!caseItem.noAppealConfirmedAt) {
    cleanData.noAppealConfirmedAt = deleteField();
  }
  if (!caseItem.defendantPlea) {
    cleanData.defendantPlea = deleteField();
  }
  if (!caseItem.requisitionDate) {
    cleanData.requisitionDate = deleteField();
  }
  if (!caseItem.requisitionNotes) {
    cleanData.requisitionNotes = deleteField();
  }
  if (!caseItem.notes) {
    cleanData.notes = deleteField();
  }

  // Firestore per-document limit is 1 MiB (1,048,576 bytes). Ensure base64 string does not exceed safe margin
  if (cleanData.judgmentPhotoUrl && typeof cleanData.judgmentPhotoUrl === 'string' && cleanData.judgmentPhotoUrl.length > 850000) {
    console.warn('judgmentPhotoUrl is larger than 850KB, omitting from Firestore doc to avoid rejection');
    cleanData.judgmentPhotoUrl = deleteField();
  }

  return cleanData;
}

/**
 * Save or update case in Firestore
 */
export async function saveCaseToFirestore(caseItem: AppealCase): Promise<void> {
  if (isSampleCaseId(caseItem.id)) return;
  const docRef = doc(db, 'cases', caseItem.id);
  const cleanData = prepareCaseDataForFirestore(caseItem);
  await setDoc(docRef, cleanData, { merge: true });
}

/**
 * Batch save cases in safe 400-doc chunks (Firestore limit is 500 ops/batch)
 */
export async function saveCasesBatchToFirestore(cases: AppealCase[]): Promise<void> {
  const realCases = cases.filter((c) => c && !isSampleCaseId(c.id));
  const CHUNK_SIZE = 400;
  for (let i = 0; i < realCases.length; i += CHUNK_SIZE) {
    const chunk = realCases.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((c) => {
      const docRef = doc(db, 'cases', c.id);
      const cleanData = prepareCaseDataForFirestore(c);
      batch.set(docRef, cleanData, { merge: true });
    });
    await batch.commit();
  }
}

/**
 * Upload all local cases, rosters, and follow-ups to Firestore
 */
export async function uploadAllLocalDataToFirestore(
  cases: AppealCase[],
  dutyRosters: MonthlyDutyRoster[],
  followUps: DailyJudgmentFollowUp[]
): Promise<{ casesCount: number; rostersCount: number; followUpsCount: number }> {
  const realCases = cases.filter((c) => c && !isSampleCaseId(c.id));
  if (realCases.length > 0) {
    await saveCasesBatchToFirestore(realCases);
  }
  for (const r of dutyRosters) {
    await saveDutyRosterToFirestore(r);
  }
  for (const f of followUps) {
    await saveFollowUpToFirestore(f);
  }
  return {
    casesCount: realCases.length,
    rostersCount: dutyRosters.length,
    followUpsCount: followUps.length,
  };
}

/**
 * Delete case from Firestore
 */
export async function deleteCaseFromFirestore(caseId: string): Promise<void> {
  const docRef = doc(db, 'cases', caseId);
  await deleteDoc(docRef);
}

/**
 * Save monthly duty roster in Firestore
 */
export async function saveDutyRosterToFirestore(roster: MonthlyDutyRoster): Promise<void> {
  const docRef = doc(db, 'duty_rosters', roster.id);
  const cleanData = JSON.parse(JSON.stringify(roster));
  await setDoc(docRef, cleanData, { merge: true });
}

/**
 * Delete monthly duty roster from Firestore
 */
export async function deleteDutyRosterFromFirestore(rosterId: string): Promise<void> {
  const docRef = doc(db, 'duty_rosters', rosterId);
  await deleteDoc(docRef);
}

/**
 * Update project settings (Admin only)
 */
export async function updateProjectSettingsInFirestore(
  settings: ProjectSettings,
  userEmail: string
): Promise<void> {
  const docRef = doc(db, 'settings', 'permissions');
  await setDoc(
    docRef,
    {
      ...settings,
      adminEmail: ADMIN_EMAIL,
      updatedAt: new Date().toISOString(),
      updatedBy: userEmail,
    },
    { merge: true }
  );
}

/**
 * Real-time subscription to daily judgment follow-ups
 */
export function subscribeToFollowUps(
  onData: (followUps: DailyJudgmentFollowUp[]) => void,
  onError?: (err: Error) => void
) {
  const followUpsCol = collection(db, 'follow_ups');
  return onSnapshot(
    followUpsCol,
    (snapshot) => {
      const list: DailyJudgmentFollowUp[] = [];
      snapshot.forEach((d) => {
        list.push({
          id: d.id,
          ...d.data(),
        } as DailyJudgmentFollowUp);
      });
      list.sort((a, b) => b.followUpDate.localeCompare(a.followUpDate));
      onData(list);
    },
    (err) => {
      console.warn('Firestore follow_ups snapshot error:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Save or update daily follow-up in Firestore
 */
export async function saveFollowUpToFirestore(followUp: DailyJudgmentFollowUp): Promise<void> {
  const docRef = doc(db, 'follow_ups', followUp.id);
  const cleanData = JSON.parse(JSON.stringify(followUp));
  await setDoc(docRef, cleanData, { merge: true });
}

/**
 * Delete follow-up from Firestore
 */
export async function deleteFollowUpFromFirestore(followUpId: string): Promise<void> {
  const docRef = doc(db, 'follow_ups', followUpId);
  await deleteDoc(docRef);
}

/**
 * Real-time subscription to permission requests
 */
export function subscribeToPermissionRequests(
  onData: (requests: PermissionRequest[]) => void,
  onError?: (err: Error) => void
) {
  const requestsCol = collection(db, 'permission_requests');
  return onSnapshot(
    requestsCol,
    (snapshot) => {
      const list: PermissionRequest[] = [];
      snapshot.forEach((d) => {
        list.push({
          id: d.id,
          ...d.data(),
        } as PermissionRequest);
      });
      list.sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
      onData(list);
    },
    (err) => {
      console.warn('Firestore permission requests snapshot error:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Request edit permission from admin
 */
export async function requestEditPermission(
  user: { email: string; displayName?: string | null; photoURL?: string | null },
  note?: string,
  requestedRole: 'editor' | 'appeal_officer' = 'editor'
): Promise<void> {
  const cleanEmail = user.email.toLowerCase().trim();
  // Safe document ID using encoded email
  const docId = `req_${cleanEmail.replace(/[^a-zA-Z0-9]/g, '_')}`;
  const docRef = doc(db, 'permission_requests', docId);
  const payload: PermissionRequest = {
    id: docId,
    email: cleanEmail,
    displayName: user.displayName || cleanEmail.split('@')[0],
    photoURL: user.photoURL || undefined,
    requestedAt: new Date().toISOString(),
    requestedRole,
    status: 'pending',
    note: note || (requestedRole === 'appeal_officer'
      ? 'ขอสิทธิ์เจ้าหน้าที่คุมอุทธรณ์ (ดูสำนวนและกดเสร็จสิ้นสำนวน)'
      : 'ขอสิทธิ์เพื่อร่วมแก้ไขและบันทึกข้อมูลสำนวนคดี'),
  };
  const cleanData = JSON.parse(JSON.stringify(payload));
  await setDoc(docRef, cleanData, { merge: true });
}

/**
 * Approve permission request and add user to allowedEditors or allowedAppealOfficers
 */
export async function approveEditPermission(
  requestId: string,
  userEmail: string,
  currentSettings: ProjectSettings,
  adminEmail: string,
  targetRole: 'editor' | 'appeal_officer' = 'editor'
): Promise<void> {
  const cleanEmail = userEmail.toLowerCase().trim();
  const currentEditors = currentSettings.allowedEditors || [];
  const currentOfficers = currentSettings.allowedAppealOfficers || [];

  let updatedEditors = [...currentEditors];
  let updatedOfficers = [...currentOfficers];

  if (targetRole === 'appeal_officer') {
    if (!updatedOfficers.some((e) => e.toLowerCase().trim() === cleanEmail)) {
      updatedOfficers.push(cleanEmail);
    }
    // หากเคยอยู่ใน editors ให้เอาออก
    updatedEditors = updatedEditors.filter((e) => e.toLowerCase().trim() !== cleanEmail);
  } else {
    if (!updatedEditors.some((e) => e.toLowerCase().trim() === cleanEmail)) {
      updatedEditors.push(cleanEmail);
    }
    // หากเคยอยู่ใน officers ให้เอาออก
    updatedOfficers = updatedOfficers.filter((e) => e.toLowerCase().trim() !== cleanEmail);
  }

  await updateProjectSettingsInFirestore(
    {
      ...currentSettings,
      allowedEditors: updatedEditors,
      allowedAppealOfficers: updatedOfficers,
    },
    adminEmail
  );

  // Update request doc status
  const reqDocRef = doc(db, 'permission_requests', requestId);
  await setDoc(reqDocRef, { status: 'approved', approvedRole: targetRole }, { merge: true });
}

/**
 * Reject permission request
 */
export async function rejectEditPermission(
  requestId: string
): Promise<void> {
  const reqDocRef = doc(db, 'permission_requests', requestId);
  await setDoc(reqDocRef, { status: 'rejected' }, { merge: true });
}

/**
 * Directly add email to allowed editors
 */
export async function addAllowedEditor(
  email: string,
  currentSettings: ProjectSettings,
  adminEmail: string
): Promise<void> {
  const cleanEmail = email.toLowerCase().trim();
  const currentEditors = currentSettings.allowedEditors || [];
  const currentOfficers = currentSettings.allowedAppealOfficers || [];

  if (!currentEditors.some((e) => e.toLowerCase().trim() === cleanEmail)) {
    const updatedEditors = [...currentEditors, cleanEmail];
    // ถ้าเคยเป็น officer ให้อัปเกรดเป็น editor
    const updatedOfficers = currentOfficers.filter((e) => e.toLowerCase().trim() !== cleanEmail);
    await updateProjectSettingsInFirestore(
      {
        ...currentSettings,
        allowedEditors: updatedEditors,
        allowedAppealOfficers: updatedOfficers,
      },
      adminEmail
    );
  }
}

/**
 * Remove email from allowed editors
 */
export async function removeAllowedEditor(
  email: string,
  currentSettings: ProjectSettings,
  adminEmail: string
): Promise<void> {
  const cleanEmail = email.toLowerCase().trim();
  const currentEditors = currentSettings.allowedEditors || [];
  const updatedEditors = currentEditors.filter(
    (e) => e.toLowerCase().trim() !== cleanEmail
  );
  await updateProjectSettingsInFirestore(
    {
      ...currentSettings,
      allowedEditors: updatedEditors,
    },
    adminEmail
  );
}

/**
 * Directly add email to allowed appeal officers (เจ้าหน้าที่คุมอุทธรณ์: ดูสำนวนได้ และกดเสร็จสิ้นได้เท่านั้น)
 */
export async function addAllowedAppealOfficer(
  email: string,
  currentSettings: ProjectSettings,
  adminEmail: string
): Promise<void> {
  const cleanEmail = email.toLowerCase().trim();
  const currentOfficers = currentSettings.allowedAppealOfficers || [];
  const currentEditors = currentSettings.allowedEditors || [];

  if (!currentOfficers.some((e) => e.toLowerCase().trim() === cleanEmail)) {
    const updatedOfficers = [...currentOfficers, cleanEmail];
    // ถ้าเคยอยู่ใน editors ให้เอาออก
    const updatedEditors = currentEditors.filter((e) => e.toLowerCase().trim() !== cleanEmail);
    await updateProjectSettingsInFirestore(
      {
        ...currentSettings,
        allowedEditors: updatedEditors,
        allowedAppealOfficers: updatedOfficers,
      },
      adminEmail
    );
  }
}

/**
 * Remove email from allowed appeal officers
 */
export async function removeAllowedAppealOfficer(
  email: string,
  currentSettings: ProjectSettings,
  adminEmail: string
): Promise<void> {
  const cleanEmail = email.toLowerCase().trim();
  const currentOfficers = currentSettings.allowedAppealOfficers || [];
  const updatedOfficers = currentOfficers.filter(
    (e) => e.toLowerCase().trim() !== cleanEmail
  );
  await updateProjectSettingsInFirestore(
    {
      ...currentSettings,
      allowedAppealOfficers: updatedOfficers,
    },
    adminEmail
  );
}

/**
 * Ensure settings/permissions document exists without ever auto-seeding sample cases or overwriting existing settings
 */
export async function seedInitialFirestoreDataIfEmpty(
  _initialCases?: AppealCase[],
  _initialRosters?: MonthlyDutyRoster[],
  _initialFollowUps?: DailyJudgmentFollowUp[],
  _initialActivityLogs?: ActivityLog[]
): Promise<boolean> {
  try {
    const settingsDocRef = doc(db, 'settings', 'permissions');
    const existingSettings = await getDoc(settingsDocRef);
    if (!existingSettings.exists()) {
      await setDoc(settingsDocRef, {
        ...DEFAULT_SETTINGS,
        isInitialized: true,
        initializedAt: new Date().toISOString(),
      });
      return true;
    }
    return false;
  } catch (err) {
    console.warn('Error checking Firestore settings initialization:', err);
    return false;
  }
}

// ==================== Single-Device PIN Session Management (Latest Login Wins) ====================

export type PinSessionRole = 'admin' | 'appeal_officer';

export interface PinSessionRecord {
  role: PinSessionRole;
  sessionId: string;
  deviceLabel: string;
  loggedInAt: string;
  updatedAt: string;
}

/**
 * Claim the sole active session for a PIN role in Firestore (overwrites any previous device's sessionId).
 */
export async function claimPinSession(
  role: PinSessionRole,
  sessionId: string,
  deviceLabel: string
): Promise<PinSessionRecord> {
  const path = `pin_sessions/${role}`;
  const now = new Date().toISOString();
  const payload: PinSessionRecord = {
    role,
    sessionId: sessionId.slice(0, 128),
    deviceLabel: (deviceLabel || 'เว็บเบราว์เซอร์').slice(0, 160),
    loggedInAt: now,
    updatedAt: now,
  };
  try {
    await setDoc(doc(db, 'pin_sessions', role), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Verify the active PIN session directly from Firestore server (used on boot/resume).
 */
export async function verifyPinSessionFromServer(
  role: PinSessionRole
): Promise<{ status: 'ok'; session: PinSessionRecord | null } | { status: 'offline' }> {
  const path = `pin_sessions/${role}`;
  try {
    const snap = await getDocFromServer(doc(db, 'pin_sessions', role));
    if (!snap.exists()) {
      return { status: 'ok', session: null };
    }
    return { status: 'ok', session: snap.data() as PinSessionRecord };
  } catch (error: any) {
    const msg = error instanceof Error ? error.message : String(error);
    if (
      error?.code === 'unavailable' ||
      msg.includes('client is offline') ||
      msg.includes('Failed to get document because the client is offline')
    ) {
      return { status: 'offline' };
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Subscribe in real time to the active session document for a PIN role.
 * Any newer login on another device updates sessionId and triggers immediate sign-out on older devices.
 */
export function subscribeToPinSession(
  role: PinSessionRole,
  onData: (payload: {
    session: PinSessionRecord | null;
    fromCache: boolean;
    hasPendingWrites: boolean;
  }) => void,
  onError?: (err: Error) => void
) {
  const path = `pin_sessions/${role}`;
  const sessionDocRef = doc(db, 'pin_sessions', role);
  return onSnapshot(
    sessionDocRef,
    { includeMetadataChanges: true },
    (snapshot) => {
      onData({
        session: snapshot.exists() ? (snapshot.data() as PinSessionRecord) : null,
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrappedErr: any) {
        if (onError) onError(wrappedErr);
      }
    }
  );
}

/**
 * Release the active PIN session ONLY if it still belongs to the logging-out device's sessionId.
 */
export async function releasePinSession(
  role: PinSessionRole,
  sessionId: string
): Promise<void> {
  if (!sessionId) return;
  const path = `pin_sessions/${role}`;
  const sessionDocRef = doc(db, 'pin_sessions', role);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(sessionDocRef);
      if (snap.exists() && snap.data()?.sessionId === sessionId) {
        tx.delete(sessionDocRef);
      }
    });
  } catch (error: any) {
    const msg = error instanceof Error ? error.message : String(error);
    if (error?.code === 'unavailable' || msg.includes('client is offline')) {
      return;
    }
    console.warn('releasePinSession error:', msg);
  }
}

// ==================== Office Word (.docx) Templates Collection ====================

/**
 * Subscribe in real time to uploaded Microsoft Word (.docx) templates (bounded to 50 templates)
 */
export function subscribeToWordTemplates(
  onData: (templates: WordTemplate[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'word_templates';
  const templatesQuery = query(collection(db, path), limit(50));
  return onSnapshot(
    templatesQuery,
    (snapshot) => {
      const list: WordTemplate[] = [];
      snapshot.forEach((d) => {
        list.push({
          id: d.id,
          ...d.data(),
        } as WordTemplate);
      });
      list.sort((a, b) => (b.updatedAt || b.uploadedAt || '').localeCompare(a.updatedAt || a.uploadedAt || ''));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrappedErr: any) {
        if (onError) onError(wrappedErr);
      }
    }
  );
}

/**
 * Save or update an uploaded Word (.docx) template in Firestore
 */
export async function saveWordTemplateToFirestore(template: WordTemplate): Promise<void> {
  const path = `word_templates/${template.id}`;
  const cleanPayload: Record<string, any> = {
    id: template.id.slice(0, 128),
    name: template.name.trim().slice(0, 140),
    category: template.category.trim().slice(0, 80),
    fileName: template.fileName.trim().slice(0, 200),
    fileSize: Math.round(template.fileSize),
    contentBase64: template.contentBase64,
    detectedPlaceholders: (template.detectedPlaceholders || []).slice(0, 100),
    uploadedAt: template.uploadedAt.slice(0, 64),
    updatedAt: template.updatedAt.slice(0, 64),
  };
  if (template.description && template.description.trim()) {
    cleanPayload.description = template.description.trim().slice(0, 350);
  }
  if (template.defaultOutputNamePattern && template.defaultOutputNamePattern.trim()) {
    cleanPayload.defaultOutputNamePattern = template.defaultOutputNamePattern.trim().slice(0, 200);
  }
  if (template.uploadedBy && template.uploadedBy.trim()) {
    cleanPayload.uploadedBy = template.uploadedBy.trim().slice(0, 140);
  }

  try {
    await setDoc(doc(db, 'word_templates', template.id), cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Delete a Word (.docx) template from Firestore
 */
export async function deleteWordTemplateFromFirestore(templateId: string): Promise<void> {
  const path = `word_templates/${templateId}`;
  try {
    await deleteDoc(doc(db, 'word_templates', templateId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== System Prosecutor Directory Collection ====================

/**
 * Subscribe in real time to saved system prosecutors (bounded to 200 entries)
 */
export function subscribeToProsecutors(
  onData: (prosecutors: ProsecutorProfile[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'prosecutors';
  const prosecutorsQuery = query(collection(db, path), limit(200));
  return onSnapshot(
    prosecutorsQuery,
    (snapshot) => {
      const list: ProsecutorProfile[] = [];
      snapshot.forEach((d) => {
        list.push({
          id: d.id,
          ...d.data(),
        } as ProsecutorProfile);
      });
      list.sort((a, b) => a.fullName.localeCompare(b.fullName, 'th'));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrappedErr: any) {
        if (onError) onError(wrappedErr);
      }
    }
  );
}

/**
 * Save or update a prosecutor in Firestore (lengths match firebase-blueprint.json & firestore.rules)
 */
export async function saveProsecutorToFirestore(prosecutor: ProsecutorProfile): Promise<void> {
  const safeId = prosecutor.id.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `prosecutors/${safeId}`;
  const cleanPayload: Record<string, any> = {
    id: safeId,
    fullName: prosecutor.fullName.trim().slice(0, 160),
    createdAt: prosecutor.createdAt.slice(0, 64),
    updatedAt: prosecutor.updatedAt.slice(0, 64),
  };
  if (prosecutor.shortName && prosecutor.shortName.trim()) {
    cleanPayload.shortName = prosecutor.shortName.trim().slice(0, 40);
  }
  if (prosecutor.position && prosecutor.position.trim()) {
    cleanPayload.position = prosecutor.position.trim().slice(0, 140);
  }
  if (prosecutor.createdBy && prosecutor.createdBy.trim()) {
    cleanPayload.createdBy = prosecutor.createdBy.trim().slice(0, 140);
  }

  try {
    await setDoc(doc(db, 'prosecutors', safeId), cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Delete a prosecutor from Firestore
 */
export async function deleteProsecutorFromFirestore(prosecutorId: string): Promise<void> {
  const path = `prosecutors/${prosecutorId}`;
  try {
    await deleteDoc(doc(db, 'prosecutors', prosecutorId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== System Legal Officer Directory Collection ====================

/**
 * Subscribe in real time to saved system legal officers (bounded to 200 entries)
 */
export function subscribeToLegalOfficers(
  onData: (legalOfficers: LegalOfficerProfile[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'legal_officers';
  const officersQuery = query(collection(db, path), limit(200));
  return onSnapshot(
    officersQuery,
    (snapshot) => {
      const list: LegalOfficerProfile[] = [];
      snapshot.forEach((d) => {
        list.push({
          id: d.id,
          ...d.data(),
        } as LegalOfficerProfile);
      });
      list.sort((a, b) => a.fullName.localeCompare(b.fullName, 'th'));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrappedErr: any) {
        if (onError) onError(wrappedErr);
      }
    }
  );
}

/**
 * Save or update a legal officer in Firestore (lengths match firebase-blueprint.json & firestore.rules)
 */
export async function saveLegalOfficerToFirestore(legalOfficer: LegalOfficerProfile): Promise<void> {
  const safeId = legalOfficer.id.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `legal_officers/${safeId}`;
  const cleanPayload: Record<string, any> = {
    id: safeId,
    fullName: legalOfficer.fullName.trim().slice(0, 160),
    createdAt: legalOfficer.createdAt.slice(0, 64),
    updatedAt: legalOfficer.updatedAt.slice(0, 64),
  };
  if (legalOfficer.shortName && legalOfficer.shortName.trim()) {
    cleanPayload.shortName = legalOfficer.shortName.trim().slice(0, 40);
  }
  if (legalOfficer.position && legalOfficer.position.trim()) {
    cleanPayload.position = legalOfficer.position.trim().slice(0, 140);
  }
  if (legalOfficer.createdBy && legalOfficer.createdBy.trim()) {
    cleanPayload.createdBy = legalOfficer.createdBy.trim().slice(0, 140);
  }

  try {
    await setDoc(doc(db, 'legal_officers', safeId), cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Delete a legal officer from Firestore
 */
export async function deleteLegalOfficerFromFirestore(legalOfficerId: string): Promise<void> {
  const path = `legal_officers/${legalOfficerId}`;
  try {
    await deleteDoc(doc(db, 'legal_officers', legalOfficerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== Daily Filing Volume Targets Collection ====================

/**
 * Subscribe in real time to daily filing volume targets (bounded to 366 days)
 */
export function subscribeToDailyFilingTargets(
  onData: (targets: DailyFilingTarget[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'daily_filing_targets';
  const targetsQuery = query(collection(db, path), limit(366));
  return onSnapshot(
    targetsQuery,
    (snapshot) => {
      const list: DailyFilingTarget[] = [];
      snapshot.forEach((d) => {
        const data = d.data() as Partial<DailyFilingTarget>;
        list.push({
          filingDate: d.id,
          expectedCount: Number(data.expectedCount || 0),
          updatedBy: data.updatedBy,
          updatedAt: data.updatedAt || '',
        });
      });
      list.sort((a, b) => b.filingDate.localeCompare(a.filingDate));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrappedErr: any) {
        if (onError) onError(wrappedErr);
      }
    }
  );
}

/**
 * Save or update daily filing target count for a specific filingDate (YYYY-MM-DD)
 */
export async function saveDailyFilingTargetToFirestore(target: DailyFilingTarget): Promise<void> {
  const cleanDate = target.filingDate.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    throw new Error('Invalid filingDate format (expected YYYY-MM-DD)');
  }
  const clampedCount = Math.max(1, Math.min(500, Math.round(Number(target.expectedCount))));
  const path = `daily_filing_targets/${cleanDate}`;
  const cleanPayload: Record<string, any> = {
    filingDate: cleanDate,
    expectedCount: clampedCount,
    updatedAt: (target.updatedAt || new Date().toISOString()).slice(0, 64),
  };
  if (target.updatedBy && target.updatedBy.trim()) {
    cleanPayload.updatedBy = target.updatedBy.trim().slice(0, 140);
  }

  try {
    await setDoc(doc(db, 'daily_filing_targets', cleanDate), cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Delete daily filing target count for a specific filingDate
 */
export async function deleteDailyFilingTargetFromFirestore(filingDate: string): Promise<void> {
  const cleanDate = filingDate.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    throw new Error('Invalid filingDate format (expected YYYY-MM-DD)');
  }
  const path = `daily_filing_targets/${cleanDate}`;
  try {
    await deleteDoc(doc(db, 'daily_filing_targets', cleanDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

