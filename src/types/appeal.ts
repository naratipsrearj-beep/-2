export type AppealUrgency = 'overdue' | 'critical' | 'warning' | 'normal' | 'completed' | 'pending_trial' | 'temporarily_discharged';

export type CaseCompletionReason = 
  | 'submitted_appellate' // เสนออัยการศาลสูงแล้ว
  | 'appealed'        // ยื่นอุทธรณ์แล้ว
  | 'no_appeal'       // มีคำสั่งไม่อุทธรณ์ / ยุติ
  | 'finalized'       // คดีถึงที่สุดแล้ว
  | 'settled'         // คู่ความตกลงยอมความกันได้
  | 'other';          // อื่นๆ

export type CourtAppointmentType = 
  | 'none'                  // ไม่มีนัด
  | 'rights_protection'     // นัดคุ้มครองสิทธิ
  | 'investigation'         // นัดสืบเสาะ
  | 'witness_confessed'     // นัดสืบประกอบรับสารภาพ (ม.176)
  | 'judgment'              // นัดฟังคำพิพากษา / คำสั่ง
  | 'mediation'             // นัดไกล่เกลี่ย
  | 'pre_trial'             // นัดพร้อม / ตรวจพยานหลักฐาน
  | 'witness_examination'   // นัดสืบพยาน
  | 'requisition'           // นัดเบิกฟ้อง / สำนวนเบิกฟ้อง
  | 'other';                // นัดอื่นๆ

export interface CaseAppointment {
  id: string;
  type: CourtAppointmentType;
  typeName?: string;
  date: string;               // YYYY-MM-DD
  time?: string;              // e.g. "09:00 น."
  courtRoom?: string;         // e.g. "ห้องพิจารณาคดี 802", "บัลลังก์ 5"
  notes?: string;             // เช่น "นัดสืบพยานโจทก์ 3 ปาก", "ตรวจพยานหลักฐาน"
}

export interface AppealCase {
  id: string;
  filingDate: string;           // วันที่ฟ้อง (YYYY-MM-DD) สำหรับแยกสำนวนรายวัน
  blackCaseNo: string;         // เลขคดีดำ เช่น อ.124/2567
  redCaseNo?: string;          // เลขคดีแดง เช่น อ.456/2567 (อาจยังไม่มีหากยังไม่มีคำพิพากษา)
  receivedNumberS1?: string;   // ข้อมูลเลขรับ ส.1 เช่น 124/2569 หรือ ส.1 124/2569
  filingNumberS4?: string;     // ข้อมูลเลขฟ้อง ส.4 เช่น 45/2569 หรือ ส.4 45/2569
  prosecutorName?: string;     // ชื่ออัยการเจ้าของสำนวน เช่น นายธนพล บุญเจริญ, อัยการจังหวัดประจำสำนักงาน
  court: string;               // ศาล เช่น ศาลอาญา, ศาลจังหวัดเชียงใหม่
  plaintiff: string;           // โจทก์
  defendant: string;           // จำเลย
  caseType: string;            // ประเภทคดี (อาญา, แพ่ง, ผู้บริโภค, คดีปกครอง, แรงงาน)
  
  // สถานะคำพิพากษาและคำให้การจำเลย
  hasJudgment?: boolean;       // จริง = มีคำพิพากษาแล้ว (คุมระยะเวลาอุทธรณ์ 1 เดือน), เท็จ = ยังไม่มีคำพิพากษา (อยู่ระหว่างพิจารณา/จำเลยปฏิเสธ)
  defendantPlea?: 'denied' | 'confessed' | 'pending'; // คำให้การจำเลย: ปฏิเสธ / รับสารภาพ / รอนัด
  
  // สถานะสำนวนในการพิจารณาของศาล (รองรับกรณีคุมสำนวนที่จะฟ้องในวันไว้ก่อนโดยยังไม่เลือกสถานะ)
  courtStageStatus?: 'unspecified' | 'confessed' | 'rights_protection' | 'requisition' | 'other' | 'severed' | 'temporarily_discharged';
  isUnspecifiedStage?: boolean; // จริง = ยังไม่เลือกสถานะสำนวน (คุมสำนวนที่จะฟ้องในวันไว้ก่อน มีแถบสีแดงเตือน)

  judgmentDate?: string;       // วันที่พิพากษา (YYYY-MM-DD) (ไม่บังคับหากมีนัด/จำเลยปฏิเสธ)
  appealDeadline?: string;     // วันครบกำหนดอุทธรณ์ 1 เดือน (YYYY-MM-DD) (คำนวณเมื่อมีคำพิพากษา)
  extendedDeadline?: string;   // วันที่ขอขยายเวลาอุทธรณ์ไว้ (ถ้ามี)
  extensionCount?: number;     // ขยายครั้งที่
  isCompleted: boolean;        // สถานะ: เสร็จสิ้นแล้วหรือไม่ (ถ้าจริง จะหยุดเตือนทันที)
  completedDate?: string;      // วันที่กดเสร็จสิ้น
  completionReason?: CaseCompletionReason;
  // กรณีพิเศษเฉพาะ อัยการเจ้าของสำนวน อ.กุลชาติ:
  // หากกดเสร็จสิ้นแล้ว ก็ยังให้เตือนตอนก่อนครบอุทธรณ์ 5 วันอยู่ จนกว่าจะกดยืนยันว่าสำนวนไม่อุทธรณ์แล้ว
  isNoAppealConfirmed?: boolean; // ยืนยันว่าสำนวนไม่อุทธรณ์แล้ว (เฉพาะ อ.กุลชาติ จะหยุดเตือนเมื่อเป็น true)
  noAppealConfirmedAt?: string; // วันที่กดยืนยันไม่อุทธรณ์
  judgmentDateGapConfirmed?: boolean; // ยืนยันแล้วว่าวันพิพากษา (ที่ห่างจากวันฟ้องเกิน 5 วัน) ถูกต้องตามจริง
  judgmentDateGapConfirmedAt?: string; // วันที่กดยืนยันวันพิพากษาถูกต้อง
  severedAlertDismissed?: boolean; // หยุดแจ้งเตือนแยกฟ้อง (เช่น ศาลไม่ได้สั่งแยกฟ้อง)
  severedAlertDismissedAt?: string; // วันที่กดหยุดแจ้งเตือนแยกฟ้อง
  severedAlertDismissedReason?: string; // เหตุผลการหยุดแจ้งเตือนแยกฟ้อง
  judgmentOutcome?: string;    // ผลคำพิพากษาโดยย่อ (เช่น ยกฟ้อง, ลงโทษตามฟ้อง, จำคุก 2 ปี)
  responsiblePerson: string;   // อัยการเจ้าของสำนวน
  notes?: string;              // หมายเหตุเพิ่มเติม
  
  // เสนอเวรชี้ (หากกดแล้วยังคงคุมระยะเวลาอุทธรณ์อยู่จนกว่าจะกดเสร็จสิ้น)
  isSubmittedToDuty?: boolean;         // เสนอเวรชี้แล้วหรือไม่
  submittedToDutyDate?: string;       // วันที่เสนอเวรชี้ (YYYY-MM-DD)
  submittedToDutyOfficer?: string;    // ชื่ออัยการเวรชี้ที่เสนอ
  submittedToDutyNotes?: string;      // หมายเหตุการเสนอเวรชี้
  
  // สำนวนจำหน่ายคดีออกจากสารบบชั่วคราว เนื่องจากจำเลยหลบหนี (ไม่ต้องคุมสำนวนอุทธรณ์ระหว่างหลบหนี)
  isTemporarilyDischarged?: boolean;            // จำหน่ายคดีชั่วคราว (เนื่องจากจำเลยหลบหนี)
  temporaryDischargeDate?: string;             // วันที่สั่งจำหน่ายคดีชั่วคราว (YYYY-MM-DD)
  temporaryDischargeReason?: string;           // เหตุผลการจำหน่ายคดี (ค่าเริ่มต้น: จำเลยหลบหนี / ออกหมายจับ)
  arrestWarrantNo?: string;                    // หมายจับเลขที่ / รายละเอียดหมายจับ
  arrestWarrantDate?: string;                  // วันที่ออกหมายจับ (YYYY-MM-DD)
  recapturedDate?: string;                     // วันที่จับกุมตัวจำเลยได้ (เมื่อกลับมาคุมอุทธรณ์)
  temporaryDischargeNotes?: string;            // หมายเหตุเพิ่มเติม
  
  // สำนวนเบิกฟ้อง และวันนัดเบิกฟ้อง
  isRequisitionCase?: boolean;        // เป็นสำนวนเบิกฟ้องหรือไม่
  requisitionDate?: string;          // วันที่เบิกฟ้อง (YYYY-MM-DD)
  requisitionNotes?: string;         // หมายเหตุการเบิกฟ้อง เช่น เบิกตัวจากเรือนจำ

  // สำนวนที่ศาลแยกฟ้อง (Severed / Split Prosecution Case)
  isSeveredCase?: boolean;           // เป็นสำนวนที่ศาลสั่งแยกฟ้องหรือไม่
  severedFromCaseId?: string;        // ID ของสำนวนคดีเดิมที่ถูกศาลสั่งแยกฟ้อง
  originalBlackCaseNo?: string;      // เลขคดีดำเดิมที่ศาลสั่งแยกฟ้อง เช่น อ.120/2569
  originalRedCaseNo?: string;        // เลขคดีแดงเดิม (ถ้ามี)
  originalReceivedNumberS1?: string;// เลขรับ ส.1 ของสำนวนเดิม
  originalFilingNumberS4?: string;  // เลขฟ้อง ส.4 ของสำนวนเดิม
  severedOrderDate?: string;         // วันที่ศาลมีคำสั่งให้แยกฟ้อง
  severedDeadlineDate?: string;      // กำหนดเวลายื่นฟ้องใหม่ตามคำสั่งศาล (เช่น ภายใน 7 วัน หรือ 15 วัน)
  severedNotes?: string;             // หมายเหตุการแยกฟ้อง เช่น จำเลยที่ 2 ให้การปฏิเสธ ศาลสั่งให้แยกฟ้อง

  // กรณีจำเลยหลายคน: บางคนรับสารภาพ บางคนปฏิเสธ และศาลสั่งแยกฟ้อง (ป.วิ.อ. ม.176)
  hasMultipleDefendants?: boolean;   // มีกรณีจำเลยหลายคน
  hasPartialDenial?: boolean;        // บางคนให้การปฏิเสธ (ในขณะที่บางคนรับสารภาพ)
  confessedDefendants?: string;     // รายชื่อจำเลยที่รับสารภาพ (เช่น จำเลยที่ 1)
  deniedDefendants?: string;        // รายชื่อจำเลยที่ปฏิเสธ (เช่น จำเลยที่ 2)
  hasPendingSeveredFiling?: boolean; // ศาลมีคำสั่งให้พนักงานอัยการแยกฟ้องจำเลยที่ปฏิเสธ
  severedFilingDaysLimit?: number;  // กำหนดระยะเวลายื่นแยกฟ้องตามคำสั่งศาล (เช่น 7 วัน หรือ 15 วัน)
  severedFilingOrderDate?: string;  // วันที่ศาลมีคำสั่งให้แยกฟ้อง (YYYY-MM-DD)
  severedFilingDeadline?: string;   // วันครบกำหนดยื่นแยกฟ้อง (YYYY-MM-DD)
  isSeveredFilingCompleted?: boolean;// ดำเนินการแยกฟ้องจำเลยที่ปฏิเสธแล้วหรือไม่ (แยกจาก isCompleted ของสำนวนแรกเด็ดขาด)
  severedFilingCompletedDate?: string; // วันที่ดำเนินการยื่นแยกฟ้องเสร็จ (YYYY-MM-DD)
  severedNewBlackCaseNo?: string;   // เลขคดีดำของสำนวนที่แยกฟ้องใหม่ (เช่น อ.125/2569)
  severedNewCaseId?: string;        // ID ของสำนวนคดีใหม่ที่แยกฟ้องแล้ว

  // นัดของศาลในสำนวน (นัดแรก / นัดปัจจุบัน เช่น นัดคุ้มครองสิทธิ)
  appointmentType?: CourtAppointmentType;
  appointmentTypeName?: string;        // ชื่อระบุกรณีเลือก "นัดอื่นๆ"
  appointmentDate?: string;            // วันที่นัด (YYYY-MM-DD)
  appointmentTime?: string;            // เวลานัด เช่น 09:00 น.
  appointmentCourtRoom?: string;       // ห้องพิจารณา/บัลลังก์
  appointmentNotes?: string;           // รายละเอียดของนัด

  // รายการวันนัดต่อๆ ไป (Subsequent Court Appointments)
  subsequentAppointments?: CaseAppointment[];

  sheetRowIndex?: number;      // ตำแหน่งแถวใน Google Sheets (ถ้าเชื่อมต่อ)
  googleCalendarEventId?: string; // รหัสนัดหมายใน Google Calendar
  googleDocId?: string;        // รหัสเอกสาร Google Docs
  googleDocUrl?: string;       // ลิงก์เปิด Google Docs
  fullJudgmentText?: string;   // เนื้อหาคำพิพากษาฉบับเต็มที่กรอกลง Google Docs
  
  // การตรวจทานและภาพถ่ายคำพิพากษา
  judgmentPhotoUrl?: string | null;     // ภาพถ่ายคำพิพากษา (data URL / object URL)
  judgmentPhotoName?: string;          // ชื่อไฟล์ภาพถ่าย
  judgmentVerified?: boolean;          // ยืนยันการตรวจทานแล้วหรือไม่
  judgmentVerifiedBy?: string;         // ผู้ตรวจทานคำพิพากษา
  judgmentRecheckNotes?: string;       // บันทึกการตรวจทาน
  
  createdAt: string;
  updatedAt: string;
}

export interface DailyFilingDocConfig {
  filingDate: string;
  docId: string;
  docTitle: string;
  docUrl: string;
  lastUpdatedAt: string;
}

export type FollowUpStatus = 
  | 'pending'            // รอฟังคำพิพากษา
  | 'delivered'          // ศาลอ่านคำพิพากษาแล้ว
  | 'postponed'          // เลื่อนนัดอ่านคำพิพากษา
  | 'completed';         // ดำเนินการเรียบร้อย

export interface DailyJudgmentFollowUp {
  id: string;
  followUpDate: string;         // วันที่ต้องตามคำพิพากษา (YYYY-MM-DD)
  caseNumber: string;           // เลขคดีดำ/แดง
  court: string;                // ศาล
  plaintiff: string;            // โจทก์
  defendant: string;            // จำเลย
  responsiblePerson: string;    // ผู้รับผิดชอบ/เจ้าหน้าที่
  hearingTime?: string;         // เวลา เช่น 09:00 น.
  status: FollowUpStatus;       // สถานะ
  judgmentSummary?: string;     // ผลคำพิพากษาหรือผลการติดตาม
  appointmentType?: CourtAppointmentType; // นัดคุ้มครองสิทธิ, สืบเสาะ หรืออื่นๆ
  appointmentTypeName?: string;        // ระบุกรณีเลือกอื่นๆ
  appointmentDate?: string;            // วันที่นัด
  transferredToAppealTracker?: boolean; // ส่งต่อไปยังระบบคุมอุทธรณ์แล้วหรือยัง
  notes?: string;               // หมายเหตุ
  judgmentPhotoUrl?: string | null;     // ภาพถ่ายคำพิพากษา (data URL / object URL)
  judgmentPhotoName?: string;          // ชื่อไฟล์ภาพถ่าย
  judgmentVerified?: boolean;          // ยืนยันการตรวจทานแล้วหรือไม่
  judgmentVerifiedBy?: string;         // ผู้ตรวจทานคำพิพากษา
  judgmentRecheckNotes?: string;       // บันทึกการตรวจทาน
  sheetRowIndex?: number;
  createdAt: string;
}

export interface SheetConfig {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  lastSyncedAt?: string;
}

// ==================== ตารางเวรชี้ (Duty Roster) ====================
export interface DutyOfficerEntry {
  name: string;                // ชื่อ-สกุล เช่น "นายสมชาย นิติการ"
  role?: string;               // เช่น "อัยการเวรชี้ 1", "อัยการเวรชี้ 2", "นิติกรเวร"
  courtRoom?: string;          // เช่น "ห้องพิจารณาคดี 8", "บัลลังก์ 4"
  session?: string;            // เช่น "เช้า", "บ่าย", "ตลอดวัน"
  contact?: string;            // เบอร์โทรศัพท์ / โทรภายใน
  notes?: string;              // หมายเหตุ เช่น "สลับเวรกับนาย...", "แทน"
}

export interface DailyDutyRecord {
  id: string;
  date: string;                // YYYY-MM-DD เช่น "2026-10-02"
  dayOfWeek?: string;          // เช่น "วันศุกร์"
  isHoliday?: boolean;         // วันหยุดราชการ / ศาลปิดทำการ
  holidayName?: string;        // เช่น "วันปิยมหาราช"
  dutyType?: string;           // เช่น "เวรชี้สองฝ่าย", "เวรชี้คดี", "เวรศาล"
  officers: DutyOfficerEntry[];// รายชื่อผู้เป็นเวรชี้ในวันนั้น
  notes?: string;              // หมายเหตุประจำวัน
}

export interface MonthlyDutyRoster {
  id: string;                  // รหัสประจำตารางเวร เช่น "roster_2026_10"
  monthYear: string;           // รหัสเดือน เช่น "2026-10"
  monthNameThai: string;       // ชื่อเดือนภาษาไทย เช่น "ตุลาคม 2569"
  title: string;               // หัวข้อตาราง เช่น "ตารางเวรชี้คดีและเวรศาล ประจำเดือนตุลาคม 2569"
  uploadedFileName?: string;   // ชื่อไฟล์ PDF / ภาพต้นฉบับ
  uploadedAt: string;          // วันที่และเวลาที่อัปโหลด/วิเคราะห์
  totalDays: number;           // จำนวนวันในตาราง
  duties: DailyDutyRecord[];   // ข้อมูลเวรชี้แต่ละวัน
  notes?: string;              // ข้อกำหนดทั่วไปหรือคำแนะนำจากตารางเวร
}

// ==================== บันทึกประวัติการทำงาน (Activity Log & Audit Trail) ====================
export type ActivityActionType =
  | 'case_completed'          // กดเสร็จสิ้นสำนวน
  | 'case_completion_undone'  // ยกเลิกเสร็จสิ้นสำนวน
  | 'deadline_extended'       // ขยายระยะเวลาอุทธรณ์
  | 'deadline_reverted'       // ยกเลิกการขยายเวลาอุทธรณ์
  | 'permission_changed'      // เปลี่ยนแปลงสิทธิ์ผู้ใช้งาน (เพิ่ม/ถอดถอนผู้ร่วมแก้ไข หรือ จนท.คุมอุทธรณ์)
  | 'permission_approved'     // อนุมัติคำขอสิทธิ์แก้ไข
  | 'permission_rejected'     // ปฏิเสธคำขอสิทธิ์แก้ไข
  | 'admin_pin_changed'       // เปลี่ยนแปลงรหัสผ่าน PIN ผู้ดูแลระบบ
  | 'pin_login'               // เข้าสู่ระบบด้วยรหัส PIN (เครื่องล่าสุด)
  | 'case_created'            // เพิ่มสำนวนคดีใหม่
  | 'case_updated'            // แก้ไขข้อมูลสำนวนคดี
  | 'case_deleted'            // ลบสำนวนคดี
  | 'case_reverted'           // ย้อนกลับข้อมูลสำนวนคดี
  | 'case_restored'           // กู้คืนสำนวนคดีที่ลบไป
  | 'duty_submitted'          // เสนอเวรชี้
  | 'duty_cancelled'          // ยกเลิกการเสนอเวรชี้
  | 'judgment_recorded'       // บันทึกคำพิพากษา
  | 'judgment_verified'       // ตรวจทานคำพิพากษา
  | 'roster_uploaded'         // อัปโหลดตารางเวรชี้
  | 'word_template_uploaded'  // อัปโหลดแม่แบบ Word (.docx)
  | 'word_template_deleted'   // ลบแม่แบบ Word (.docx)
  | 'prosecutor_added'        // เพิ่มชื่ออัยการในระบบ
  | 'prosecutor_deleted'      // ลบชื่ออัยการออกจากระบบ
  | 'legal_officer_added'     // เพิ่มชื่อนิติกรในระบบ
  | 'legal_officer_deleted'   // ลบชื่อนิติกรออกจากระบบ
  | 'daily_filing_target_updated' // กำหนด/แก้ไขปริมาณสำนวนที่ฟ้องประจำวัน
  | 'severed_filing_completed'    // บันทึกยื่นแยกฟ้องจำเลยที่ปฏิเสธเสร็จสิ้น (แยกจากสำนวนแรก)
  | 'other';

export interface ActivityLog {
  id: string;
  timestamp: string;          // ISO string e.g. "2026-10-29T14:32:00.000Z"
  actionType: ActivityActionType;
  actionLabel: string;        // ภาษาไทย เช่น "กดเสร็จสิ้นสำนวน", "ขยายระยะเวลาอุทธรณ์"
  actorName: string;          // เช่น "ผู้ดูแลระบบ (Admin PIN)", "naratipsrearj@gmail.com", "จนท.คุมอุทธรณ์ (PIN)"
  actorEmail?: string;
  actorRole: 'admin' | 'editor' | 'appeal_officer' | 'viewer';
  targetId?: string;          // เช่น case id หรือ permission request id
  targetTitle?: string;       // เช่น "คดีดำ อ.1840/2569", "somchai@law.go.th"
  details: string;            // รายละเอียดของสิ่งที่ดำเนินการ
  metadata?: {
    blackCaseNo?: string;
    redCaseNo?: string;
    court?: string;
    prosecutorName?: string;
    previousValue?: string;
    newValue?: string;
    reason?: string;
    extensionCount?: number;
    completionReason?: string;
    [key: string]: any;
  };
}

// ==================== ระบบประวัติเวอร์ชันและการย้อนกลับข้อมูล (Case Revision & Rollback) ====================
export interface CaseFieldDiff {
  field: string;
  fieldLabel: string;
  oldValue: any;
  newValue: any;
  oldValueFormatted: string;
  newValueFormatted: string;
}

export interface CaseRevision {
  id: string;
  caseId: string;
  blackCaseNo: string;
  redCaseNo?: string;
  court?: string;
  prosecutorName?: string;
  timestamp: string;          // ISO string
  editorName: string;         // ผู้ทำการแก้ไข/ย้อนกลับ
  editorRole: string;
  editorEmail?: string;
  actionType: 'edit' | 'judgment' | 'extension' | 'completion' | 'revert' | 'status_change' | 'other';
  actionTitle: string;        // เช่น "แก้ไขข้อมูลสำนวน", "บันทึกคำพิพากษา", "ย้อนกลับข้อมูล"
  changeSummary: string;      // สรุปสิ่งที่เปลี่ยนแปลง เช่น "เปลี่ยนวันพิพากษา, แก้ไขชื่ออัยการ"
  diffs: CaseFieldDiff[];     // รายการฟิลด์ที่มีการเปลี่ยนแปลง
  snapshotBefore: AppealCase; // ข้อมูลสำนวนก่อนแก้ไข (พร้อมให้กดย้อนกลับ)
  snapshotAfter: AppealCase;  // ข้อมูลสำนวนหลังแก้ไข
}

export interface DeletedCaseBackup {
  id: string;
  caseId: string;
  blackCaseNo: string;
  redCaseNo?: string;
  court?: string;
  deletedAt: string;          // ISO string
  deletedBy: string;
  deletedRole: string;
  caseData: AppealCase;       // ข้อมูลสำนวนเต็มที่สามารถกู้คืนกลับมาได้
}

// ==================== ระบบแม่แบบเอกสาร Microsoft Word (.docx Template) ====================
export interface WordTemplate {
  id: string;
  name: string;                        // ชื่อแบบฟอร์ม เช่น "บันทึกข้อความเสนอเวรชี้", "ใบปะหน้าสำนวน"
  category: string;                    // หมวดหมู่ เช่น "คำร้อง/ศาล", "บันทึกข้อความ", "ปะหน้า/สารบบ", "ทั่วไป"
  description?: string;                // คำอธิบายแบบฟอร์ม
  fileName: string;                    // ชื่อไฟล์ .docx ต้นฉบับ
  fileSize: number;                    // ขนาดไฟล์ต้นฉบับเป็น bytes
  contentBase64: string;               // ไฟล์ .docx เข้ารหัส Base64
  detectedPlaceholders: string[];      // รายการตัวแปร {xxx} ที่ตรวจพบในไฟล์ Word
  defaultOutputNamePattern?: string;   // รูปแบบชื่อไฟล์เมื่อดาวน์โหลด
  uploadedBy?: string;
  uploadedAt: string;
  updatedAt: string;
}

// ==================== ทำเนียบรายชื่ออัยการในระบบ (Prosecutor Directory) ====================
export interface ProsecutorProfile {
  id: string;
  fullName: string;          // ชื่อ-สกุลเต็ม เช่น "นายธนพล บุญเจริญ"
  shortName?: string;        // ชื่อย่อ/คีย์ลัด เช่น "ธพ", "กช", "อ.ก"
  position?: string;         // ตำแหน่ง (ไม่บังคับ) เช่น "อัยการจังหวัดประจำสำนักงานอัยการสูงสุด"
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

// ==================== ทำเนียบรายชื่อนิติกรในระบบ (Legal Officer Directory) ====================
export interface LegalOfficerProfile {
  id: string;
  fullName: string;          // ชื่อ-สกุลเต็ม เช่น "นายสมชาย ใจดี"
  shortName?: string;        // ชื่อย่อ/คีย์ลัด เช่น "สช", "นร"
  position?: string;         // ตำแหน่ง (ไม่บังคับ) เช่น "นิติกรชำนาญการ"
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

// ==================== ปริมาณสำนวนที่ฟ้องประจำวัน (Daily Filing Target) ====================
export interface DailyFilingTarget {
  filingDate: string;        // วันที่ยื่นฟ้อง (YYYY-MM-DD) ใช้เป็น Doc ID ด้วย
  expectedCount: number;     // ปริมาณสำนวนที่ฟ้องในวันนั้น (เป้าหมาย)
  updatedBy?: string;        // ผู้บันทึกหรือแก้ไขล่าสุด
  updatedAt: string;         // ISO timestamp
}
