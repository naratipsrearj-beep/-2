import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import { addDays, addMonths, format, isValid } from 'date-fns';
import { AppealCase, WordTemplate, ProsecutorProfile, LegalOfficerProfile } from '../types/appeal';
import { resolveProsecutorFullName, resolveLegalOfficerFullName } from './prosecutorUtils';
import {
  formatThaiDate,
  getTodayString,
  getDaysRemaining,
  getAppealUrgency,
  parseDateStringRobust,
  calculateAppealDeadline,
} from './dateUtils';
import {
  formatDayMonthYearSimple,
  formatCourtThaiDate,
  toThaiNumerals,
  THAI_MONTHS_FULL,
} from './petitionUtils';
import {
  getAppointmentLabel,
  isCaseConfessed,
  isCaseDenied,
  isCaseRequisition,
  isCaseUnspecifiedStage,
} from './appointmentUtils';

export const MAX_WORD_TEMPLATE_BYTES = 600 * 1024; // 600 KB (fits safely inside Firestore 1 MiB document limit)

export const WORD_TEMPLATE_CATEGORIES = [
  'บันทึกข้อความ',
  'คำร้อง/ศาล',
  'ปะหน้า/สารบบ',
  'หนังสือราชการ/ทั่วไป',
] as const;

export interface PlaceholderDocItem {
  tag: string;
  label: string;
  category: 'case' | 'parties' | 'dates' | 'judgment' | 'today';
  description: string;
}

export const WORD_TEMPLATE_PLACEHOLDER_DOCS: PlaceholderDocItem[] = [
  // เลขคดีและสารบบ
  { tag: 'เลขดำ', label: 'เลขคดีดำ', category: 'case', description: 'เช่น อ.1840/2569' },
  { tag: 'เลขดำ_ไทย', label: 'เลขคดีดำ (เลขไทย)', category: 'case', description: 'เช่น อ.๑๘๔๐/๒๕๖๙' },
  { tag: 'เลขแดง', label: 'เลขคดีแดง', category: 'case', description: 'เช่น อ.2015/2569 (หรือ - หากยังไม่มี)' },
  { tag: 'เลขแดง_ไทย', label: 'เลขคดีแดง (เลขไทย)', category: 'case', description: 'เช่น อ.๒๐๑๕/๒๕๖๙' },
  { tag: 'ส1', label: 'เลขรับ ส.1', category: 'case', description: 'เลขรับ ส.1 ของสำนวน' },
  { tag: 'ส4', label: 'เลขฟ้อง ส.4', category: 'case', description: 'เลขฟ้อง ส.4 ของสำนวน' },
  { tag: 'เลข_ส1_ส4', label: 'ส.1 / ส.4 รวม', category: 'case', description: 'เช่น ส.1: 124/2569 / ส.4: 45/2569' },
  { tag: 'ศาล', label: 'ชื่อศาล', category: 'case', description: 'เช่น ศาลจังหวัดเพชรบุรี' },
  { tag: 'ประเภทคดี', label: 'ประเภทคดี', category: 'case', description: 'เช่น อาญา, แพ่ง' },

  // คู่ความและผู้รับผิดชอบ
  { tag: 'โจทก์', label: 'ชื่อโจทก์', category: 'parties', description: 'เช่น พนักงานอัยการจังหวัดเพชรบุรี' },
  { tag: 'ผู้ต้องหา', label: 'ชื่อผู้ต้องหา / จำเลย', category: 'parties', description: 'รายชื่อจำเลย/ผู้ต้องหาในสำนวน' },
  { tag: 'จำเลย', label: 'ชื่อจำเลย (เหมือนผู้ต้องหา)', category: 'parties', description: 'ใช้แทน {ผู้ต้องหา} ได้' },
  { tag: 'อัยการ', label: 'อัยการเจ้าของสำนวน', category: 'parties', description: 'ชื่ออัยการผู้รับผิดชอบสำนวน' },
  { tag: 'พนักงานอัยการเจ้าของสำนวน', label: 'พนักงานอัยการเจ้าของสำนวน', category: 'parties', description: 'ชื่อพนักงานอัยการเจ้าของสำนวน (รองรับฟอร์มคำร้องต่างๆ)' },
  { tag: 'อัยการเวรชี้', label: 'อัยการเวรชี้', category: 'parties', description: 'ชื่ออัยการเวรชี้ที่เสนอสำนวน' },
  { tag: 'นิติกร', label: 'นิติกร (จากฐานรายชื่อ)', category: 'parties', description: 'ชื่อนิติกรจากฐานรายชื่อในระบบ (คลิกเลือกแท็บหรือพิมพ์ชื่อย่อได้)' },

  // วันที่และกำหนดเวลา
  { tag: 'วันที่ฟ้อง', label: 'วันที่ฟ้อง (ย่อ)', category: 'dates', description: 'เช่น 4 ธ.ค. 2569' },
  { tag: 'วันที่ฟ้อง_เต็ม', label: 'วันที่ฟ้อง (เต็ม)', category: 'dates', description: 'เช่น 4 ธันวาคม พ.ศ. 2569' },
  { tag: 'วันที่ฟ้อง_ไทย', label: 'วันที่ฟ้อง (เลขไทย)', category: 'dates', description: 'เช่น ๔ ธันวาคม ๒๕๖๙' },
  { tag: 'วันที่พิพากษา', label: 'วันที่พิพากษา (ย่อ)', category: 'dates', description: 'เช่น 10 ธ.ค. 2569' },
  { tag: 'วันที่พิพากษา_เต็ม', label: 'วันที่พิพากษา (เต็ม)', category: 'dates', description: 'เช่น 10 ธันวาคม พ.ศ. 2569' },
  { tag: 'วันที่พิพากษา_ไทย', label: 'วันที่พิพากษา (เลขไทย)', category: 'dates', description: 'เช่น ๑๐ ธันวาคม ๒๕๖๙' },
  { tag: 'วันครบอุทธรณ์', label: 'วันครบอุทธรณ์ล่าสุด (ย่อ)', category: 'dates', description: 'วันครบกำหนดที่มีผลล่าสุด (รวมที่ขยาย)' },
  { tag: 'วันครบอุทธรณ์_เต็ม', label: 'วันครบอุทธรณ์ล่าสุด (เต็ม)', category: 'dates', description: 'เช่น 11 มกราคม พ.ศ. 2570' },
  { tag: 'วันครบอุทธรณ์_ไทย', label: 'วันครบอุทธรณ์ล่าสุด (เลขไทย)', category: 'dates', description: 'เช่น ๑๑ มกราคม ๒๕๗๐' },
  { tag: 'วันครบอุทธรณ์_เดิม', label: 'วันครบอุทธรณ์ 1 เดือนเดิม', category: 'dates', description: 'วันครบกำหนดก่อนขอขยาย' },
  { tag: 'วันครบอุทธรณ์_ขยาย', label: 'วันครบอุทธรณ์ที่ขอขยาย', category: 'dates', description: 'วันที่ขยายเวลาถึง' },
  { tag: 'วันครบระยะเวลาอุทธรณ์ โดยบวกไปอีกสองเดือนนับจากพิพากษา', label: 'วันครบอุทธรณ์ + 2 เดือน (เต็ม)', category: 'dates', description: 'วันครบกำหนดอุทธรณ์ที่บวกเพิ่มอีก 2 เดือน (เช่น 10 มีนาคม พ.ศ. 2570)' },
  { tag: 'วันครบระยะเวลาอุทธรณ์ โดยบวกไปอีกสองเดือนนับจากพิพากษา_ไทย', label: 'วันครบอุทธรณ์ + 2 เดือน (เลขไทย)', category: 'dates', description: 'วันครบกำหนดอุทธรณ์ + 2 เดือน แบบเลขไทย (เช่น ๑๐ มีนาคม ๒๕๗๐)' },
  { tag: 'วันครบระยะเวลาอุทธรณ์ โดยบวกไปอีกสองเดือนนับจากพิพากษา_ย่อ', label: 'วันครบอุทธรณ์ + 2 เดือน (ย่อ)', category: 'dates', description: 'วันครบกำหนดอุทธรณ์ + 2 เดือน แบบย่อ (เช่น 10 มี.ค. 2570)' },
  { tag: 'วันที่ถัดไปจากวันครบระยะเวลาอุทธรณ์จำนวนหนึ่งวัน_ไทย', label: 'วันถัดไปจากวันครบอุทธรณ์ครั้งแรก +1 วัน (เลขไทย)', category: 'dates', description: 'วันถัดจากวันครบกำหนดอุทธรณ์ครั้งแรก 1 วัน แบบเลขไทย (เช่น ๙ มกราคม ๒๕๗๐)' },
  { tag: 'ครั้งที่ขยาย', label: 'ครั้งที่ขยายเวลา', category: 'dates', description: 'เช่น 1 (หรือ -)' },

  // คำพิพากษา นัด และสถานะ
  { tag: 'ผลคำพิพากษา', label: 'ผลคำพิพากษาโดยย่อ', category: 'judgment', description: 'ผลคำพิพากษาที่บันทึกไว้' },
  { tag: 'คำพิพากษาฉบับเต็ม', label: 'เนื้อหาคำพิพากษาฉบับเต็ม', category: 'judgment', description: 'ข้อความคำพิพากษาฉบับเต็ม (ถ้ามี)' },
  { tag: 'สถานะสำนวน', label: 'สถานะสำนวนปัจจุบัน', category: 'judgment', description: 'เช่น เสร็จสิ้นแล้ว, รับสารภาพ, ปฏิเสธ' },
  { tag: 'ประเภทนัดศาล', label: 'ประเภทนัดศาล', category: 'judgment', description: 'เช่น นัดคุ้มครองสิทธิ, นัดสืบเสาะ' },
  { tag: 'วันนัดศาล', label: 'วันนัดศาล', category: 'judgment', description: 'วันที่นัดพิจารณาของศาล' },
  { tag: 'เวลานัดศาล', label: 'เวลานัดศาล', category: 'judgment', description: 'เช่น 09.00 น.' },
  { tag: 'ห้องพิจารณา', label: 'ห้องพิจารณา / บัลลังก์', category: 'judgment', description: 'ห้องพิจารณาคดีของศาล' },
  { tag: 'หมายเหตุ', label: 'หมายเหตุสำนวน', category: 'judgment', description: 'บันทึกหมายเหตุเพิ่มเติมของคดี' },

  // วันที่ออกเอกสารปัจจุบัน
  { tag: 'วันที่พิมพ์คำร้อง', label: 'วันที่พิมพ์คำร้อง (เต็ม)', category: 'today', description: 'วันที่ปัจจุบันสำหรับลงวันที่ในคำร้อง (เช่น 8 ธันวาคม พ.ศ. 2569)' },
  { tag: 'วันที่พิมพ์คำร้อง_ไทย', label: 'วันที่พิมพ์คำร้อง (เลขไทย)', category: 'today', description: 'เช่น ๘ ธันวาคม ๒๕๖๙' },
  { tag: 'วันที่พิมพ์คำร้อง_แบบศาล', label: 'วันที่พิมพ์คำร้อง (รูปแบบศาล)', category: 'today', description: 'เช่น วันที่ ๘ เดือน ธันวาคม พุทธศักราช ๒๕๖๙' },
  { tag: 'วันที่พิมพ์คำร้อง_ย่อ', label: 'วันที่พิมพ์คำร้อง (ย่อ)', category: 'today', description: 'เช่น 8 ธ.ค. 2569' },
  { tag: 'วันที่วันนี้', label: 'วันที่ปัจจุบัน (เต็ม)', category: 'today', description: 'เช่น 8 ธันวาคม พ.ศ. 2569' },
  { tag: 'วันที่วันนี้_ไทย', label: 'วันที่ปัจจุบัน (เลขไทย)', category: 'today', description: 'เช่น ๘ ธันวาคม ๒๕๖๙' },
  { tag: 'วัน_วันนี้', label: 'เลขวันปัจจุบัน (ไทย)', category: 'today', description: 'เช่น ๘' },
  { tag: 'เดือน_วันนี้', label: 'เดือนปัจจุบัน (เต็ม)', category: 'today', description: 'เช่น ธันวาคม' },
  { tag: 'ปี_วันนี้', label: 'ปี พ.ศ. ปัจจุบัน (ไทย)', category: 'today', description: 'เช่น ๒๕๖๙' },
];

export function formatFileSizeBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.includes(',') ? base64.split(',')[1] : base64;
  const binary = atob(clean);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function formatDocxtemplaterError(err: unknown): string {
  const e = err as {
    message?: string;
    properties?: {
      errors?: Array<{
        message?: string;
        properties?: { explanation?: string; id?: string; xtag?: string };
      }>;
      explanation?: string;
    };
  };

  const nestedErrors = e?.properties?.errors;
  if (Array.isArray(nestedErrors) && nestedErrors.length > 0) {
    const first = nestedErrors[0];
    const explanation = first?.properties?.explanation || first?.message || e?.message;
    const xtag = first?.properties?.xtag ? ` (บริเวณแท็ก "${first.properties.xtag}")` : '';
    return `รูปแบบวงเล็บปีกกา { } ในไฟล์ Word ไม่ถูกต้อง${xtag}: ${explanation || 'โปรดตรวจสอบวงเล็บเปิด-ปิดให้ครบคู่'}`;
  }
  if (e?.properties?.explanation) {
    return `รูปแบบวงเล็บปีกกา { } ในไฟล์ Word ไม่ถูกต้อง: ${e.properties.explanation}`;
  }
  return e?.message || 'ไม่สามารถอ่านโครงสร้างไฟล์ .docx ได้ โปรดตรวจสอบว่าไฟล์ไม่เสียหาย';
}

function docxtemplaterTagParser(tag: string) {
  const normalized = tag.trim().replace(/\s+/g, ' ');
  return {
    get(scope: Record<string, any>) {
      if (tag === '.') return scope;
      if (!scope || typeof scope !== 'object') return undefined;
      if (Object.prototype.hasOwnProperty.call(scope, tag)) return scope[tag];
      if (Object.prototype.hasOwnProperty.call(scope, normalized)) return scope[normalized];
      return undefined;
    },
  };
}

function addCalendarMonthsSafe(dateStr?: string, months: number = 2): string {
  if (!dateStr || !dateStr.trim()) return '';
  const parsed = parseDateStringRobust(dateStr);
  if (!parsed || !isValid(parsed)) return '';
  const target = addMonths(parsed, months);
  return isValid(target) ? format(target, 'yyyy-MM-dd') : '';
}

function addCalendarDaysSafe(dateStr?: string, days: number = 1): string {
  if (!dateStr || !dateStr.trim()) return '';
  const parsed = parseDateStringRobust(dateStr);
  if (!parsed || !isValid(parsed)) return '';
  const target = addDays(parsed, days);
  return isValid(target) ? format(target, 'yyyy-MM-dd') : '';
}

function extractPlaceholdersFromXmlString(xmlText: string): string[] {
  const tags: string[] = [];
  try {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
    const paragraphs = Array.from(xmlDoc.getElementsByTagNameNS('*', 'p'));

    for (const p of paragraphs) {
      const textNodes = Array.from(p.getElementsByTagNameNS('*', 't'));
      const combined = textNodes.map((t) => t.textContent || '').join('');
      if (!combined.includes('{')) continue;

      const regex = /\{([^{}\r\n]+)\}/g;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(combined)) !== null) {
        let rawTag = match[1].trim().replace(/\s+/g, ' ');
        if (!rawTag) continue;
        // Skip closing loop tags {/tag} or comments {!tag}; unwrap {#tag}
        if (rawTag.startsWith('/') || rawTag.startsWith('!')) continue;
        if (rawTag.startsWith('#') || rawTag.startsWith('^')) {
          rawTag = rawTag.slice(1).trim();
        }
        if (rawTag && rawTag.length <= 160) {
          tags.push(rawTag);
        }
      }
    }
  } catch {
    // Fallback regex strip if DOMParser fails
    const stripped = xmlText.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '');
    const regex = /\{([^{}\r\n]+)\}/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(stripped)) !== null) {
      const tag = match[1].trim().replace(/\s+/g, ' ');
      if (tag && !tag.startsWith('/') && !tag.startsWith('!') && tag.length <= 160) {
        tags.push(tag);
      }
    }
  }
  return tags;
}

export function inspectWordDocxBase64(base64: string): {
  isValid: boolean;
  placeholders: string[];
  error?: string;
} {
  try {
    const bytes = base64ToUint8Array(base64);
    const zip = new PizZip(bytes);
    const mainDoc = zip.file('word/document.xml');
    if (!mainDoc) {
      return {
        isValid: false,
        placeholders: [],
        error: 'ไฟล์ที่เลือกไม่ใช่ไฟล์ Microsoft Word (.docx) ที่ถูกต้อง (ไม่พบ word/document.xml)',
      };
    }

    // Validate template syntax with Docxtemplater upfront
    new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      delimiters: { start: '{', end: '}' },
      parser: docxtemplaterTagParser,
      nullGetter: () => '-',
    });

    const xmlFiles = Object.keys(zip.files).filter((name) =>
      /^word\/(document|header\d*|footer\d*)\.xml$/i.test(name)
    );

    const seen = new Set<string>();
    const orderedPlaceholders: string[] = [];
    for (const fileName of xmlFiles) {
      const fileObj = zip.file(fileName);
      if (!fileObj) continue;
      const xmlStr = fileObj.asText();
      const found = extractPlaceholdersFromXmlString(xmlStr);
      for (const tag of found) {
        if (!seen.has(tag)) {
          seen.add(tag);
          orderedPlaceholders.push(tag);
        }
      }
    }

    return {
      isValid: true,
      placeholders: orderedPlaceholders,
    };
  } catch (err) {
    return {
      isValid: false,
      placeholders: [],
      error: formatDocxtemplaterError(err),
    };
  }
}

export function getCaseStatusSummaryText(caseItem?: AppealCase | null): string {
  if (!caseItem) return '-';
  if (caseItem.isTemporarilyDischarged) return 'จำหน่ายคดีชั่วคราว (จำเลยหลบหนี)';
  if (caseItem.isCompleted) return 'เสร็จสิ้นแล้ว';
  if (isCaseUnspecifiedStage(caseItem)) return 'ยังไม่เลือกสถานะสำนวน';
  if (isCaseRequisition(caseItem)) return 'สำนวนเบิกฟ้อง (รอผลคำให้การ)';
  if (isCaseDenied(caseItem)) {
    const appt = getAppointmentLabel(caseItem.appointmentType, caseItem.appointmentTypeName);
    return appt ? `จำเลยปฏิเสธ (${appt})` : 'จำเลยปฏิเสธ';
  }
  if (isCaseConfessed(caseItem)) return 'จำเลยรับสารภาพ';

  const urgency = getAppealUrgency(caseItem);
  const daysLeft = getDaysRemaining(caseItem);
  if (urgency === 'overdue') return `เลยกำหนดอุทธรณ์ (${Math.abs(daysLeft)} วัน)`;
  if (urgency === 'critical' || urgency === 'warning') {
    return `อยู่ระหว่างคุมอุทธรณ์ (เหลือ ${daysLeft} วัน)`;
  }
  return 'อยู่ระหว่างดำเนินการ';
}

export function buildCaseTemplateData(
  caseItem?: AppealCase | null,
  customOverrides?: Record<string, string>,
  prosecutors: ProsecutorProfile[] = [],
  legalOfficers: LegalOfficerProfile[] = []
): Record<string, string> {
  const todayStr = getTodayString();
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const todayBuddhistYear = ty > 2400 ? ty : ty + 543;
  const todayMonthName = THAI_MONTHS_FULL[(tm || 1) - 1] || '';

  const defaultLegalOfficer =
    legalOfficers.length === 1 ? legalOfficers[0].fullName : '-';

  const baseToday: Record<string, string> = {
    วันที่พิมพ์คำร้อง: formatThaiDate(todayStr, { short: false }),
    วันที่พิมพ์คำร้อง_เต็ม: formatThaiDate(todayStr, { short: false }),
    วันที่พิมพ์คำร้อง_ย่อ: formatThaiDate(todayStr, { short: true }),
    วันที่พิมพ์คำร้อง_ไทย: formatDayMonthYearSimple(todayStr, true),
    วันที่พิมพ์คำร้อง_แบบศาล: formatCourtThaiDate(todayStr, true),
    วันที่วันนี้: formatThaiDate(todayStr, { short: false }),
    วันที่วันนี้_ย่อ: formatThaiDate(todayStr, { short: true }),
    วันที่วันนี้_ไทย: formatDayMonthYearSimple(todayStr, true),
    วัน_วันนี้: td ? toThaiNumerals(td) : '-',
    เดือน_วันนี้: todayMonthName || '-',
    ปี_วันนี้: toThaiNumerals(todayBuddhistYear),
    today: formatThaiDate(todayStr, { short: false }),
    นิติกร: defaultLegalOfficer,
    ชื่อนิติกร: defaultLegalOfficer,
    นิติกรผู้รับผิดชอบ: defaultLegalOfficer,
    legalOfficer: defaultLegalOfficer,
  };

  if (!caseItem) {
    const mergedNoCase: Record<string, string> = {
      ...baseToday,
      ...(customOverrides || {}),
    };
    if (legalOfficers.length > 0) {
      for (const k of ['นิติกร', 'ชื่อนิติกร', 'นิติกรผู้รับผิดชอบ', 'legalOfficer']) {
        if (mergedNoCase[k] && mergedNoCase[k] !== '-') {
          mergedNoCase[k] = resolveLegalOfficerFullName(mergedNoCase[k], legalOfficers);
        }
      }
    }
    return mergedNoCase;
  }

  const blackNo = caseItem.blackCaseNo || '-';
  const redNo = caseItem.redCaseNo || '-';
  const s1 = caseItem.receivedNumberS1 || '-';
  const s4 = caseItem.filingNumberS4 || '-';
  const s1s4Combined =
    caseItem.receivedNumberS1 || caseItem.filingNumberS4
      ? [
          caseItem.receivedNumberS1 ? `ส.1: ${caseItem.receivedNumberS1}` : '',
          caseItem.filingNumberS4 ? `ส.4: ${caseItem.filingNumberS4}` : '',
        ]
          .filter(Boolean)
          .join(' / ')
      : '-';

  const court = caseItem.court || 'ศาลจังหวัดเพชรบุรี';
  const caseType = caseItem.caseType || 'อาญา';
  const plaintiff = caseItem.plaintiff || 'พนักงานอัยการจังหวัดเพชรบุรี';
  const defendant = caseItem.defendant || '-';
  const rawCaseOwner = caseItem.responsiblePerson || caseItem.prosecutorName || '-';
  const rawDutyOfficer = caseItem.submittedToDutyOfficer || caseItem.prosecutorName || '-';
  const caseOwnerProsecutor =
    prosecutors.length > 0
      ? resolveProsecutorFullName(rawCaseOwner, prosecutors)
      : rawCaseOwner;
  const dutyOfficer =
    prosecutors.length > 0
      ? resolveProsecutorFullName(rawDutyOfficer, prosecutors)
      : rawDutyOfficer;

  const filingShort = caseItem.filingDate ? formatThaiDate(caseItem.filingDate, { short: true }) : '-';
  const filingFull = caseItem.filingDate ? formatThaiDate(caseItem.filingDate, { short: false }) : '-';
  const filingThai = caseItem.filingDate ? formatDayMonthYearSimple(caseItem.filingDate, true) : '-';

  const judgmentShort = caseItem.judgmentDate ? formatThaiDate(caseItem.judgmentDate, { short: true }) : '-';
  const judgmentFull = caseItem.judgmentDate ? formatThaiDate(caseItem.judgmentDate, { short: false }) : '-';
  const judgmentThai = caseItem.judgmentDate ? formatDayMonthYearSimple(caseItem.judgmentDate, true) : '-';

  const effectiveDeadline =
    caseItem.extendedDeadline ||
    caseItem.appealDeadline ||
    (caseItem.judgmentDate ? calculateAppealDeadline(caseItem.judgmentDate).deadlineDate : '');
  const deadlineShort = effectiveDeadline ? formatThaiDate(effectiveDeadline, { short: true }) : '-';
  const deadlineFull = effectiveDeadline ? formatThaiDate(effectiveDeadline, { short: false }) : '-';
  const deadlineThai = effectiveDeadline ? formatDayMonthYearSimple(effectiveDeadline, true) : '-';

  const plus2MonthsStr = effectiveDeadline ? addCalendarMonthsSafe(effectiveDeadline, 2) : '';
  const deadlinePlus2MonthsShort = plus2MonthsStr ? formatThaiDate(plus2MonthsStr, { short: true }) : '-';
  const deadlinePlus2MonthsFull = plus2MonthsStr ? formatThaiDate(plus2MonthsStr, { short: false }) : '-';
  const deadlinePlus2MonthsThai = plus2MonthsStr ? formatDayMonthYearSimple(plus2MonthsStr, true) : '-';

  const firstAppealDeadline =
    caseItem.appealDeadline ||
    (caseItem.judgmentDate ? calculateAppealDeadline(caseItem.judgmentDate).deadlineDate : '');
  const nextDayFromFirstDeadlineStr = firstAppealDeadline
    ? addCalendarDaysSafe(firstAppealDeadline, 1)
    : '';
  const nextDayFromFirstDeadlineThai = nextDayFromFirstDeadlineStr
    ? formatDayMonthYearSimple(nextDayFromFirstDeadlineStr, true)
    : '-';
  const nextDayFromFirstDeadlineFull = nextDayFromFirstDeadlineStr
    ? formatThaiDate(nextDayFromFirstDeadlineStr, { short: false })
    : '-';
  const nextDayFromFirstDeadlineShort = nextDayFromFirstDeadlineStr
    ? formatThaiDate(nextDayFromFirstDeadlineStr, { short: true })
    : '-';

  const origDeadlineFull = firstAppealDeadline ? formatThaiDate(firstAppealDeadline, { short: false }) : '-';
  const extDeadlineFull = caseItem.extendedDeadline ? formatThaiDate(caseItem.extendedDeadline, { short: false }) : '-';
  const extCount = caseItem.extensionCount ? String(caseItem.extensionCount) : '-';

  const apptLabel = getAppointmentLabel(caseItem.appointmentType, caseItem.appointmentTypeName) || '-';
  const apptDate = caseItem.appointmentDate ? formatThaiDate(caseItem.appointmentDate, { short: false }) : '-';
  const apptTime = caseItem.appointmentTime || '-';
  const apptRoom = caseItem.appointmentCourtRoom || '-';

  const outcome = caseItem.judgmentOutcome || '-';
  const fullJudgment = caseItem.fullJudgmentText || caseItem.judgmentOutcome || '-';
  const statusText = getCaseStatusSummaryText(caseItem);
  const notes = caseItem.notes || '-';

  const data: Record<string, string> = {
    ...baseToday,
    // Thai placeholders
    เลขดำ: blackNo,
    เลขคดีดำ: blackNo,
    เลขดำ_ไทย: toThaiNumerals(blackNo),
    เลขแดง: redNo,
    เลขคดีแดง: redNo,
    เลขแดง_ไทย: toThaiNumerals(redNo),
    ส1: s1,
    เลขรับ_ส1: s1,
    ส4: s4,
    เลขฟ้อง_ส4: s4,
    เลข_ส1_ส4: s1s4Combined,
    ศาล: court,
    ประเภทคดี: caseType,
    โจทก์: plaintiff,
    ผู้ต้องหา: defendant,
    จำเลย: defendant,
    อัยการ: caseOwnerProsecutor,
    อัยการเจ้าของสำนวน: caseOwnerProsecutor,
    พนักงานอัยการเจ้าของสำนวน: caseOwnerProsecutor,
    พนักงานอัยการผู้รับผิดชอบ: caseOwnerProsecutor,
    พนักงานอัยการ: caseOwnerProsecutor,
    ชื่ออัยการเจ้าของสำนวน: caseOwnerProsecutor,
    ชื่อพนักงานอัยการเจ้าของสำนวน: caseOwnerProsecutor,
    อัยการเวรชี้: dutyOfficer,
    วันที่ฟ้อง: filingShort,
    วันที่ฟ้อง_เต็ม: filingFull,
    วันที่ฟ้อง_ไทย: filingThai,
    วันที่พิพากษา: judgmentShort,
    วันที่พิพากษา_เต็ม: judgmentFull,
    วันที่พิพากษา_ไทย: judgmentThai,
    วันครบอุทธรณ์: deadlineShort,
    วันครบอุทธรณ์_เต็ม: deadlineFull,
    วันครบอุทธรณ์_ไทย: deadlineThai,
    วันครบอุทธรณ์_เดิม: origDeadlineFull,
    วันครบอุทธรณ์_ขยาย: extDeadlineFull,
    'วันครบระยะเวลาอุทธรณ์ โดยบวกไปอีกสองเดือนนับจากพิพากษา': deadlinePlus2MonthsFull,
    'วันครบระยะเวลาอุทธรณ์ โดยบวกไปอีกสองเดือนนับจากพิพากษา_เต็ม': deadlinePlus2MonthsFull,
    'วันครบระยะเวลาอุทธรณ์ โดยบวกไปอีกสองเดือนนับจากพิพากษา_ไทย': deadlinePlus2MonthsThai,
    'วันครบระยะเวลาอุทธรณ์ โดยบวกไปอีกสองเดือนนับจากพิพากษา_ย่อ': deadlinePlus2MonthsShort,
    วันครบอุทธรณ์_บวก2เดือน: deadlinePlus2MonthsFull,
    วันครบอุทธรณ์_บวก2เดือน_ไทย: deadlinePlus2MonthsThai,
    วันครบอุทธรณ์_บวก2เดือน_ย่อ: deadlinePlus2MonthsShort,
    วันที่ถัดไปจากวันครบระยะเวลาอุทธรณ์จำนวนหนึ่งวัน_ไทย: nextDayFromFirstDeadlineThai,
    วันที่ถัดไปจากวันครบระยะเวลาอุทธรณ์จำนวนหนึ่งวัน: nextDayFromFirstDeadlineFull,
    วันที่ถัดไปจากวันครบระยะเวลาอุทธรณ์จำนวนหนึ่งวัน_เต็ม: nextDayFromFirstDeadlineFull,
    วันที่ถัดไปจากวันครบระยะเวลาอุทธรณ์จำนวนหนึ่งวัน_ย่อ: nextDayFromFirstDeadlineShort,
    ครั้งที่ขยาย: extCount,
    ผลคำพิพากษา: outcome,
    คำพิพากษาฉบับเต็ม: fullJudgment,
    สถานะสำนวน: statusText,
    ประเภทนัดศาล: apptLabel,
    วันนัดศาล: apptDate,
    เวลานัดศาล: apptTime,
    ห้องพิจารณา: apptRoom,
    หมายเหตุ: notes,

    // English field aliases for power users
    blackCaseNo: blackNo,
    redCaseNo: redNo,
    receivedNumberS1: s1,
    filingNumberS4: s4,
    court,
    caseType,
    plaintiff,
    defendant,
    prosecutorName:
      prosecutors.length > 0
        ? resolveProsecutorFullName(caseItem.prosecutorName || caseOwnerProsecutor, prosecutors)
        : caseItem.prosecutorName || caseOwnerProsecutor,
    responsiblePerson: caseOwnerProsecutor,
    filingDate: filingShort,
    judgmentDate: judgmentShort,
    appealDeadline: deadlineShort,
    extendedDeadline: extDeadlineFull,
    extensionCount: extCount,
    judgmentOutcome: outcome,
    fullJudgmentText: fullJudgment,
    notes,
    appointmentType: apptLabel,
    appointmentDate: apptDate,
  };

  if (customOverrides) {
    for (const [key, val] of Object.entries(customOverrides)) {
      if (legalOfficers.length > 0 && key.toLowerCase().includes('นิติกร') && val && val !== '-') {
        data[key] = resolveLegalOfficerFullName(val, legalOfficers);
      } else if (prosecutors.length > 0 && key.toLowerCase().includes('อัยการ') && val && val !== '-') {
        data[key] = resolveProsecutorFullName(val, prosecutors);
      } else {
        data[key] = val;
      }
    }
  }

  return data;
}

export function generateFilledWordBlob(
  template: Pick<WordTemplate, 'contentBase64' | 'name'>,
  dataMap: Record<string, string>
): Blob {
  const bytes = base64ToUint8Array(template.contentBase64);
  const zip = new PizZip(bytes);
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    delimiters: { start: '{', end: '}' },
    parser: docxtemplaterTagParser,
    nullGetter: () => '-',
  });

  try {
    doc.render(dataMap);
  } catch (err) {
    throw new Error(formatDocxtemplaterError(err));
  }

  return doc.getZip().generate({
    type: 'blob',
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

export function sanitizeDocxFilename(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned || 'เอกสารสำนวน';
  return base.toLowerCase().endsWith('.docx') ? base : `${base}.docx`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = sanitizeDocxFilename(filename);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * สร้างไฟล์แม่แบบ Microsoft Word (.docx) ตัวอย่างมาตรฐานสำหรับสำนักงาน
 * ผู้ใช้สามารถดาวน์โหลดไปเปิดแก้ไขจัดหน้าใน Microsoft Word แล้วอัปโหลดกลับมาใช้งานได้ทันที
 */
export function createStarterSampleDocxBlob(): Blob {
  const zip = new PizZip();

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const documentRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="TH SarabunPSK" w:hAnsi="TH SarabunPSK" w:cs="TH SarabunPSK"/>
        <w:sz w:val="32"/>
        <w:szCs w:val="32"/>
        <w:lang w:val="en-US" w:bidi="th-TH"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:after="100" w:line="276" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
  </w:style>
</w:styles>`;

  const p = (text: string, opts: { bold?: boolean; center?: boolean; right?: boolean; size?: number; indent?: number } = {}) => {
    const jc = opts.center ? '<w:jc w:val="center"/>' : opts.right ? '<w:jc w:val="right"/>' : '';
    const ind = opts.indent ? `<w:ind w:firstLine="${opts.indent}"/>` : '';
    const sz = opts.size ? `<w:sz w:val="${opts.size}"/><w:szCs w:val="${opts.size}"/>` : '';
    const bold = opts.bold ? '<w:b/><w:bCs/>' : '';
    return `<w:p><w:pPr>${jc}${ind}</w:pPr><w:r><w:rPr>${bold}${sz}</w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
  };

  const tableRow = (label: string, valuePlaceholder: string) => `
    <w:tr>
      <w:tc>
        <w:tcPr><w:tcW w:w="3200" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/></w:tcPr>
        ${p(label, { bold: true })}
      </w:tc>
      <w:tc>
        <w:tcPr><w:tcW w:w="6100" w:type="dxa"/></w:tcPr>
        ${p(valuePlaceholder)}
      </w:tc>
    </w:tr>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${p('บันทึกข้อความ / ใบสรุปรายละเอียดสำนวนคดี', { bold: true, center: true, size: 40 })}
    ${p('สำนักงานอัยการจังหวัดเพชรบุรี', { center: true, size: 32 })}
    ${p('วันที่ {วันที่วันนี้}', { right: true, size: 32 })}
    ${p('เรื่อง   รายงานความคืบหน้าและคุมระยะเวลาอุทธรณ์สำนวนคดีอาญา', { bold: true })}
    ${p('เรียน   อัยการจังหวัดเพชรบุรี / อัยการเจ้าของสำนวน', { bold: true })}
    ${p('ตามที่พนักงานอัยการได้ยื่นฟ้องคดีอาญาต่อ {ศาล} นั้น ขอส่งรายละเอียดข้อมูลสำนวนเพื่อใช้ประกอบการพิจารณา ดังนี้', { indent: 720 })}
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="9300" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="6" w:space="0" w:color="64748B"/>
          <w:left w:val="single" w:sz="6" w:space="0" w:color="64748B"/>
          <w:bottom w:val="single" w:sz="6" w:space="0" w:color="64748B"/>
          <w:right w:val="single" w:sz="6" w:space="0" w:color="64748B"/>
          <w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
          <w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        </w:tblBorders>
        <w:tblCellMar>
          <w:top w:w="80" w:type="dxa"/>
          <w:left w:w="120" w:type="dxa"/>
          <w:bottom w:w="80" w:type="dxa"/>
          <w:right w:w="120" w:type="dxa"/>
        </w:tblCellMar>
      </w:tblPr>
      ${tableRow('เลขรับ ส.1 / เลขฟ้อง ส.4', '{เลข_ส1_ส4}')}
      ${tableRow('คดีหมายเลขดำที่', '{เลขดำ}')}
      ${tableRow('คดีหมายเลขแดงที่', '{เลขแดง}')}
      ${tableRow('โจทก์', '{โจทก์}')}
      ${tableRow('จำเลย / ผู้ต้องหา', '{ผู้ต้องหา}')}
      ${tableRow('อัยการเจ้าของสำนวน', '{อัยการ}')}
      ${tableRow('วันที่ฟ้อง', '{วันที่ฟ้อง_เต็ม}')}
      ${tableRow('วันที่ศาลมีคำพิพากษา', '{วันที่พิพากษา_เต็ม}')}
      ${tableRow('วันครบกำหนดอุทธรณ์', '{วันครบอุทธรณ์_เต็ม}')}
      ${tableRow('สถานะสำนวน', '{สถานะสำนวน}')}
      ${tableRow('ผลคำพิพากษา', '{ผลคำพิพากษา}')}
      ${tableRow('หมายเหตุเพิ่มเติม', '{หมายเหตุ}')}
    </w:tbl>
    ${p('')}
    ${p('จึงเรียนมาเพื่อโปรดพิจารณา', { indent: 720 })}
    ${p('')}
    ${p('ลงชื่อ ....................................................... เจ้าหน้าที่ผู้จัดทำ', { right: true })}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1417" w:right="1134" w:bottom="1134" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  zip.file('[Content_Types].xml', contentTypesXml);
  zip.file('_rels/.rels', rootRelsXml);
  zip.file('word/_rels/document.xml.rels', documentRelsXml);
  zip.file('word/styles.xml', stylesXml);
  zip.file('word/document.xml', documentXml);

  return zip.generate({
    type: 'blob',
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

export function downloadStarterSampleDocx(): void {
  const blob = createStarterSampleDocxBlob();
  downloadBlob(blob, 'แม่แบบตัวอย่าง_บันทึกข้อความ_สารบบอุทธรณ์.docx');
}
