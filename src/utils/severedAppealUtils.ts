import { AppealCase } from '../types/appeal';
import {
  calculateAppealDeadline,
  formatThaiDate,
  getDaysRemaining,
  getSeveredFilingAlertInfo,
  isKunchartCompletedPendingNoAppealAlert,
  SeveredFilingAlertInfo,
} from './dateUtils';
import { getLinkedCases } from './linkedCaseUtils';

export type SeveredFirstCaseAppealRiskLevel =
  | 'overdue'
  | 'critical'
  | 'warning'
  | 'missing_judgment'
  | 'pending_appointment'
  | 'normal';

export interface SeveredFirstCaseAppealItem {
  caseItem: AppealCase;
  // สถานะฝั่งจำเลยที่ปฏิเสธ (แยกฟ้อง) — แยกขาดจาก isCompleted ของสำนวนแรก
  isSplitCompleted: boolean;
  splitCompletedDate?: string;
  splitNewBlackCaseNo?: string;
  splitAlertInfo: SeveredFilingAlertInfo;
  linkedChildCases: AppealCase[];
  // สถานะฝั่งสำนวนแรก (จำเลยที่รับสารภาพ - คุมอุทธรณ์)
  isFirstCaseUnderAppealControl: boolean;
  hasJudgmentOrDeadline: boolean;
  daysRemaining: number;
  effectiveAppealDeadline?: string;
  riskLevel: SeveredFirstCaseAppealRiskLevel;
  appealStatusLabel: string;
  appealDetailMessage: string;
  sortWeight: number;
}

const APPOINTMENT_TYPE_LABELS: Record<string, string> = {
  rights_protection: 'นัดคุ้มครองสิทธิ',
  investigation: 'นัดสืบเสาะ',
  witness_confessed: 'นัดสืบประกอบรับสารภาพ (ม.176)',
  judgment: 'นัดฟังคำพิพากษา',
  mediation: 'นัดไกล่เกลี่ย',
  pre_trial: 'นัดพร้อม / ตรวจพยานหลักฐาน',
  witness_examination: 'นัดสืบพยาน',
  requisition: 'นัดเบิกฟ้อง',
  other: 'นัดอื่นๆ',
};

function getLinkedSeveredChildren(
  caseItem: AppealCase,
  allCases: AppealCase[],
  prebuiltLinkedMap?: Map<string, AppealCase[]>
): AppealCase[] {
  const linked = prebuiltLinkedMap?.get(caseItem.id) || getLinkedCases(caseItem, allCases);
  return linked.filter(
    (other) =>
      Boolean(other.isSeveredCase) ||
      other.severedFromCaseId === caseItem.id ||
      Boolean(caseItem.severedNewCaseId && other.id === caseItem.severedNewCaseId)
  );
}

/**
 * ตรวจสอบว่าคดีนี้เป็น "สำนวนแรกของคดีแยกฟ้อง" (ไม่ใช่ตัวสำนวนที่แยกฟ้องออกมาทีหลัง)
 */
export function isSeveredParentFirstCase(
  caseItem: AppealCase,
  allCases: AppealCase[] = [],
  prebuiltLinkedMap?: Map<string, AppealCase[]>
): boolean {
  if (!caseItem || caseItem.isSeveredCase) {
    return false;
  }

  const hasExplicitSplitFields = Boolean(
    caseItem.hasPartialDenial ||
      caseItem.hasPendingSeveredFiling ||
      caseItem.isSeveredFilingCompleted ||
      (caseItem.severedNewBlackCaseNo && caseItem.severedNewBlackCaseNo.trim()) ||
      caseItem.severedNewCaseId
  );

  if (hasExplicitSplitFields) {
    return true;
  }

  if (allCases.length > 0) {
    const linkedChildren = getLinkedSeveredChildren(caseItem, allCases, prebuiltLinkedMap);
    if (linkedChildren.length > 0) {
      return true;
    }
  }

  return false;
}

/**
 * ประเมินสถานะ "คดีแยกฟ้องที่สำนวนแรกยังอยู่ระหว่างคุมอุทธรณ์"
 * สำคัญ: แม้กด "แยกฟ้องเสร็จแล้ว" (isSeveredFilingCompleted = true) สำนวนแรกยังคงอยู่ในการติดตามนี้
 * จนกว่าสำนวนแรกจะถูกบันทึก "เสร็จสิ้นสำนวน" (isCompleted = true) อย่างเป็นทางการ
 */
export function getSeveredFirstCaseAppealInfo(
  caseItem: AppealCase,
  allCases: AppealCase[] = [],
  refDate: Date = new Date(),
  prebuiltLinkedMap?: Map<string, AppealCase[]>
): SeveredFirstCaseAppealItem | null {
  if (!isSeveredParentFirstCase(caseItem, allCases, prebuiltLinkedMap)) {
    return null;
  }

  // พักคุมอุทธรณ์ชั่วคราว (จำเลยหลบหนี)
  if (caseItem.isTemporarilyDischarged) {
    return null;
  }

  // สำนวนแรกเสร็จสิ้นแล้ว (ยกเว้นกรณีพิเศษ อ.กุลชาติ ที่ยังไม่ยืนยันไม่อุทธรณ์ตอน <= 5 วัน)
  if (caseItem.isCompleted && !isKunchartCompletedPendingNoAppealAlert(caseItem, refDate)) {
    return null;
  }

  const linkedChildCases =
    allCases.length > 0 ? getLinkedSeveredChildren(caseItem, allCases, prebuiltLinkedMap) : [];

  const splitAlertInfo = getSeveredFilingAlertInfo(caseItem, refDate);
  const splitNewBlackCaseNo =
    (caseItem.severedNewBlackCaseNo && caseItem.severedNewBlackCaseNo.trim()) ||
    linkedChildCases[0]?.blackCaseNo ||
    undefined;

  const isSplitCompleted = Boolean(
    caseItem.isSeveredFilingCompleted ||
      (caseItem.severedNewBlackCaseNo && caseItem.severedNewBlackCaseNo.trim()) ||
      linkedChildCases.length > 0
  );

  const effectiveAppealDeadline =
    caseItem.extendedDeadline ||
    caseItem.appealDeadline ||
    (caseItem.judgmentDate ? calculateAppealDeadline(caseItem.judgmentDate).deadlineDate : undefined);

  const hasJudgmentOrDeadline = Boolean(effectiveAppealDeadline);

  let daysRemaining = 999;
  let riskLevel: SeveredFirstCaseAppealRiskLevel = 'normal';
  let appealStatusLabel = '';
  let appealDetailMessage = '';
  let sortWeight = 500;

  if (hasJudgmentOrDeadline) {
    daysRemaining = getDaysRemaining(caseItem, refDate);

    if (daysRemaining < 0) {
      const overdueDays = Math.abs(daysRemaining);
      riskLevel = 'overdue';
      appealStatusLabel = `🚨 สำนวนแรกขาดอุทธรณ์แล้ว ${overdueDays} วัน!`;
      appealDetailMessage = `ครบกำหนดอุทธรณ์สำนวนแรกตั้งแต่ ${formatThaiDate(effectiveAppealDeadline)} (เกินมา ${overdueDays} วัน)`;
      sortWeight = -1000 + daysRemaining;
    } else if (daysRemaining === 0) {
      riskLevel = 'critical';
      appealStatusLabel = '🔴 ครบกำหนดอุทธรณ์สำนวนแรกวันนี้!';
      appealDetailMessage = `สำนวนแรกครบกำหนดอุทธรณ์วันนี้ (${formatThaiDate(effectiveAppealDeadline)})`;
      sortWeight = 0;
    } else if (daysRemaining <= 3) {
      riskLevel = 'critical';
      appealStatusLabel = `🔴 ด่วนที่สุด! เหลือ ${daysRemaining} วันครบอุทธรณ์`;
      appealDetailMessage = `สำนวนแรกครบอุทธรณ์วันที่ ${formatThaiDate(effectiveAppealDeadline)}`;
      sortWeight = 10 + daysRemaining;
    } else if (daysRemaining <= 7) {
      riskLevel = 'warning';
      appealStatusLabel = `🟠 ด่วน! เหลือ ${daysRemaining} วันครบอุทธรณ์`;
      appealDetailMessage = `สำนวนแรกครบอุทธรณ์วันที่ ${formatThaiDate(effectiveAppealDeadline)}`;
      sortWeight = 50 + daysRemaining;
    } else {
      riskLevel = 'normal';
      appealStatusLabel = `⚖️ คุมอุทธรณ์สำนวนแรก (เหลือ ${daysRemaining} วัน)`;
      appealDetailMessage = `ครบอุทธรณ์สำนวนแรกวันที่ ${formatThaiDate(effectiveAppealDeadline)}`;
      sortWeight = 200 + daysRemaining;
    }
  } else {
    const firstApptDate =
      caseItem.appointmentType && caseItem.appointmentType !== 'none'
        ? caseItem.appointmentDate
        : undefined;
    const nextSubAppt = (caseItem.subsequentAppointments || []).find((a) => Boolean(a.date));
    const apptDate = firstApptDate || nextSubAppt?.date;
    const apptTypeKey =
      (firstApptDate ? caseItem.appointmentType : nextSubAppt?.type) || 'other';
    const apptLabel =
      (firstApptDate ? caseItem.appointmentTypeName : nextSubAppt?.typeName) ||
      APPOINTMENT_TYPE_LABELS[apptTypeKey] ||
      'นัดศาล';

    if (apptDate) {
      riskLevel = 'pending_appointment';
      appealStatusLabel = `📅 รอผลสำนวนแรก (${apptLabel})`;
      appealDetailMessage = `ยังไม่มีวันพิพากษาสำนวนแรก • นัด${apptLabel} วันที่ ${formatThaiDate(apptDate)} (โปรดติดตามผลเพื่อคุมอุทธรณ์)`;
      sortWeight = 150;
    } else {
      riskLevel = 'missing_judgment';
      appealStatusLabel = '⚠️ ยังไม่ลงวันพิพากษาสำนวนแรก';
      appealDetailMessage =
        'คดีมีการแยกฟ้องแล้ว แต่ยังไม่มีวันพิพากษาหรือวันนัดของสำนวนแรก — โปรดเช็กว่าศาลพิพากษาจำเลยที่รับสารภาพแล้วหรือยัง เพื่อกันขาดอุทธรณ์';
      sortWeight = 25;
    }
  }

  return {
    caseItem,
    isSplitCompleted,
    splitCompletedDate: caseItem.severedFilingCompletedDate,
    splitNewBlackCaseNo,
    splitAlertInfo,
    linkedChildCases,
    isFirstCaseUnderAppealControl: true,
    hasJudgmentOrDeadline,
    daysRemaining,
    effectiveAppealDeadline,
    riskLevel,
    appealStatusLabel,
    appealDetailMessage,
    sortWeight,
  };
}

/**
 * ดึงรายการทั้งหมดของ "คดีแยกฟ้องที่สำนวนแรกยังอยู่ระหว่างคุมอุทธรณ์" เรียงตามความเร่งด่วน
 */
export function getSeveredFirstCasesUnderAppealControl(
  allCases: AppealCase[],
  refDate: Date = new Date(),
  prebuiltLinkedMap?: Map<string, AppealCase[]>
): SeveredFirstCaseAppealItem[] {
  if (!allCases || allCases.length === 0) return [];
  const items: SeveredFirstCaseAppealItem[] = [];
  for (const c of allCases) {
    const info = getSeveredFirstCaseAppealInfo(c, allCases, refDate, prebuiltLinkedMap);
    if (info) {
      items.push(info);
    }
  }
  return items.sort((a, b) => a.sortWeight - b.sortWeight);
}
