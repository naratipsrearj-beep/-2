import { AppealCase, DailyJudgmentFollowUp, SheetConfig, MonthlyDutyRoster, ActivityLog, WordTemplate, ProsecutorProfile, LegalOfficerProfile, DailyFilingTarget } from '../types/appeal';

const STORAGE_KEY_CASES = 'appeal_tracker_cases_v2';
const STORAGE_KEY_FOLLOWUPS = 'appeal_tracker_followups_v2';
const STORAGE_KEY_SHEET_CONFIG = 'appeal_tracker_sheet_config_v2';
const STORAGE_KEY_DUTY_ROSTERS = 'appeal_tracker_duty_rosters_v2';
const STORAGE_KEY_ACTIVITY_LOGS = 'appeal_tracker_activity_logs_v1';
const STORAGE_KEY_WORD_TEMPLATES = 'appeal_tracker_word_templates_v1';
const STORAGE_KEY_PROSECUTORS = 'appeal_tracker_prosecutors_v1';
const STORAGE_KEY_LEGAL_OFFICERS = 'appeal_tracker_legal_officers_v1';
const STORAGE_KEY_DAILY_FILING_TARGETS = 'appeal_tracker_daily_filing_targets_v1';

// Purge legacy v1 cache to prevent resurrecting deleted cases
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem('appeal_tracker_cases_v1');
    window.localStorage.removeItem('appeal_tracker_followups_v1');
    window.localStorage.removeItem('appeal_tracker_duty_rosters_v1');
  }
} catch {
  // ignore
}

export function getSavedSheetConfig(): SheetConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SHEET_CONFIG);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSheetConfig(config: SheetConfig | null) {
  if (config) {
    localStorage.setItem(STORAGE_KEY_SHEET_CONFIG, JSON.stringify(config));
  } else {
    localStorage.removeItem(STORAGE_KEY_SHEET_CONFIG);
  }
}

export const SAMPLE_CASE_IDS = new Set<string>([
  'case_sample_1',
  'case_sample_2',
  'case_sample_3',
  'case_sample_4',
  'case_sample_severed_1',
  'case_sample_rights_protection',
]);

export function isSampleCaseId(id?: string | null): boolean {
  if (!id) return false;
  return SAMPLE_CASE_IDS.has(id) || id.startsWith('case_sample_');
}

export function getSavedCases(): AppealCase[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CASES);
    if (raw !== null) {
      const parsed: AppealCase[] = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((c) => c && !isSampleCaseId(c.id));
        if (cleaned.length !== parsed.length) {
          saveCases(cleaned);
        }
        return cleaned;
      }
    }
  } catch (e) {
    console.error('Failed to parse saved cases', e);
  }
  return [];
}

export function saveCases(cases: AppealCase[]) {
  const cleanedCases = Array.isArray(cases)
    ? cases.filter((c) => c && !isSampleCaseId(c.id))
    : [];
  try {
    localStorage.setItem(STORAGE_KEY_CASES, JSON.stringify(cleanedCases));
  } catch (err: any) {
    console.warn('localStorage saveCases quota warning, applying safe fallback:', err);
    try {
      // Fallback 1: Keep only the 3 most recent photos in localStorage to free up space
      let photosRetained = 0;
      const sanitized = cleanedCases.map((c) => {
        if (c.judgmentPhotoUrl && c.judgmentPhotoUrl.startsWith('data:')) {
          if (photosRetained < 3) {
            photosRetained++;
            return c;
          }
          // Strip heavy image string from local storage copy (it remains in React state & Firestore)
          return {
            ...c,
            judgmentPhotoUrl: null,
          };
        }
        return c;
      });
      localStorage.setItem(STORAGE_KEY_CASES, JSON.stringify(sanitized));
    } catch (e2) {
      console.warn('Fallback 1 failed, stripping all images from localStorage cache:', e2);
      try {
        // Fallback 2: Strip all base64 images from localStorage so case records are never lost
        const noImages = cleanedCases.map((c) => ({
          ...c,
          judgmentPhotoUrl: null,
        }));
        localStorage.setItem(STORAGE_KEY_CASES, JSON.stringify(noImages));
      } catch (e3) {
        console.error('Critical localStorage failure:', e3);
      }
    }
  }
}

export function getSavedFollowUps(): DailyJudgmentFollowUp[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_FOLLOWUPS);
    if (raw !== null) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('Failed to parse saved followups', e);
  }
  return [];
}

export function saveFollowUps(items: DailyJudgmentFollowUp[]) {
  try {
    localStorage.setItem(STORAGE_KEY_FOLLOWUPS, JSON.stringify(items));
  } catch (err: any) {
    console.warn('localStorage saveFollowUps quota warning, stripping images:', err);
    try {
      const sanitized = items.map((f) => ({
        ...f,
        judgmentPhotoUrl: undefined,
      }));
      localStorage.setItem(STORAGE_KEY_FOLLOWUPS, JSON.stringify(sanitized));
    } catch (e2) {
      console.error('Critical localStorage saveFollowUps error:', e2);
    }
  }
}

export function getSavedDutyRosters(): MonthlyDutyRoster[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DUTY_ROSTERS);
    if (raw !== null) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('Failed to parse saved duty rosters', e);
  }
  return [];
}

export function saveDutyRosters(rosters: MonthlyDutyRoster[]) {
  localStorage.setItem(STORAGE_KEY_DUTY_ROSTERS, JSON.stringify(rosters));
}

function getInitialSampleDutyRosters(): MonthlyDutyRoster[] {
  return [
    {
      id: 'roster_2026_10',
      monthYear: '2026-10',
      monthNameThai: 'ตุลาคม 2569',
      title: 'ตารางเวรชี้คดีและเวรศาล ประจำเดือนตุลาคม 2569 (สำนักงานอัยการพิเศษฝ่ายคดีอาญา / ศาลอาญา)',
      uploadedFileName: 'ตารางเวรชี้_ตุลาคม_2569.pdf',
      uploadedAt: new Date().toISOString(),
      totalDays: 31,
      notes: 'เวรชี้คดีและเวรศาลประจำวัน เริ่มเวลา 08:30 น. - 16:30 น. หากติดราชการศาลอื่นให้ทำบันทึกแจ้งขอสลับเวรล่วงหน้า 1 วัน',
      duties: [
        {
          id: 'duty_2026_10_01',
          date: '2026-10-01',
          dayOfWeek: 'วันพฤหัสบดี',
          isHoliday: false,
          dutyType: 'เวรชี้สองฝ่าย / เวรชี้คดีอาญา',
          officers: [
            {
              name: 'นายสมชาย นิติการ',
              role: 'อัยการประจำกอง (เวรชี้ 1)',
              courtRoom: 'ห้องพิจารณาคดี 801',
              session: 'ตลอดวัน',
              contact: 'ต่อ 4101',
              notes: 'เวรชี้คดีใหม่รอบเช้า-บ่าย',
            },
            {
              name: 'นางสาวกานดา ยุติธรรม',
              role: 'รองอัยการจังหวัด (เวรชี้ 2)',
              courtRoom: 'ห้องพิจารณาคดี 802',
              session: 'ตลอดวัน',
              contact: 'ต่อ 4102',
              notes: 'รับผิดชอบคดีคุ้มครองสิทธิ',
            },
          ],
          notes: 'เปิดทำการปกติ',
        },
        {
          id: 'duty_2026_10_02',
          date: '2026-10-02',
          dayOfWeek: 'วันศุกร์',
          isHoliday: false,
          dutyType: 'เวรชี้สองฝ่าย / เวรชี้คดีอาญา',
          officers: [
            {
              name: 'นายธนพล บุญเจริญ',
              role: 'อัยการจังหวัดประจำสำนักงาน (เวรชี้ 1)',
              courtRoom: 'ห้องพิจารณาคดี 703',
              session: 'ตลอดวัน',
              contact: 'ต่อ 4105',
              notes: 'เวรชี้ประจำวันศุกร์',
            },
            {
              name: 'นิติกร นราธิป',
              role: 'นิติกรชำนาญการ (ผู้ช่วยเวรชี้)',
              courtRoom: 'ห้องพิจารณาคดี 703',
              session: 'ตลอดวัน',
              contact: 'ต่อ 4110',
              notes: 'ประสานงานสำนวนและคุมระยะเวลาอุทธรณ์',
            },
          ],
          notes: 'เวรชี้วันนี้',
        },
        {
          id: 'duty_2026_10_03',
          date: '2026-10-03',
          dayOfWeek: 'วันเสาร์',
          isHoliday: true,
          holidayName: 'วันหยุดราชการประจำสัปดาห์',
          officers: [],
          notes: 'ศาลปิดทำการ',
        },
        {
          id: 'duty_2026_10_04',
          date: '2026-10-04',
          dayOfWeek: 'วันอาทิตย์',
          isHoliday: true,
          holidayName: 'วันหยุดราชการประจำสัปดาห์',
          officers: [],
          notes: 'ศาลปิดทำการ',
        },
        {
          id: 'duty_2026_10_05',
          date: '2026-10-05',
          dayOfWeek: 'วันจันทร์',
          isHoliday: false,
          dutyType: 'เวรชี้สองฝ่าย',
          officers: [
            {
              name: 'นายพีระวัฒน์ ชัยมงคล',
              role: 'อัยการประจำกอง (เวรชี้ 1)',
              courtRoom: 'ห้องพิจารณาคดี 804',
              session: 'ตลอดวัน',
              contact: 'ต่อ 4108',
            },
            {
              name: 'นางสาวสุดารัตน์ เจริญสุข',
              role: 'อัยการประจำกอง (เวรชี้ 2)',
              courtRoom: 'ห้องพิจารณาคดี 805',
              session: 'ตลอดวัน',
              contact: 'ต่อ 4109',
            },
          ],
          notes: 'นัดตรวจพยานหลักฐานและชี้สองฝ่าย',
        },
        {
          id: 'duty_2026_10_06',
          date: '2026-10-06',
          dayOfWeek: 'วันอังคาร',
          isHoliday: false,
          dutyType: 'เวรชี้คดีทั่วไป',
          officers: [
            {
              name: 'นายวรวิทย์ สันติภาพ',
              role: 'อัยการพิเศษ (เวรชี้ 1)',
              courtRoom: 'ห้องพิจารณาคดี 901',
              session: 'ตลอดวัน',
            },
          ],
        },
        {
          id: 'duty_2026_10_13',
          date: '2026-10-13',
          dayOfWeek: 'วันอังคาร',
          isHoliday: true,
          holidayName: 'วันนวมินทรมหาราช',
          officers: [],
          notes: 'วันหยุดราชการ',
        },
        {
          id: 'duty_2026_10_23',
          date: '2026-10-23',
          dayOfWeek: 'วันศุกร์',
          isHoliday: true,
          holidayName: 'วันปิยมหาราช',
          officers: [],
          notes: 'วันหยุดราชการ',
        },
      ],
    },
    {
      id: 'roster_2026_09',
      monthYear: '2026-09',
      monthNameThai: 'กันยายน 2569',
      title: 'ตารางเวรชี้คดีและเวรศาล ประจำเดือนกันยายน 2569',
      uploadedFileName: 'ตารางเวรชี้_กันยายน_2569.pdf',
      uploadedAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
      totalDays: 30,
      notes: 'ตารางเวรชี้คดีประจำเดือนกันยายน 2569',
      duties: [
        {
          id: 'duty_2026_09_15',
          date: '2026-09-15',
          dayOfWeek: 'วันอังคาร',
          isHoliday: false,
          dutyType: 'เวรชี้สองฝ่าย',
          officers: [
            {
              name: 'นายกิตติคุณ นิตยากร',
              role: 'อัยการประจำกอง (เวรชี้ 1)',
              courtRoom: 'ห้องพิจารณา 701',
              session: 'ตลอดวัน',
            },
            {
              name: 'นางสาวพิมพ์ใจ รักษ์ธรรม',
              role: 'รองอัยการจังหวัด (เวรชี้ 2)',
              courtRoom: 'ห้องพิจารณา 702',
              session: 'ตลอดวัน',
            },
          ],
        },
        {
          id: 'duty_2026_09_25',
          date: '2026-09-25',
          dayOfWeek: 'วันศุกร์',
          isHoliday: false,
          dutyType: 'เวรชี้สองฝ่าย',
          officers: [
            {
              name: 'นายธีระพล ศักดิ์สิทธิ์',
              role: 'อัยการจังหวัดประจำสำนักงาน',
              courtRoom: 'ห้องพิจารณา 803',
              session: 'ตลอดวัน',
            },
          ],
        },
      ],
    },
  ];
}

/**
 * ตัวอย่างข้อมูลเริ่มต้นเสมือนจริงตามบริบทคดีความในศาลไทย
 */
function getInitialSampleCases(): AppealCase[] {
  return [
    {
      id: 'case_sample_1',
      filingDate: '2026-06-15',
      blackCaseNo: 'อ.452/2569',
      redCaseNo: 'อ.891/2569',
      receivedNumberS1: '124/2569',
      filingNumberS4: '45/2569',
      prosecutorName: 'นายธนพล บุญเจริญ',
      court: 'ศาลอาญา (รัชดา)',
      plaintiff: 'พนักงานอัยการ สำนักงานอัยการพิเศษฝ่ายคดีอาญา 4',
      defendant: 'นายสมชาย มั่นคง และพวก (จำเลยที่ 1-2)',
      caseType: 'อาญา (ฉ้อโกงประชาชน)',
      hasJudgment: true,
      defendantPlea: 'confessed',
      judgmentDate: '2026-09-04',
      appealDeadline: '2026-10-05', // 1 เดือน (เลื่อนจาก 4 ต.ค. วันอาทิตย์ เป็น 5 ต.ค.)
      isCompleted: false, // ยังไม่เสร็จสิ้น -> เหลือ ~3-4 วัน เตือนด่วนมาก!
      judgmentOutcome: 'จำคุกจำเลยที่ 1 มีกำหนด 3 ปี ปรับ 60,000 บาท ยกฟ้องจำเลยที่ 2',
      responsiblePerson: 'นิติกร นราธิป / อัยการเจ้าของสำนวน',
      notes: 'จำเลยที่ 2 ยกฟ้อง ต้องตรวจสอบว่าจะอุทธรณ์คำพิพากษาในส่วนจำเลยที่ 2 หรือไม่ รีบตรวจร่าง',
      createdAt: '2026-09-04T10:00:00Z',
      updatedAt: '2026-09-04T10:00:00Z',
    },
    {
      id: 'case_sample_severed_1',
      filingDate: '2026-10-02',
      blackCaseNo: 'อ.550/2569',
      receivedNumberS1: '124/2569',
      filingNumberS4: '45/2569',
      court: 'ศาลอาญา (รัชดา)',
      plaintiff: 'พนักงานอัยการ สำนักงานอัยการพิเศษฝ่ายคดีอาญา 4',
      defendant: 'นายสุรชัย มั่นคง (จำเลยที่ 2 - สำนวนที่ศาลแยกฟ้อง)',
      caseType: 'อาญา (ฉ้อโกงประชาชน)',
      hasJudgment: false,
      defendantPlea: 'denied',
      isCompleted: false,
      isSeveredCase: true,
      severedFromCaseId: 'case_sample_1',
      originalBlackCaseNo: 'อ.452/2569',
      originalRedCaseNo: 'อ.891/2569',
      originalReceivedNumberS1: '124/2569',
      originalFilingNumberS4: '45/2569',
      severedOrderDate: '2026-09-04',
      severedDeadlineDate: '2026-10-15',
      severedNotes: 'จำเลยที่ 2 ให้การปฏิเสธ ศาลสั่งให้พนักงานอัยการแยกฟ้องภายใน 15 วัน',
      appointmentType: 'pre_trial',
      appointmentDate: '2026-11-15',
      appointmentTime: '09:00 น.',
      appointmentCourtRoom: 'ห้องพิจารณาคดี 801',
      appointmentNotes: 'นัดตรวจพยานหลักฐาน (สำนวนแยกฟ้อง)',
      judgmentOutcome: 'อยู่ระหว่างนัดพิจารณา (สำนวนที่ศาลแยกฟ้อง)',
      responsiblePerson: 'นายธนพล บุญเจริญ',
      notes: 'สำนวนที่ศาลสั่งแยกฟ้องจากคดีดำ อ.452/2569 เลขรับ ส.1 124/2569 เลขฟ้อง ส.4 45/2569',
      createdAt: '2026-10-02T10:00:00Z',
      updatedAt: '2026-10-02T10:00:00Z',
    },
    {
      id: 'case_sample_rights_protection',
      filingDate: '2026-10-01',
      blackCaseNo: 'อ.780/2569',
      receivedNumberS1: '256/2569',
      filingNumberS4: '89/2569',
      prosecutorName: 'นางสาวกานดา ยุติธรรม',
      court: 'ศาลอาญา',
      plaintiff: 'พนักงานอัยการ สำนักงานอัยการพิเศษฝ่ายคดีอาญา 2',
      defendant: 'นายกิตติศักดิ์ พรหมมินทร์ (จำเลย)',
      caseType: 'อาญา',
      hasJudgment: false,
      defendantPlea: 'denied',
      isCompleted: false,
      appointmentType: 'rights_protection',
      appointmentDate: '2026-10-15',
      appointmentTime: '09:00 น.',
      appointmentCourtRoom: 'ห้องพิจารณาคดี 802',
      appointmentNotes: 'นัดคุ้มครองสิทธิ จำเลยให้การปฏิเสธ ขอปรึกษาทนายความ',
      subsequentAppointments: [
        {
          id: 'sub_appt_1',
          type: 'pre_trial',
          date: '2026-11-10',
          time: '09:00 น.',
          courtRoom: 'ห้อง 802',
          notes: 'นัดพร้อมตรวจพยานหลักฐาน (จำเลยให้การปฏิเสธ)',
        },
        {
          id: 'sub_appt_2',
          type: 'witness_examination',
          date: '2026-12-05',
          time: '09:00 น.',
          courtRoom: 'ห้อง 802',
          notes: 'นัดสืบพยานโจทก์ 3 ปาก',
        },
      ],
      judgmentOutcome: 'อยู่ระหว่างนัดคุ้มครองสิทธิ (จำเลยให้การปฏิเสธ)',
      responsiblePerson: 'อัยการกานดา ยุติธรรม',
      notes: 'จำเลยให้การปฏิเสธ ศาลกำหนดนัดคุ้มครองสิทธิและนัดตรวจพยานหลักฐาน',
      createdAt: '2026-10-01T09:30:00Z',
      updatedAt: '2026-10-01T09:30:00Z',
    },
    {
      id: 'case_sample_2',
      filingDate: '2026-07-20',
      blackCaseNo: 'พ.1205/2569',
      redCaseNo: 'พ.2140/2569',
      receivedNumberS1: '310/2569',
      filingNumberS4: '102/2569',
      court: 'ศาลแพ่งกรุงเทพใต้',
      plaintiff: 'บริษัท สยามพาณิชย์ จำกัด',
      defendant: 'นายธนา รัตนโชติ (จำเลย)',
      caseType: 'แพ่ง (ผิดสัญญาจ้างทำของ)',
      hasJudgment: true,
      judgmentDate: '2026-09-08',
      appealDeadline: '2026-10-08',
      isCompleted: false, // เหลือ 7 วัน!
      judgmentOutcome: 'ให้จำเลยชำระเงิน 1,450,000 บาท พร้อมดอกเบี้ยร้อยละ 5 ต่อปี',
      responsiblePerson: 'ทนายณัฐพล ภักดี',
      notes: 'รอปรึกษาลูกความเรื่องการยื่นอุทธรณ์ประเด็นค่าเสียหายส่วนเกิน',
      createdAt: '2026-09-08T11:30:00Z',
      updatedAt: '2026-09-08T11:30:00Z',
    },
    {
      id: 'case_sample_3',
      filingDate: '2026-08-01',
      blackCaseNo: 'ผบ.339/2569',
      redCaseNo: 'ผบ.512/2569',
      receivedNumberS1: '412/2569',
      filingNumberS4: '135/2569',
      court: 'ศาลแขวงดุสิต',
      plaintiff: 'ธนาคารไทยมั่นคง จำกัด (มหาชน)',
      defendant: 'นางสาวกัญญารัตน์ สุขใจ',
      caseType: 'ผู้บริโภค (สินเชื่อบุคคล)',
      hasJudgment: true,
      judgmentDate: '2026-09-24',
      appealDeadline: '2026-10-26', // เลื่อนเนื่องจาก 24 ต.ค. วันเสาร์
      isCompleted: false,
      judgmentOutcome: 'พิพากษาตามยอมตามสัญญาประนีประนอมยอมความ',
      responsiblePerson: 'นิติกร ปิยวัฒน์',
      notes: 'ระยะเวลาอุทธรณ์ยังเหลืออีกกว่า 20 วัน อยู่ระหว่างร่างตรวจทาน',
      createdAt: '2026-09-24T09:00:00Z',
      updatedAt: '2026-09-24T09:00:00Z',
    },
    {
      id: 'case_sample_4',
      filingDate: '2026-05-10',
      blackCaseNo: 'อ.198/2569',
      redCaseNo: 'อ.310/2569',
      receivedNumberS1: '180/2569',
      filingNumberS4: '62/2569',
      court: 'ศาลจังหวัดนนทบุรี',
      plaintiff: 'พนักงานอัยการจังหวัดนนทบุรี',
      defendant: 'นายวิชัย สุวรรณภูมิ',
      caseType: 'อาญา (พ.ร.บ.จราจรทางบก)',
      hasJudgment: true,
      judgmentDate: '2026-08-20',
      appealDeadline: '2026-09-21',
      isCompleted: true, // เสร็จสิ้นแล้ว -> สำนวนนี้ไม่ต้องแจ้งเตือนอีกต่อไป!
      completedDate: '2026-09-18',
      completionReason: 'no_appeal',
      judgmentOutcome: 'ปรับ 10,000 บาท จำคุก 3 เดือน รอการลงโทษ 2 ปี',
      responsiblePerson: 'อัยการ สมเกียรติ',
      notes: 'ผู้บังคับบัญชามีคำสั่งเด็ดขาดไม่อุทธรณ์ คดีถึงที่สุดเรียบร้อย ไม่ต้องแจ้งเตือนอีก',
      createdAt: '2026-08-20T14:00:00Z',
      updatedAt: '2026-09-18T10:00:00Z',
    },
  ];
}

function getInitialSampleFollowUps(): DailyJudgmentFollowUp[] {
  return [
    {
      id: 'followup_1',
      followUpDate: '2026-10-01', // วันนี้
      caseNumber: 'อ.612/2569 (ศาลอาญา)',
      court: 'ศาลอาญา บัลลังก์ 802',
      plaintiff: 'พนักงานอัยการ',
      defendant: 'นายอัครเดช มีทรัพย์',
      responsiblePerson: 'นิติกร นราธิป',
      hearingTime: '09:00 น.',
      status: 'pending',
      judgmentSummary: 'รอฟังคำพิพากษาเช้านี้',
      transferredToAppealTracker: false,
      notes: 'หากศาลพิพากษาแล้ว ให้นำข้อมูลเข้าสู่ระบบคุมอุทธรณ์ 1 เดือนทันที',
      createdAt: '2026-10-01T08:00:00Z',
    },
    {
      id: 'followup_2',
      followUpDate: '2026-10-01',
      caseNumber: 'พ.489/2569 (ศาลแพ่ง)',
      court: 'ศาลแพ่ง บัลลังก์ 504',
      plaintiff: 'บจก. เอกทวีทรัพย์',
      defendant: 'ห้างหุ้นส่วนจำกัด บุญเจริญ',
      responsiblePerson: 'ทนายณัฐพล',
      hearingTime: '13:30 น.',
      status: 'delivered',
      judgmentSummary: 'ศาลพิพากษาให้จำเลยชำระเงินตามฟ้อง 850,000 บาท',
      transferredToAppealTracker: true,
      notes: 'ลงบันทึกใน Google Sheets เรียบร้อย',
      createdAt: '2026-10-01T14:00:00Z',
    },
    {
      id: 'followup_3',
      followUpDate: '2026-10-02', // วันพรุ่งนี้
      caseNumber: 'ผบ.890/2569 (ศาลแขวงพระนครเหนือ)',
      court: 'ศาลแขวงพระนครเหนือ บัลลังก์ 3',
      plaintiff: 'ธนาคารกรุงสยาม',
      defendant: 'นายสมพร มีชัย',
      responsiblePerson: 'นิติกร ปิยวัฒน์',
      hearingTime: '09:30 น.',
      status: 'pending',
      judgmentSummary: 'เตรียมนัดฟังคำพิพากษาพรุ่งนี้เช้า',
      transferredToAppealTracker: false,
      notes: 'เตรียมประสานงานเจ้าหน้าที่ศาลเพื่อคัดสำเนาคำพิพากษา',
      createdAt: '2026-10-01T16:00:00Z',
    }
  ];
}

export function getSavedActivityLogs(): ActivityLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACTIVITY_LOGS);
    if (raw !== null) {
      const parsed: ActivityLog[] = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed to parse saved activity logs', e);
  }
  const samples = getInitialSampleActivityLogs();
  saveActivityLogs(samples);
  return samples;
}

export function saveActivityLogs(logs: ActivityLog[]) {
  try {
    // Keep max 500 recent logs in local storage
    const trimmed = logs.slice(0, 500);
    localStorage.setItem(STORAGE_KEY_ACTIVITY_LOGS, JSON.stringify(trimmed));
  } catch (err) {
    console.warn('Failed to save activity logs to localStorage:', err);
  }
}

export function getInitialSampleActivityLogs(): ActivityLog[] {
  return [
    {
      id: 'log_init_1',
      timestamp: '2026-10-29T09:15:00.000Z',
      actionType: 'case_completed',
      actionLabel: 'กดเสร็จสิ้นสำนวน',
      actorName: 'เจ้าหน้าที่คุมอุทธรณ์ (PIN)',
      actorRole: 'appeal_officer',
      targetId: 'case_sample_6',
      targetTitle: 'คดีดำ อ.1840/2569',
      details: 'บันทึกเสร็จสิ้นสำนวน: มีคำสั่งไม่อุทธรณ์ / ยุติ (อ.ชญาณี)',
      metadata: {
        blackCaseNo: 'อ.1840/2569',
        prosecutorName: 'อ.ชญาณี',
        court: 'ศาลจังหวัดเพชรบุรี',
        reason: 'no_appeal',
        completionReason: 'มีคำสั่งไม่อุทธรณ์ / ยุติ',
      },
    },
    {
      id: 'log_init_2',
      timestamp: '2026-10-28T14:40:00.000Z',
      actionType: 'deadline_extended',
      actionLabel: 'ขยายระยะเวลาอุทธรณ์',
      actorName: 'ผู้ดูแลระบบ (Admin PIN)',
      actorRole: 'admin',
      targetId: 'case_sample_4',
      targetTitle: 'คดีดำ อ.789/2569',
      details: 'ขยายระยะเวลาอุทธรณ์ครั้งที่ 1 ถึง 15 พ.ย. 2569 (เหตุผล: รอคัดสำเนาคำพิพากษาฉบับเต็ม)',
      metadata: {
        blackCaseNo: 'อ.789/2569',
        court: 'ศาลอาญาคดีทุจริตและประพฤติมิชอบ',
        previousValue: '2026-10-15',
        newValue: '2026-11-15',
        extensionCount: 1,
        reason: 'รอคัดสำเนาคำพิพากษาฉบับเต็ม',
      },
    },
    {
      id: 'log_init_3',
      timestamp: '2026-10-27T11:05:00.000Z',
      actionType: 'permission_changed',
      actionLabel: 'เปลี่ยนแปลงสิทธิ์ผู้ใช้งาน',
      actorName: 'naratipsrearj@gmail.com',
      actorRole: 'admin',
      targetTitle: 'เจ้าหน้าที่คุมอุทธรณ์',
      details: 'เปิดใช้งานการล็อกอินด้วยรหัส PIN สำหรับเจ้าหน้าที่คุมอุทธรณ์ (สิทธิ์กดเสร็จสิ้นและตรวจดูสำนวน)',
      metadata: {
        role: 'appeal_officer',
      },
    },
    {
      id: 'log_init_4',
      timestamp: '2026-10-25T16:20:00.000Z',
      actionType: 'duty_submitted',
      actionLabel: 'เสนอเวรชี้',
      actorName: 'ผู้ดูแลระบบ (Admin PIN)',
      actorRole: 'admin',
      targetId: 'case_sample_1',
      targetTitle: 'คดีดำ อ.452/2569',
      details: 'เสนอสำนวนให้อัยการเวรชี้ตรวจสอบ (อัยการเวรชี้ 1)',
      metadata: {
        blackCaseNo: 'อ.452/2569',
        prosecutorName: 'นายธนพล บุญเจริญ',
      },
    },
  ];
}

export function getSavedWordTemplates(): WordTemplate[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_WORD_TEMPLATES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn('Failed to read saved Word templates:', err);
  }
  return [];
}

export function saveWordTemplates(templates: WordTemplate[]) {
  try {
    localStorage.setItem(STORAGE_KEY_WORD_TEMPLATES, JSON.stringify(templates));
  } catch (err) {
    console.warn('Failed to save Word templates to localStorage:', err);
  }
}

export function getSavedProsecutors(): ProsecutorProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROSECUTORS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn('Failed to read saved prosecutors:', err);
  }
  return [];
}

export function saveProsecutorsToLocal(prosecutors: ProsecutorProfile[]) {
  try {
    localStorage.setItem(STORAGE_KEY_PROSECUTORS, JSON.stringify(prosecutors));
  } catch (err) {
    console.warn('Failed to save prosecutors to localStorage:', err);
  }
}

export function getSavedLegalOfficers(): LegalOfficerProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LEGAL_OFFICERS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn('Failed to read saved legal officers:', err);
  }
  return [];
}

export function saveLegalOfficersToLocal(legalOfficers: LegalOfficerProfile[]) {
  try {
    localStorage.setItem(STORAGE_KEY_LEGAL_OFFICERS, JSON.stringify(legalOfficers));
  } catch (err) {
    console.warn('Failed to save legal officers to localStorage:', err);
  }
}

export function getSavedDailyFilingTargets(): DailyFilingTarget[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DAILY_FILING_TARGETS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn('Failed to read saved daily filing targets:', err);
  }
  return [];
}

export function saveDailyFilingTargetsToLocal(targets: DailyFilingTarget[]) {
  try {
    localStorage.setItem(STORAGE_KEY_DAILY_FILING_TARGETS, JSON.stringify(targets));
  } catch (err) {
    console.warn('Failed to save daily filing targets to localStorage:', err);
  }
}
