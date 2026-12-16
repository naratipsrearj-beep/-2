import React from 'react';
import { User } from 'firebase/auth';
import { FileSpreadsheet, FileText, Scale, ExternalLink, RefreshCw, LogIn, LogOut, CheckCircle2, ShieldAlert, UserCheck, Shield, Users, Lock, Sparkles, KeyRound, Download, Eye, History, RotateCcw, Type, Undo2, Redo2, Bell, BellRing, BellOff } from 'lucide-react';
import { SheetConfig } from '../types/appeal';
import { AppAuthUser } from '../services/auth';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  user: User | AppAuthUser | null;
  token: string | null;
  role?: 'admin' | 'editor' | 'appeal_officer' | 'viewer';
  pendingRequestsCount?: number;
  activityLogsCount?: number;
  revisionsCount?: number;
  sheetConfig: SheetConfig | null;
  todayDutyOfficer?: string;
  onOpenDutyRoster?: () => void;
  onLogin: () => void;
  onOpenAdminPinLogin?: () => void;
  onLogout: () => void;
  onOpenSheetSettings: () => void;
  onOpenPermissionsModal?: () => void;
  onRequestEditPermission?: () => void;
  onSync: () => void;
  isSyncing: boolean;
  onPushLocalToCloud?: () => void;
  isPushingLocal?: boolean;
  onDownloadBackup?: () => void;
  onOpenBackupViewer?: () => void;
  onOpenActivityLog?: () => void;
  onOpenRevisions?: () => void;
  onUndo?: () => void;
  undoCount?: number;
  lastUndoLabel?: string;
  onRedo?: () => void;
  redoCount?: number;
  lastRedoLabel?: string;
  connectionStatus?: 'connected' | 'error' | 'connecting';
  firebaseProjectId?: string;
  onOpenRulesGuide?: () => void;
  onOpenWordTemplates?: () => void;
  wordTemplatesCount?: number;
  onOpenProsecutors?: () => void;
  prosecutorsCount?: number;
  onOpenLegalOfficers?: () => void;
  legalOfficersCount?: number;
  onOpenBrowserNotifications?: () => void;
  browserNotificationActive?: boolean;
  browserNotificationEligibleCount?: number;
  browserNotificationPermission?: 'granted' | 'denied' | 'default' | 'unsupported';
}

export const Header: React.FC<HeaderProps> = ({
  user,
  role = 'viewer',
  pendingRequestsCount = 0,
  activityLogsCount = 0,
  revisionsCount = 0,
  sheetConfig,
  todayDutyOfficer,
  onOpenDutyRoster,
  onLogin,
  onOpenAdminPinLogin,
  onLogout,
  onOpenSheetSettings,
  onOpenPermissionsModal,
  onRequestEditPermission,
  onSync,
  isSyncing,
  onPushLocalToCloud,
  isPushingLocal = false,
  onDownloadBackup,
  onOpenBackupViewer,
  onOpenActivityLog,
  onOpenRevisions,
  onUndo,
  undoCount = 0,
  lastUndoLabel,
  onRedo,
  redoCount = 0,
  lastRedoLabel,
  connectionStatus = 'connected',
  firebaseProjectId = 'naratipsrearj',
  onOpenRulesGuide,
  onOpenWordTemplates,
  wordTemplatesCount = 0,
  onOpenProsecutors,
  prosecutorsCount = 0,
  onOpenLegalOfficers,
  legalOfficersCount = 0,
  onOpenBrowserNotifications,
  browserNotificationActive = false,
  browserNotificationEligibleCount = 0,
  browserNotificationPermission = 'default',
}) => {
  // วันที่ปัจจุบันแบบไทย
  const todayDateThai = new Intl.DateTimeFormat('th-TH', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const isPinAdmin = Boolean((user as AppAuthUser)?.isPinAdmin);
  const isPinAppealOfficer = Boolean((user as AppAuthUser)?.isPinAppealOfficer);

  // UI scale setting ('compact' | 'normal' | 'large' | 'xlarge'), defaulting to 'compact'
  const [fontSize, setFontSizeState] = React.useState<'compact' | 'normal' | 'large' | 'xlarge'>(() => {
    const saved = localStorage.getItem('app_ui_scale');
    if (saved === 'compact' || saved === 'normal' || saved === 'large' || saved === 'xlarge') {
      return saved;
    }
    return 'compact';
  });

  const handleSetFontSize = (size: 'compact' | 'normal' | 'large' | 'xlarge') => {
    setFontSizeState(size);
    document.documentElement.setAttribute('data-font-size', size);
    localStorage.setItem('app_ui_scale', size);
  };

  React.useEffect(() => {
    document.documentElement.setAttribute('data-font-size', fontSize);
  }, [fontSize]);

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-40 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          {/* Logo & Title */}
          <div className="flex items-center space-x-3.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center shadow-lg shadow-amber-500/20 text-white flex-shrink-0">
              <Scale className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold font-['Prompt'] tracking-tight text-white">
                  ระบบคุมระยะเวลาอุทธรณ์ 1 เดือน
                </h1>
                {connectionStatus === 'connected' ? (
                  <span
                    className="bg-emerald-500/20 text-emerald-300 text-[11px] font-medium px-2 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1.5"
                    title={`เชื่อมต่อ Firebase Project ${firebaseProjectId} สำเร็จ ข้อมูลเรียลไทม์`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Real-time Live ({firebaseProjectId})</span>
                  </span>
                ) : connectionStatus === 'error' ? (
                  <button
                    type="button"
                    onClick={onOpenRulesGuide}
                    className="bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-rose-500/40 flex items-center gap-1.5 cursor-pointer transition shadow-xs"
                    title="คลิกเพื่อดูวิธีแก้ไข Security Rules ใน Firebase Console"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-400 animate-bounce" />
                    <span>⚠️ Firebase ติดสิทธิ์ Rules (คลิกดูวิธีแก้)</span>
                  </button>
                ) : (
                  <span className="bg-amber-500/20 text-amber-300 text-[11px] font-medium px-2 py-0.5 rounded-full border border-amber-500/30 flex items-center gap-1">
                    <RefreshCw className="w-3 h-3 text-amber-400 animate-spin" />
                    <span>กำลังเชื่อมต่อ...</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                <span>{todayDateThai}</span>
                <span className="text-slate-600">•</span>
                <span>เตือนก่อนครบกำหนด ป้องกันขาดอุทธรณ์</span>
              </p>
            </div>
          </div>

          {/* Right Side: Font Size, Duty Officer, Google Sheets Connection & Auth */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Font Size / UI Scale Adjuster (ปรับขนาด UI) */}
            <div
              className="inline-flex items-center bg-slate-800/90 border border-slate-700/80 rounded-lg p-0.5 text-xs text-slate-300 shadow-2xs"
              title="ปรับขนาดหน้าจอและตัวอักษร UI"
            >
              <div className="px-1.5 py-0.5 text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                <Type className="w-3 h-3 text-amber-400" />
                <span className="hidden sm:inline">ขนาด:</span>
              </div>
              <button
                type="button"
                onClick={() => handleSetFontSize('compact')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition cursor-pointer ${
                  fontSize === 'compact'
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="ขนาดเล็กกะทัดรัด (ค่าเริ่มต้น)"
              >
                เล็ก
              </button>
              <button
                type="button"
                onClick={() => handleSetFontSize('normal')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition cursor-pointer ${
                  fontSize === 'normal'
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="ขนาดปกติ"
              >
                ปกติ
              </button>
              <button
                type="button"
                onClick={() => handleSetFontSize('large')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition cursor-pointer ${
                  fontSize === 'large'
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="ขนาดใหญ่ขึ้น อ่านสบายตา"
              >
                ใหญ่
              </button>
              <button
                type="button"
                onClick={() => handleSetFontSize('xlarge')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition cursor-pointer ${
                  fontSize === 'xlarge'
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="ขนาดใหญ่พิเศษ"
              >
                ใหญ่+
              </button>
            </div>

            {/* PWA Desktop / Mobile Install Button */}
            <PWAInstallButton />

            {/* Browser Desktop Notifications Button */}
            {onOpenBrowserNotifications && (
              <button
                type="button"
                onClick={onOpenBrowserNotifications}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition border cursor-pointer whitespace-nowrap ${
                  browserNotificationActive
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border-emerald-400/50'
                    : browserNotificationPermission === 'denied'
                    ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border-rose-400/50'
                    : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border-amber-400/40'
                }`}
                title={
                  browserNotificationActive
                    ? `เปิดรับการแจ้งเตือนเดสก์ท็อปแล้ว (ใกล้ครบอุทธรณ์ 3 วัน / 1 วัน)${browserNotificationEligibleCount > 0 ? ` • มี ${browserNotificationEligibleCount} คดีเข้าเกณฑ์วันนี้` : ''}`
                    : browserNotificationPermission === 'denied'
                    ? 'เบราว์เซอร์ปิดกั้นการแจ้งเตือนเดสก์ท็อป — คลิกเพื่อดูวิธีเปิดใช้งาน'
                    : 'ตั้งค่าและเปิดการแจ้งเตือนเดสก์ท็อป (Browser Notification) สำหรับคดีใกล้ครบอุทธรณ์ 3 วัน / 1 วัน'
                }
              >
                {browserNotificationActive ? (
                  <BellRing className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                ) : browserNotificationPermission === 'denied' ? (
                  <BellOff className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                ) : (
                  <Bell className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {browserNotificationActive ? 'แจ้งเตือนเปิดอยู่' : 'แจ้งเตือนเดสก์ท็อป'}
                </span>
                <span className="sm:hidden">แจ้งเตือน</span>
                {browserNotificationEligibleCount > 0 && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums leading-none ${
                      browserNotificationActive
                        ? 'bg-rose-500 text-white'
                        : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {browserNotificationEligibleCount > 99 ? '99+' : browserNotificationEligibleCount}
                  </span>
                )}
              </button>
            )}

            {/* Today Duty Officer Pill */}
            {todayDutyOfficer && (
              <button
                onClick={onOpenDutyRoster}
                className="flex items-center gap-1.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 px-2.5 py-1 rounded-lg text-xs font-medium transition"
                title="คลิกเพื่อเปิดดูตารางเวรชี้ประจำเดือน"
              >
                <UserCheck className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline text-amber-200/80">เวรชี้วันนี้:</span>
                <span className="font-semibold text-amber-200 max-w-[130px] truncate">{todayDutyOfficer}</span>
              </button>
            )}

            {/* Sheet Link / Status */}
            {sheetConfig ? (
              <div className="flex items-center bg-slate-800/80 border border-slate-700/80 rounded-lg p-1 px-2.5 text-xs text-slate-300 gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span className="truncate max-w-[140px] sm:max-w-[200px]" title={sheetConfig.spreadsheetTitle}>
                  {sheetConfig.spreadsheetTitle}
                </span>
                <a
                  href={sheetConfig.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-400 hover:text-emerald-300 p-1 transition"
                  title="เปิดใน Google Sheets"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  onClick={onSync}
                  disabled={isSyncing}
                  className="text-slate-400 hover:text-white p-1 transition disabled:opacity-50"
                  title="ซิงค์ข้อมูลกับ Google Sheets"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-amber-400' : ''}`} />
                </button>
              </div>
            ) : (
              <button
                onClick={onOpenSheetSettings}
                className="flex items-center gap-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 px-3 py-1.5 rounded-lg text-xs font-medium transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>เชื่อมต่อ Google Sheets</span>
              </button>
            )}

            {/* Word (.docx) Templates Button */}
            {onOpenWordTemplates && (
              <button
                type="button"
                onClick={onOpenWordTemplates}
                className="flex items-center gap-1.5 bg-blue-600/25 hover:bg-blue-600/40 text-blue-200 border border-blue-500/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                title="อัปโหลดไฟล์แบบฟอร์ม Microsoft Word (.docx) ต้นฉบับสำนักงาน และสั่งสร้างเอกสารจากข้อมูลสำนวน"
              >
                <FileText className="w-3.5 h-3.5 text-blue-300" />
                <span className="hidden sm:inline">ฟอร์มคำร้องต่างๆ</span>
                <span className="sm:hidden">คำร้อง</span>
                {wordTemplatesCount > 0 && (
                  <span className="bg-blue-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full tabular-nums">
                    {wordTemplatesCount}
                  </span>
                )}
              </button>
            )}

            {/* Prosecutor Directory Button */}
            {onOpenProsecutors && (
              <button
                type="button"
                onClick={onOpenProsecutors}
                className="flex items-center gap-1.5 bg-indigo-600/25 hover:bg-indigo-600/40 text-indigo-200 border border-indigo-500/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                title="เพิ่มหรือลบรายชื่ออัยการในระบบ และกำหนดชื่อย่อสำหรับเลือกอัตโนมัติ"
              >
                <Users className="w-3.5 h-3.5 text-indigo-300" />
                <span className="hidden sm:inline">รายชื่ออัยการ</span>
                <span className="sm:hidden">อัยการ</span>
                {prosecutorsCount > 0 && (
                  <span className="bg-indigo-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full tabular-nums">
                    {prosecutorsCount}
                  </span>
                )}
              </button>
            )}

            {/* Legal Officer Directory Button */}
            {onOpenLegalOfficers && (
              <button
                type="button"
                onClick={onOpenLegalOfficers}
                className="flex items-center gap-1.5 bg-teal-600/25 hover:bg-teal-600/40 text-teal-200 border border-teal-500/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                title="เพิ่มหรือลบรายชื่อนิติกรในระบบ และกำหนดชื่อย่อสำหรับตัวแปร {นิติกร}"
              >
                <UserCheck className="w-3.5 h-3.5 text-teal-300" />
                <span className="hidden sm:inline">รายชื่อนิติกร</span>
                <span className="sm:hidden">นิติกร</span>
                {legalOfficersCount > 0 && (
                  <span className="bg-teal-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full tabular-nums">
                    {legalOfficersCount}
                  </span>
                )}
              </button>
            )}

            {/* Admin: Manage Permissions Button */}
            {role === 'admin' && onOpenPermissionsModal && (
              <button
                onClick={onOpenPermissionsModal}
                className="flex items-center gap-1.5 bg-indigo-600/30 hover:bg-indigo-600/45 text-indigo-200 border border-indigo-500/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition"
                title="จัดการสิทธิ์ผู้ใช้งานและอนุมัติคำขอแก้ไข"
              >
                <Users className="w-3.5 h-3.5 text-indigo-400" />
                <span>จัดการสิทธิ์</span>
                {pendingRequestsCount > 0 && (
                  <span className="bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full animate-bounce">
                    {pendingRequestsCount}
                  </span>
                )}
              </button>
            )}

            {/* Admin: Push Local to Cloud Button */}
            {role === 'admin' && onPushLocalToCloud && (
              <button
                type="button"
                onClick={onPushLocalToCloud}
                disabled={isPushingLocal}
                className="flex items-center gap-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                title="ส่งข้อมูลสำนวนและเวรชี้จากเครื่องนี้ขึ้น Cloud Firestore ให้ทุกเครื่องเห็นพร้อมกัน"
              >
                <Sparkles className={`w-3.5 h-3.5 text-amber-400 ${isPushingLocal ? 'animate-spin' : ''}`} />
                <span>{isPushingLocal ? 'กำลังส่งข้อมูล...' : 'ส่งข้อมูลขึ้น Cloud'}</span>
              </button>
            )}

            {/* Admin: Download JSON Backup */}
            {role === 'admin' && onDownloadBackup && (
              <button
                type="button"
                onClick={onDownloadBackup}
                className="flex items-center gap-1.5 bg-emerald-600/30 hover:bg-emerald-600/45 text-emerald-200 border border-emerald-500/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                title="ดาวน์โหลดไฟล์สำรองข้อมูลทั้งหมดของระบบ (สำนวน, ตารางเวรชี้, รายการติดตาม) เป็นไฟล์ JSON สำหรับเก็บออฟไลน์ (Offline Archival)"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">สำรองข้อมูล JSON</span>
                <span className="sm:hidden">สำรอง JSON</span>
              </button>
            )}

            {/* View Backup / Open JSON Backup Viewer */}
            {onOpenBackupViewer && (
              <button
                type="button"
                onClick={onOpenBackupViewer}
                className="flex items-center gap-1.5 bg-blue-600/30 hover:bg-blue-600/45 text-blue-200 border border-blue-500/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                title="เปิดดูข้อมูลสำรอง / ตรวจสอบไฟล์สำรอง JSON ในระบบ (JSON Backup Viewer)"
              >
                <Eye className="w-3.5 h-3.5 text-blue-300" />
                <span className="hidden sm:inline">ดูข้อมูลสำรอง</span>
                <span className="sm:hidden">ดูข้อมูล</span>
              </button>
            )}

            {/* Admin: Activity Log / ประวัติกิจกรรม (เฉพาะแอดมินเท่านั้น) */}
            {role === 'admin' && onOpenActivityLog && (
              <button
                type="button"
                onClick={onOpenActivityLog}
                className="flex items-center gap-1.5 bg-indigo-600/25 hover:bg-indigo-600/40 text-indigo-200 border border-indigo-500/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer relative"
                title="เปิดดูบันทึกประวัติกิจกรรมและการกระทำสำคัญในระบบ (สำหรับผู้ดูแลระบบ Admin เท่านั้น)"
              >
                <History className="w-3.5 h-3.5 text-indigo-400" />
                <span className="hidden sm:inline">ประวัติกิจกรรม</span>
                <span className="sm:hidden">กิจกรรม</span>
                {activityLogsCount > 0 && (
                  <span className="bg-indigo-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full font-mono">
                    {activityLogsCount > 99 ? '99+' : activityLogsCount}
                  </span>
                )}
              </button>
            )}

            {/* Quick Undo (Ctrl + Z) & Go Forward / Redo (Ctrl + Y) Buttons */}
            {onUndo && (role === 'admin' || role === 'editor' || (role === 'appeal_officer' && (undoCount > 0 || redoCount > 0))) && (
              <div className="inline-flex items-center gap-1 bg-slate-800/50 p-0.5 rounded-xl border border-slate-700/60">
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={undoCount === 0}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition border ${
                    undoCount > 0
                      ? 'bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200 border-emerald-400/60 shadow-sm cursor-pointer active:scale-95'
                      : 'bg-slate-800/70 text-slate-500 border-transparent cursor-not-allowed'
                  }`}
                  title={
                    undoCount > 0
                      ? `ย้อนกลับไปเหตุการณ์ก่อนแก้ไข: ${lastUndoLabel || 'รายการล่าสุด'} (คีย์ลัด Ctrl + Z)`
                      : 'ยังไม่มีรายการแก้ไขล่าสุดให้ย้อนกลับ (เมื่อแก้ไขหรือเปลี่ยนสถานะแล้ว สามารถกดปุ่มนี้หรือ Ctrl + Z เพื่อย้อนกลับได้ทันที)'
                  }
                >
                  <Undo2 className={`w-3.5 h-3.5 ${undoCount > 0 ? 'text-emerald-300' : 'text-slate-500'}`} />
                  <span>ย้อนกลับ</span>
                  <kbd
                    className={`hidden sm:inline-block px-1.5 py-0.2 rounded text-[10px] font-mono border ${
                      undoCount > 0
                        ? 'bg-slate-950/80 text-emerald-300 border-emerald-500/40'
                        : 'bg-slate-900 text-slate-500 border-slate-700'
                    }`}
                  >
                    Ctrl+Z
                  </kbd>
                  {undoCount > 0 && (
                    <span className="bg-emerald-400 text-slate-950 text-[10px] font-bold px-1.5 py-0.2 rounded-full font-mono">
                      {undoCount}
                    </span>
                  )}
                </button>

                {onRedo && (
                  <button
                    type="button"
                    onClick={onRedo}
                    disabled={redoCount === 0}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition border ${
                      redoCount > 0
                        ? 'bg-sky-500/25 hover:bg-sky-500/40 text-sky-200 border-sky-400/60 shadow-sm cursor-pointer active:scale-95'
                        : 'bg-slate-800/70 text-slate-500 border-transparent cursor-not-allowed'
                    }`}
                    title={
                      redoCount > 0
                        ? `ไปข้างหน้า (ทำซ้ำ): ${lastRedoLabel || 'รายการที่เพิ่งย้อนกลับ'} (คีย์ลัด Ctrl + Y หรือ Ctrl + Shift + Z)`
                        : 'ยังไม่มีรายการที่เพิ่งย้อนกลับให้กดไปข้างหน้า (กดปุ่มนี้หรือ Ctrl + Y หลังกดย้อนกลับ)'
                    }
                  >
                    <Redo2 className={`w-3.5 h-3.5 ${redoCount > 0 ? 'text-sky-300' : 'text-slate-500'}`} />
                    <span>ไปข้างหน้า</span>
                    <kbd
                      className={`hidden sm:inline-block px-1.5 py-0.2 rounded text-[10px] font-mono border ${
                        redoCount > 0
                          ? 'bg-slate-950/80 text-sky-300 border-sky-500/40'
                          : 'bg-slate-900 text-slate-500 border-slate-700'
                      }`}
                    >
                      Ctrl+Y
                    </kbd>
                    {redoCount > 0 && (
                      <span className="bg-sky-400 text-slate-950 text-[10px] font-bold px-1.5 py-0.2 rounded-full font-mono">
                        {redoCount}
                      </span>
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Revert / Version History: ย้อนกลับข้อมูล & ประวัติการแก้ไข (สำหรับแอดมินและผู้ร่วมแก้ไข) */}
            {(role === 'admin' || role === 'editor') && onOpenRevisions && (
              <button
                type="button"
                onClick={onOpenRevisions}
                className="flex items-center gap-1.5 bg-amber-600/30 hover:bg-amber-600/45 text-amber-200 border border-amber-500/50 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer relative"
                title="ระบบย้อนกลับข้อมูลที่กรอกไปแล้ว และดูประวัติการแก้ไขสำนวนคดี (Data Rollback & Revision History)"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline">ย้อนหลังข้อมูล</span>
                <span className="sm:hidden">ย้อนข้อมูล</span>
                {revisionsCount > 0 && (
                  <span className="bg-amber-400 text-slate-950 text-[10px] font-bold px-1.5 py-0.2 rounded-full font-mono">
                    {revisionsCount > 99 ? '99+' : revisionsCount}
                  </span>
                )}
              </button>
            )}

            {/* Viewer: Unlock via PIN */}
            {role === 'viewer' && onOpenAdminPinLogin && (
              <button
                onClick={onOpenAdminPinLogin}
                className="flex items-center gap-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                title="เข้าสู่ระบบด้วยรหัส PIN (สำหรับเจ้าหน้าที่คุมอุทธรณ์ และผู้ดูแลระบบ)"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                <span>เข้าสู่ระบบด้วย PIN</span>
              </button>
            )}

            {/* Viewer: Request Edit Button */}
            {role === 'viewer' && onRequestEditPermission && (
              <button
                onClick={onRequestEditPermission}
                className="flex items-center gap-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition"
                title="ขอสิทธิ์แก้ไขข้อมูลจากแอดมิน"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-blue-400" />
                <span>ขอสิทธิ์แก้ไข</span>
              </button>
            )}

            {/* Google Account & Role Badge */}
            {user ? (
              <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-lg pl-1.5 pr-2 py-1 text-xs">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="w-6 h-6 rounded-full border border-slate-600"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-amber-600 flex items-center justify-center font-bold text-white text-[10px]">
                    {isPinAdmin ? '👑' : isPinAppealOfficer ? '⚖️' : user.email ? user.email.charAt(0).toUpperCase() : 'U'}
                  </div>
                )}
                <div className="hidden sm:block text-left">
                  <div className="text-[11px] font-medium text-slate-200 truncate max-w-[120px]" title={user.email || ''}>
                    {user.displayName || user.email?.split('@')[0]}
                  </div>
                  {/* Role pill */}
                  <div className="text-[9px] font-bold tracking-wide">
                    {role === 'admin' ? (
                      <span
                        className="text-amber-400 flex items-center gap-0.5"
                        title={isPinAdmin ? 'ใช้งานด้วย PIN ได้ครั้งละ 1 เครื่องที่ล็อกอินล่าสุด' : undefined}
                      >
                        <span>👑 {isPinAdmin ? 'แอดมิน (PIN • 1 เครื่อง)' : 'แอดมินหลัก'}</span>
                      </span>
                    ) : role === 'editor' ? (
                      <span className="text-emerald-400 flex items-center gap-0.5">
                        <span>✍️ ผู้ร่วมแก้ไข</span>
                      </span>
                    ) : role === 'appeal_officer' ? (
                      <span
                        className="text-purple-300 flex items-center gap-0.5"
                        title={isPinAppealOfficer ? 'ใช้งานด้วย PIN ได้ครั้งละ 1 เครื่องที่ล็อกอินล่าสุด' : undefined}
                      >
                        <span>⚖️ จนท.คุมอุทธรณ์ {isPinAppealOfficer ? '(PIN • 1 เครื่อง)' : ''}</span>
                      </span>
                    ) : (
                      <span className="text-blue-300 flex items-center gap-0.5">
                        <span>👁️ ดูอย่างเดียว</span>
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={onLogout}
                  className="text-slate-400 hover:text-rose-400 p-1 ml-0.5 transition rounded hover:bg-slate-700/50"
                  title="ออกจากระบบ"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={onLogin}
                className="gsi-material-button inline-flex items-center gap-2 bg-white text-slate-800 hover:bg-slate-100 font-medium px-3 py-1.5 rounded-lg text-xs shadow-sm transition border border-slate-200"
              >
                <svg className="w-4 h-4" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>เข้าสู่ระบบ Google</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
