import React, { useState, useMemo } from 'react';
import {
  X,
  UserPlus,
  UserCheck,
  Search,
  Trash2,
  Edit3,
  Check,
  Sparkles,
  Download,
} from 'lucide-react';
import { LegalOfficerProfile, MonthlyDutyRoster } from '../types/appeal';
import {
  extractExistingLegalOfficerNames,
  suggestShortNameFromFullName,
} from '../utils/prosecutorUtils';

interface LegalOfficerDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  legalOfficers: LegalOfficerProfile[];
  dutyRosters?: MonthlyDutyRoster[];
  canManage?: boolean;
  onSaveLegalOfficer: (input: {
    id?: string;
    fullName: string;
    shortName?: string;
    position?: string;
  }) => Promise<LegalOfficerProfile | void>;
  onDeleteLegalOfficer: (officer: LegalOfficerProfile) => Promise<void> | void;
  onToast?: (message: string) => void;
}

export const LegalOfficerDirectoryModal: React.FC<LegalOfficerDirectoryModalProps> = ({
  isOpen,
  onClose,
  legalOfficers,
  dutyRosters = [],
  canManage = false,
  onSaveLegalOfficer,
  onDeleteLegalOfficer,
  onToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [shortName, setShortName] = useState('');
  const [position, setPosition] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const filteredOfficers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return legalOfficers;
    return legalOfficers.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        (p.shortName || '').toLowerCase().includes(q) ||
        (p.position || '').toLowerCase().includes(q)
    );
  }, [legalOfficers, searchQuery]);

  const importCandidates = useMemo(
    () => extractExistingLegalOfficerNames(dutyRosters, legalOfficers),
    [dutyRosters, legalOfficers]
  );

  if (!isOpen) return null;

  const resetForm = () => {
    setEditingId(null);
    setFullName('');
    setShortName('');
    setPosition('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFull = fullName.trim();
    if (!cleanFull || !canManage) return;

    const duplicate = legalOfficers.find(
      (p) =>
        p.id !== editingId &&
        p.fullName.trim().toLowerCase() === cleanFull.toLowerCase()
    );
    if (duplicate) {
      onToast?.(`มีชื่อ "${cleanFull}" อยู่ในฐานรายชื่อนิติกรแล้ว`);
      return;
    }

    setIsSaving(true);
    try {
      await onSaveLegalOfficer({
        id: editingId || undefined,
        fullName: cleanFull,
        shortName: shortName.trim() || undefined,
        position: position.trim() || undefined,
      });
      resetForm();
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditStart = (officer: LegalOfficerProfile) => {
    setEditingId(officer.id);
    setFullName(officer.fullName);
    setShortName(officer.shortName || '');
    setPosition(officer.position || '');
  };

  const handleImportSingle = async (name: string) => {
    if (!canManage) return;
    setIsImporting(true);
    try {
      await onSaveLegalOfficer({
        fullName: name,
        shortName: suggestShortNameFromFullName(name) || undefined,
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleImportAll = async () => {
    if (!canManage || importCandidates.length === 0) return;
    setIsImporting(true);
    try {
      for (const name of importCandidates) {
        await onSaveLegalOfficer({
          fullName: name,
          shortName: suggestShortNameFromFullName(name) || undefined,
        });
      }
      onToast?.(`นำเข้ารายชื่อนิติกรจากตารางเวรชี้จำนวน ${importCandidates.length} ท่านแล้ว`);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 font-['Sarabun',sans-serif]"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300 shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold tracking-tight font-['Prompt',sans-serif] truncate">
                  ฐานรายชื่อนิติกรในระบบ
                </h2>
                <span className="text-xs text-slate-300 tabular-nums">
                  · {legalOfficers.length} ท่าน
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5 truncate">
                เพิ่มหรือลบรายชื่อและกำหนดชื่อย่อ เพื่อใช้กรอกตัวแปร {'{นิติกร}'} ในฟอร์มคำร้องต่างๆ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer shrink-0"
            title="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Add / Edit Form */}
          {canManage && (
            <form
              onSubmit={handleSubmit}
              className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-teal-600" />
                  <span>{editingId ? 'แก้ไขข้อมูลนิติกร' : 'เพิ่มชื่อนิติกรเข้าในระบบ'}</span>
                </h3>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    ยกเลิกการแก้ไข
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    ชื่อ-สกุลเต็ม *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="เช่น นายนราธิป ศรีอารย์"
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                  />
                </div>

                <div className="sm:col-span-3">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      ชื่อย่อ / คีย์ลัด
                    </label>
                    {fullName.trim() && (
                      <button
                        type="button"
                        onClick={() => setShortName(suggestShortNameFromFullName(fullName))}
                        className="text-[10px] text-teal-600 hover:underline cursor-pointer"
                      >
                        สร้างย่ออัตโนมัติ
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                    placeholder="เช่น นศ หรือ สช"
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    ตำแหน่ง (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="เช่น นิติกรชำนาญการ"
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-500">
                  รายชื่อในฐานนี้จะแสดงเป็นแท็บตัวเลือกสำหรับตัวแปร {'{นิติกร}'} และพิมพ์ชื่อย่อเลือกอัตโนมัติได้ทันที
                </span>
                <button
                  type="submit"
                  disabled={!fullName.trim() || isSaving}
                  className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {isSaving ? 'กำลังบันทึก...' : editingId ? 'บันทึกการแก้ไข' : 'เพิ่มรายชื่อ'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* Quick import candidates from existing duty rosters */}
          {canManage && importCandidates.length > 0 && (
            <div className="border border-teal-200 bg-teal-50/60 rounded-xl p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-teal-950 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-teal-600" />
                  <span>พบชื่อนิติกรในตารางเวรชี้ที่ยังไม่ได้เพิ่ม ({importCandidates.length} ท่าน)</span>
                </div>
                <button
                  type="button"
                  disabled={isImporting}
                  onClick={handleImportAll}
                  className="px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3 h-3" />
                  <span>เพิ่มทั้งหมด ({importCandidates.length})</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {importCandidates.slice(0, 12).map((name) => (
                  <button
                    key={name}
                    type="button"
                    disabled={isImporting}
                    onClick={() => handleImportSingle(name)}
                    className="px-2 py-0.5 rounded-md bg-white hover:bg-teal-100 text-teal-800 border border-teal-200 text-[11px] font-semibold cursor-pointer"
                  >
                    + {name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Search & Directory List */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อนิติกร ชื่อย่อ หรือตำแหน่ง..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
              />
            </div>

            {filteredOfficers.length === 0 ? (
              <div className="border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                {legalOfficers.length === 0
                  ? 'ยังไม่มีรายชื่อนิติกรในระบบ กรุณาเพิ่มชื่อนิติกรด้านบน'
                  : 'ไม่พบรายชื่อที่ตรงกับคำค้นหา'}
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                {filteredOfficers.map((p) => {
                  const isDeleting = confirmDeleteId === p.id;
                  return (
                    <div
                      key={p.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {p.shortName && (
                            <span className="px-2 py-0.5 rounded bg-teal-100 text-teal-800 font-bold text-[11px]">
                              ย่อ: {p.shortName}
                            </span>
                          )}
                          <span className="text-xs font-bold text-slate-900">
                            {p.fullName}
                          </span>
                        </div>
                        {p.position && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {p.position}
                          </div>
                        )}
                      </div>

                      {canManage && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isDeleting ? (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteLegalOfficer(p);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                              >
                                ยืนยันลบ
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded-md border border-slate-200 bg-white text-slate-600 text-[11px] cursor-pointer"
                              >
                                ยกเลิก
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleEditStart(p)}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                                title="แก้ไขชื่อ / ชื่อย่อ"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(p.id)}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 cursor-pointer"
                                title="ลบชื่อนิติกรออกจากระบบ"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-500">
            ฐานรายชื่อนิติกรซิงค์ร่วมกันทุกเครื่องผ่านระบบฐานข้อมูล
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
