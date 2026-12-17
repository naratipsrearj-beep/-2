import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search, Link2, X, Check, Calendar, User, FileText, ChevronDown } from 'lucide-react';
import { AppealCase } from '../types/appeal';
import { formatThaiDate } from '../utils/dateUtils';
import { hasSeveredKeywordInNotes } from '../utils/appointmentUtils';

interface SeveredParentCasePickerProps {
  existingCases: AppealCase[];
  selectedCaseId: string;
  excludeCaseId?: string;
  disabled?: boolean;
  onSelect: (parentCase: AppealCase | null) => void;
}

const normalizeSearch = (val: string) =>
  val
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[.\-_/]/g, '');

const getCaseSplitPriority = (c: AppealCase): number => {
  if (c.hasPendingSeveredFiling && !c.isSeveredFilingCompleted) return 3;
  if (c.hasPartialDenial || hasSeveredKeywordInNotes(c.notes).matched) return 2;
  if (c.hasPendingSeveredFiling || c.isSeveredFilingCompleted) return 1;
  return 0;
};

export const SeveredParentCasePicker: React.FC<SeveredParentCasePickerProps> = ({
  existingCases,
  selectedCaseId,
  excludeCaseId,
  disabled = false,
  onSelect,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'split_related'>('all');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const availableCases = useMemo(() => {
    return existingCases
      .filter((c) => !excludeCaseId || c.id !== excludeCaseId)
      .sort((a, b) => {
        const prioDiff = getCaseSplitPriority(b) - getCaseSplitPriority(a);
        if (prioDiff !== 0) return prioDiff;
        const dateA = a.filingDate || a.judgmentDate || a.createdAt || '';
        const dateB = b.filingDate || b.judgmentDate || b.createdAt || '';
        return dateB.localeCompare(dateA);
      });
  }, [existingCases, excludeCaseId]);

  const splitRelatedCount = useMemo(
    () => availableCases.filter((c) => getCaseSplitPriority(c) > 0).length,
    [availableCases]
  );

  const selectedCase = useMemo(
    () => availableCases.find((c) => c.id === selectedCaseId) || null,
    [availableCases, selectedCaseId]
  );

  const filteredCases = useMemo(() => {
    const baseList =
      filterMode === 'split_related'
        ? availableCases.filter((c) => getCaseSplitPriority(c) > 0)
        : availableCases;

    const raw = searchQuery.trim().toLowerCase();
    if (!raw) return baseList;

    const tokens = raw.split(/\s+/).filter(Boolean);
    return baseList.filter((c) => {
      const filingThai = c.filingDate ? formatThaiDate(c.filingDate, { short: true }) : '';
      const haystack = [
        c.blackCaseNo,
        c.redCaseNo,
        c.defendant,
        c.confessedDefendants,
        c.deniedDefendants,
        c.receivedNumberS1,
        c.filingNumberS4,
        c.prosecutorName,
        c.responsiblePerson,
        c.court,
        c.notes,
        c.filingDate,
        filingThai,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const compactHaystack = normalizeSearch(haystack);

      return tokens.every((tok) => {
        if (haystack.includes(tok)) return true;
        const compactTok = normalizeSearch(tok);
        return compactTok.length > 0 && compactHaystack.includes(compactTok);
      });
    });
  }, [availableCases, filterMode, searchQuery]);

  const visibleCases = useMemo(() => filteredCases.slice(0, 60), [filteredCases]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [searchQuery, filterMode, isOpen]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectCase = (item: AppealCase) => {
    onSelect(item);
    setSearchQuery('');
    setIsOpen(false);
  };

  const handleClearSelection = () => {
    onSelect(null);
    setSearchQuery('');
    if (!disabled) {
      setTimeout(() => {
        inputRef.current?.focus();
        setIsOpen(true);
      }, 0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setIsOpen(true);
      return;
    }
    if (!isOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.min(prev + 1, Math.max(visibleCases.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      if (visibleCases[highlightedIndex]) {
        e.preventDefault();
        handleSelectCase(visibleCases[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-xs font-semibold text-purple-900 mb-1.5 flex items-center justify-between gap-2 flex-wrap">
        <span className="flex items-center gap-1.5">
          <Link2 className="w-3.5 h-3.5 text-purple-600 shrink-0" />
          <span>เลือกสำนวนเดิมในระบบที่ศาลสั่งแยกฟ้อง (ช่วยกรอกข้อมูลอัตโนมัติ)</span>
        </span>
        <span className="text-[10px] text-purple-700 font-normal">
          พิมพ์ค้นหาเพื่อเชื่อมโยง หรือพิมพ์เลขคดีเองด้านล่าง
        </span>
      </label>

      {/* Selected Case Summary Banner */}
      {selectedCase && (
        <div className="mb-2 rounded-xl border border-purple-400 bg-purple-100/80 px-3 py-2 flex items-start justify-between gap-2 shadow-2xs">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-purple-700 text-white px-1.5 py-0.5 rounded-md">
                <Check className="w-3 h-3" />
                เชื่อมโยงแล้ว
              </span>
              <span className="text-xs font-bold text-purple-950">
                ดำ {selectedCase.blackCaseNo}
              </span>
              {selectedCase.redCaseNo && (
                <span className="text-[11px] font-semibold text-rose-700">
                  (แดง {selectedCase.redCaseNo})
                </span>
              )}
              {selectedCase.filingDate && (
                <span className="text-[10px] text-purple-800 bg-white/80 border border-purple-200 px-1.5 py-0.5 rounded">
                  ฟ้อง {formatThaiDate(selectedCase.filingDate, { short: true })}
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-700 flex items-center gap-2 flex-wrap">
              <span className="font-medium truncate max-w-[260px]">จำเลย: {selectedCase.defendant || '-'}</span>
              {selectedCase.receivedNumberS1 && (
                <span className="text-[10px] bg-white px-1.5 py-0.2 rounded border border-purple-200 text-purple-900 font-semibold">
                  ส.1: {selectedCase.receivedNumberS1}
                </span>
              )}
              {selectedCase.filingNumberS4 && (
                <span className="text-[10px] bg-white px-1.5 py-0.2 rounded border border-purple-200 text-purple-900 font-semibold">
                  ส.4: {selectedCase.filingNumberS4}
                </span>
              )}
              {(selectedCase.responsiblePerson || selectedCase.prosecutorName) && (
                <span className="text-[10px] text-slate-600">
                  • {selectedCase.responsiblePerson || selectedCase.prosecutorName}
                </span>
              )}
            </div>
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={handleClearSelection}
              className="text-[11px] font-semibold text-purple-700 hover:text-rose-700 hover:bg-rose-50 px-2 py-1 rounded-lg transition cursor-pointer shrink-0 flex items-center gap-1"
              title="ยกเลิกการเชื่อมโยงสำนวนเดิม"
            >
              <X className="w-3.5 h-3.5" />
              <span>ยกเลิก</span>
            </button>
          )}
        </div>
      )}

      {/* Searchable Input Box */}
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-purple-500 absolute left-3 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          disabled={disabled}
          value={searchQuery}
          onFocus={() => !disabled && setIsOpen(true)}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            selectedCase
              ? 'พิมพ์ค้นหาเพื่อเปลี่ยนสำนวนเดิมที่เชื่อมโยง (เลขคดีดำ/แดง, ชื่อจำเลย, ส.1, ส.4, อัยการ)...'
              : 'ค้นหาสำนวนเดิมเพื่อเชื่อมโยง: เลขคดีดำ, เลขคดีแดง, ชื่อจำเลย, เลข ส.1, ส.4, ชื่ออัยการ...'
          }
          className="w-full text-xs border border-purple-300 rounded-xl pl-9 pr-16 py-2.5 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-medium disabled:bg-slate-100 disabled:text-slate-500"
        />
        <div className="absolute right-2 flex items-center gap-1">
          {searchQuery && !disabled && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                inputRef.current?.focus();
              }}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
              title="ล้างคำค้นหา"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => setIsOpen((prev) => !prev)}
            className="p-1 text-purple-600 hover:bg-purple-50 rounded-md transition cursor-pointer disabled:opacity-40"
            title={isOpen ? 'ซ่อนรายการสำนวน' : 'เปิดรายการสำนวน'}
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* Dropdown Search Results */}
      {isOpen && !disabled && (
        <div className="absolute z-40 mt-1.5 w-full rounded-xl border border-purple-300 bg-white shadow-xl overflow-hidden">
          {/* Quick Filter Header */}
          <div className="bg-purple-50/90 border-b border-purple-200 px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                  filterMode === 'all'
                    ? 'bg-purple-700 text-white shadow-2xs'
                    : 'bg-white text-purple-800 border border-purple-200 hover:bg-purple-100'
                }`}
              >
                ทั้งหมด ({availableCases.length})
              </button>
              {splitRelatedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterMode('split_related')}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                    filterMode === 'split_related'
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  ✂️ เกี่ยวข้องกับการแยกฟ้อง ({splitRelatedCount})
                </button>
              )}
            </div>
            <span className="text-[10px] text-purple-700 font-medium">
              พบ {filteredCases.length} สำนวน
            </span>
          </div>

          {/* Results List */}
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
            {visibleCases.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500">
                <p className="font-semibold text-slate-700">ไม่พบสำนวนที่ตรงกับ "{searchQuery}"</p>
                <p className="text-[11px] mt-1">
                  ลองค้นหาด้วยตัวเลขบางส่วนของเลขคดีดำ, ชื่อจำเลย, เลข ส.1 หรือ ส.4 หรือพิมพ์เลขคดีเดิมเองด้านล่าง
                </p>
              </div>
            ) : (
              visibleCases.map((c, idx) => {
                const isSelected = c.id === selectedCaseId;
                const isHighlighted = idx === highlightedIndex;
                const isPendingSplit = Boolean(c.hasPendingSeveredFiling && !c.isSeveredFilingCompleted);
                const isSplitDone = Boolean(c.isSeveredFilingCompleted);
                const hasSplitNote = hasSeveredKeywordInNotes(c.notes).matched;

                return (
                  <button
                    key={c.id}
                    type="button"
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handleSelectCase(c)}
                    className={`w-full text-left px-3 py-2.5 transition cursor-pointer flex items-start justify-between gap-2 ${
                      isSelected
                        ? 'bg-purple-100/90'
                        : isHighlighted
                        ? 'bg-purple-50/80'
                        : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-slate-900">
                          ดำ {c.blackCaseNo}
                        </span>
                        {c.redCaseNo && (
                          <span className="text-[11px] font-semibold text-rose-700">
                            แดง {c.redCaseNo}
                          </span>
                        )}
                        {isPendingSplit && (
                          <span className="text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.2 rounded">
                            ✂️ รอแยกฟ้อง
                          </span>
                        )}
                        {!isPendingSplit && isSplitDone && (
                          <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200 px-1.5 py-0.2 rounded">
                            ✓ แยกฟ้องแล้ว
                          </span>
                        )}
                        {!isPendingSplit && !isSplitDone && hasSplitNote && (
                          <span className="text-[10px] font-semibold bg-sky-100 text-sky-900 border border-sky-200 px-1.5 py-0.2 rounded">
                            🔍 หมายเหตุแยกฟ้อง
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] text-slate-700 flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <User className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{c.defendant || '(ไม่ระบุจำเลย)'}</span>
                        </span>
                        {c.receivedNumberS1 && (
                          <span className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded font-medium">
                            ส.1: {c.receivedNumberS1}
                          </span>
                        )}
                        {c.filingNumberS4 && (
                          <span className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded font-medium">
                            ส.4: {c.filingNumberS4}
                          </span>
                        )}
                      </div>

                      <div className="text-[10px] text-slate-500 flex items-center gap-2.5 flex-wrap">
                        {c.filingDate && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            ฟ้อง {formatThaiDate(c.filingDate, { short: true })}
                          </span>
                        )}
                        {(c.responsiblePerson || c.prosecutorName) && (
                          <span className="inline-flex items-center gap-1">
                            <FileText className="w-3 h-3 text-slate-400" />
                            {c.responsiblePerson || c.prosecutorName}
                          </span>
                        )}
                      </div>
                    </div>

                    {isSelected && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-purple-700 bg-white border border-purple-300 px-1.5 py-0.5 rounded-md shrink-0 mt-0.5">
                        <Check className="w-3 h-3" />
                        เลือกอยู่
                      </span>
                    )}
                  </button>
                );
              })
            )}

            {filteredCases.length > visibleCases.length && (
              <div className="px-3 py-2 text-center text-[11px] text-purple-700 bg-purple-50/50">
                แสดง {visibleCases.length} รายการแรกจาก {filteredCases.length} สำนวน — พิมพ์คำค้นหาเพิ่มเติมเพื่อกรองให้แคบลง
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
