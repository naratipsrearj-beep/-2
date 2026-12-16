import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  UserPlus,
  Users,
  Check,
  Sparkles,
  Plus,
  Trash2,
  X,
  RotateCcw,
} from 'lucide-react';
import { ProsecutorProfile } from '../types/appeal';
import {
  findProsecutorMatches,
  findUniqueExactShortMatch,
  resolveProsecutorFromText,
  suggestShortNameFromFullName,
} from '../utils/prosecutorUtils';

interface ProsecutorSmartInputProps {
  value: string;
  onChange: (value: string) => void;
  prosecutors: ProsecutorProfile[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  inputClassName?: string;
  canManageProsecutors?: boolean;
  onQuickAddProsecutor?: (input: {
    fullName: string;
    shortName?: string;
    position?: string;
  }) => Promise<ProsecutorProfile | void>;
  onDeleteProsecutor?: (prosecutor: ProsecutorProfile) => Promise<void> | void;
  onOpenDirectoryManager?: () => void;
  compactTabs?: boolean;
  maxTabsShown?: number;
  roleLabel?: string;
  accentTone?: 'indigo' | 'teal';
}

export const ProsecutorSmartInput: React.FC<ProsecutorSmartInputProps> = ({
  value,
  onChange,
  prosecutors,
  placeholder,
  required = false,
  disabled = false,
  readOnly = false,
  className = '',
  inputClassName = '',
  canManageProsecutors = false,
  onQuickAddProsecutor,
  onDeleteProsecutor,
  onOpenDirectoryManager,
  compactTabs = false,
  maxTabsShown = 18,
  roleLabel = 'อัยการ',
  accentTone = 'indigo',
}) => {
  const effectivePlaceholder =
    placeholder || `พิมพ์ชื่อ${roleLabel} หรือพิมพ์ชื่อย่อ เพื่อเลือกอัตโนมัติ...`;
  const isTeal = accentTone === 'teal';
  const [isFocused, setIsFocused] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [autoSelectedNotice, setAutoSelectedNotice] = useState<{
    fullName: string;
    shortCode: string;
    previousRaw: string;
  } | null>(null);
  const [showInlineAdd, setShowInlineAdd] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newShortName, setNewShortName] = useState('');
  const [isSavingNew, setIsSavingNew] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showAllTabs, setShowAllTabs] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const prevLenRef = useRef<number>((value || '').length);

  useEffect(() => {
    prevLenRef.current = (value || '').length;
  }, [value]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const matches = useMemo(
    () => findProsecutorMatches(value, prosecutors),
    [value, prosecutors]
  );

  useEffect(() => {
    setHighlightedIdx(0);
  }, [value]);

  const trimmedVal = (value || '').trim();
  const isExactDirectoryMatch = useMemo(
    () =>
      prosecutors.some(
        (p) => p.fullName.trim().toLowerCase() === trimmedVal.toLowerCase()
      ),
    [prosecutors, trimmedVal]
  );

  const resolvedFromExistingText = useMemo(
    () =>
      !isExactDirectoryMatch && trimmedVal.length > 0
        ? resolveProsecutorFromText(trimmedVal, prosecutors)
        : null,
    [isExactDirectoryMatch, trimmedVal, prosecutors]
  );

  const selectProsecutor = (
    p: ProsecutorProfile,
    autoFromCode?: string,
    previousRaw?: string
  ) => {
    onChange(p.fullName);
    setIsFocused(false);
    if (autoFromCode && previousRaw !== undefined) {
      setAutoSelectedNotice({
        fullName: p.fullName,
        shortCode: autoFromCode,
        previousRaw,
      });
    } else {
      setAutoSelectedNotice(null);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.value;
    const isTypingForward = nextVal.length > prevLenRef.current;
    prevLenRef.current = nextVal.length;
    setAutoSelectedNotice(null);

    if (readOnly || disabled) return;

    // 1. หากพิมพ์ชื่อย่อ หรือ "อ.<ชื่อ>" + เว้นวรรค ให้เลือกตัวที่ตรงทันที
    if (isTypingForward && nextVal.endsWith(' ') && nextVal.trim().length > 0) {
      const beforeSpace = nextVal.trim();
      const spaceMatches = findProsecutorMatches(beforeSpace, prosecutors);
      if (
        spaceMatches.length > 0 &&
        (spaceMatches[0].matchType === 'exact_short' ||
          spaceMatches[0].matchType === 'exact_name' ||
          spaceMatches[0].matchType === 'auto_initials' ||
          spaceMatches.length === 1)
      ) {
        selectProsecutor(spaceMatches[0].prosecutor, beforeSpace, beforeSpace);
        return;
      }
    }

    // 2. หากพิมพ์ตรงกับ "ชื่อย่อ" หรือ "อ.<ชื่อ>" แบบไม่กำกวม -> เลือกเป็นคนนั้นให้อัตโนมัติทันที
    if (isTypingForward && nextVal.trim().length > 0) {
      const uniqueShortMatch = findUniqueExactShortMatch(nextVal, prosecutors);
      if (uniqueShortMatch) {
        selectProsecutor(
          uniqueShortMatch,
          nextVal.trim(),
          nextVal
        );
        return;
      }
    }

    onChange(nextVal);
    setIsFocused(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (readOnly || disabled) return;

    if (e.key === 'ArrowDown' && matches.length > 0) {
      e.preventDefault();
      setIsFocused(true);
      setHighlightedIdx((prev) => (prev + 1) % matches.length);
      return;
    }

    if (e.key === 'ArrowUp' && matches.length > 0) {
      e.preventDefault();
      setIsFocused(true);
      setHighlightedIdx((prev) => (prev - 1 + matches.length) % matches.length);
      return;
    }

    if (e.key === 'Enter' && isFocused && matches.length > 0 && !isExactDirectoryMatch) {
      e.preventDefault();
      const chosen = matches[highlightedIdx] || matches[0];
      if (chosen) {
        selectProsecutor(chosen.prosecutor, value.trim(), value);
      }
      return;
    }

    if (e.key === 'Escape') {
      setIsFocused(false);
    }
  };

  const handleSaveInlineNew = async () => {
    const cleanFull = newFullName.trim();
    if (!cleanFull || !onQuickAddProsecutor) return;
    setIsSavingNew(true);
    try {
      const saved = await onQuickAddProsecutor({
        fullName: cleanFull,
        shortName: newShortName.trim() || suggestShortNameFromFullName(cleanFull) || undefined,
      });
      onChange(saved?.fullName || cleanFull);
      setNewFullName('');
      setNewShortName('');
      setShowInlineAdd(false);
      setIsFocused(false);
    } finally {
      setIsSavingNew(false);
    }
  };

  const visibleTabs = useMemo(() => {
    if (showAllTabs) return prosecutors;
    const sliced = prosecutors.slice(0, maxTabsShown);
    if (
      resolvedFromExistingText &&
      !sliced.some((p) => p.id === resolvedFromExistingText.id)
    ) {
      return [resolvedFromExistingText, ...sliced];
    }
    return sliced;
  }, [prosecutors, showAllTabs, maxTabsShown, resolvedFromExistingText]);
  const hasMoreTabs = prosecutors.length > maxTabsShown;

  return (
    <div ref={containerRef} className={`space-y-1.5 relative ${className}`}>
      {/* Text input with suggestion dropdown */}
      <div className="relative">
        <input
          type="text"
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          value={value}
          placeholder={effectivePlaceholder}
          onChange={handleInputChange}
          onFocus={() => !readOnly && !disabled && setIsFocused(true)}
          onKeyDown={handleKeyDown}
          className={
            inputClassName ||
            'w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500'
          }
        />

        {/* Dropdown autocomplete suggestions while typing */}
        {isFocused && !readOnly && !disabled && trimmedVal.length > 0 && !isExactDirectoryMatch && (
          <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-40 max-h-56 overflow-y-auto divide-y divide-slate-100">
            {matches.length > 0 ? (
              matches.map((m, idx) => {
                const isActive = idx === highlightedIdx;
                return (
                  <button
                    key={m.prosecutor.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectProsecutor(m.prosecutor, value.trim(), value);
                    }}
                    className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs transition cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-950'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      {m.prosecutor.shortName && (
                        <span
                          className={`px-1.5 py-0.5 rounded font-bold text-[10px] shrink-0 ${
                            isTeal
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-indigo-100 text-indigo-800'
                          }`}
                        >
                          {m.prosecutor.shortName}
                        </span>
                      )}
                      <span className="font-semibold truncate">
                        {m.prosecutor.fullName}
                      </span>
                      {m.prosecutor.position && (
                        <span className="text-[10px] text-slate-500 truncate hidden sm:inline">
                          ({m.prosecutor.position})
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-blue-700 font-semibold whitespace-nowrap shrink-0">
                      {idx === 0 ? 'กด Enter เพื่อเลือก' : 'คลิกเลือก'}
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-2 text-[11px] text-slate-500 flex items-center justify-between gap-2">
                <span>ไม่พบชื่อในระบบ</span>
                {canManageProsecutors && onQuickAddProsecutor && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setNewFullName(trimmedVal);
                      setNewShortName(suggestShortNameFromFullName(trimmedVal));
                      setShowInlineAdd(true);
                      setIsFocused(false);
                    }}
                    className="px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] cursor-pointer whitespace-nowrap"
                  >
                    + เพิ่ม "{trimmedVal}" ในระบบ
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 1-click notice when current text uniquely matches a person in directory */}
      {!autoSelectedNotice && resolvedFromExistingText && !readOnly && !disabled && (
        <div
          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] ${
            isTeal
              ? 'bg-teal-50 border-teal-200 text-teal-900'
              : 'bg-indigo-50 border-indigo-200 text-indigo-900'
          }`}
        >
          <span className="flex items-center gap-1.5 truncate">
            <Sparkles
              className={`w-3.5 h-3.5 shrink-0 ${
                isTeal ? 'text-teal-600' : 'text-indigo-600'
              }`}
            />
            <span className="truncate">
              สังเกตจาก <strong>"{trimmedVal}"</strong> ตรงกับ{roleLabel}:{' '}
              <strong className={isTeal ? 'text-teal-950' : 'text-indigo-950'}>
                {resolvedFromExistingText.fullName}
              </strong>
            </span>
          </span>
          <button
            type="button"
            onClick={() => selectProsecutor(resolvedFromExistingText, trimmedVal, value)}
            className={`px-2 py-0.5 rounded text-white text-[10.5px] font-bold cursor-pointer shrink-0 transition ${
              isTeal
                ? 'bg-teal-600 hover:bg-teal-700'
                : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            ใช้ชื่อเต็มนี้
          </button>
        </div>
      )}

      {/* Subtle confirmation when shortcut auto-expanded */}
      {autoSelectedNotice && (
        <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800">
          <span className="flex items-center gap-1 truncate">
            <Sparkles className="w-3 h-3 text-emerald-600 shrink-0" />
            <span>
              เลือกจาก <strong>"{autoSelectedNotice.shortCode}"</strong> →{' '}
              <strong>{autoSelectedNotice.fullName}</strong>
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              onChange(autoSelectedNotice.previousRaw);
              setAutoSelectedNotice(null);
            }}
            className="text-[10px] text-emerald-700 hover:underline font-semibold flex items-center gap-0.5 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            <span>พิมพ์เอง</span>
          </button>
        </div>
      )}

      {/* Option tabs strip ("คล้ายแท็บตัวเลือก") + Inline Add / Delete / Manage */}
      {!readOnly && !disabled && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {visibleTabs.map((p) => {
              const isSelected =
                trimmedVal.toLowerCase() === p.fullName.trim().toLowerCase();
              const isResolvedCandidate =
                !isSelected && resolvedFromExistingText?.id === p.id;
              const isConfirmingDel = confirmDeleteId === p.id;

              if (isConfirmingDel && canManageProsecutors && onDeleteProsecutor) {
                return (
                  <div
                    key={p.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-rose-300 bg-rose-50 text-[11px]"
                  >
                    <span className="text-rose-800 font-semibold truncate max-w-[140px]">
                      ลบ "{p.fullName}"?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteProsecutor(p);
                        setConfirmDeleteId(null);
                      }}
                      className="px-1.5 py-0.2 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] cursor-pointer"
                    >
                      ลบ
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-1 py-0.2 rounded bg-white border border-slate-200 text-slate-600 text-[10px] cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={p.id}
                  className={`inline-flex items-center rounded-md border transition ${
                    isSelected
                      ? isTeal
                        ? 'bg-teal-600 text-white border-teal-700 shadow-2xs'
                        : 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                      : isResolvedCandidate
                        ? isTeal
                          ? 'bg-teal-50 text-teal-950 border-teal-500 ring-1 ring-teal-300 shadow-2xs'
                          : 'bg-indigo-50 text-indigo-950 border-indigo-500 ring-1 ring-indigo-300 shadow-2xs'
                        : isTeal
                          ? 'bg-slate-50 hover:bg-teal-50 text-slate-700 border-slate-200 hover:border-teal-300'
                          : 'bg-slate-50 hover:bg-blue-50 text-slate-700 border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectProsecutor(p)}
                    className={`flex items-center gap-1 cursor-pointer text-left ${
                      compactTabs ? 'px-2 py-0.5 text-[10.5px]' : 'px-2 py-1 text-[11px]'
                    } font-semibold`}
                    title={
                      p.shortName
                        ? `คลิกเลือก ${p.fullName} (หรือพิมพ์ชื่อย่อ "${p.shortName}")`
                        : `คลิกเลือก ${p.fullName}`
                    }
                  >
                    {isSelected && <Check className="w-3 h-3 shrink-0" />}
                    {p.shortName && (
                      <span
                        className={`px-1 rounded text-[9.5px] font-bold ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : isTeal
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-indigo-100 text-indigo-800'
                        }`}
                      >
                        {p.shortName}
                      </span>
                    )}
                    <span className="truncate max-w-[160px]">{p.fullName}</span>
                  </button>

                  {canManageProsecutors && onDeleteProsecutor && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteId(p.id);
                      }}
                      className={`pr-1.5 pl-0.5 py-0.5 cursor-pointer rounded-r-md transition ${
                        isSelected
                          ? 'text-white/80 hover:text-white'
                          : 'text-slate-400 hover:text-rose-600'
                      }`}
                      title={`ลบชื่อ${roleLabel} "${p.fullName}" ออกจากระบบ`}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              );
            })}

            {hasMoreTabs && (
              <button
                type="button"
                onClick={() => setShowAllTabs((prev) => !prev)}
                className="px-2 py-0.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-[10.5px] text-slate-600 font-semibold cursor-pointer"
              >
                {showAllTabs ? 'ย่อลง' : `ดูทั้งหมด (${prosecutors.length})`}
              </button>
            )}

            {canManageProsecutors && onQuickAddProsecutor && (
              <button
                type="button"
                onClick={() => {
                  setShowInlineAdd((prev) => !prev);
                  if (!showInlineAdd && trimmedVal && !isExactDirectoryMatch) {
                    setNewFullName(trimmedVal);
                    setNewShortName(suggestShortNameFromFullName(trimmedVal));
                  }
                }}
                className={`px-2 py-0.5 rounded-md border border-dashed text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  isTeal
                    ? 'border-teal-300 bg-teal-50/70 hover:bg-teal-100 text-teal-700'
                    : 'border-blue-300 bg-blue-50/70 hover:bg-blue-100 text-blue-700'
                }`}
                title={`เพิ่มชื่อ${roleLabel}และชื่อย่อเข้าในระบบทันที`}
              >
                <Plus className="w-3 h-3" />
                <span>เพิ่มชื่อ{roleLabel}</span>
              </button>
            )}

            {onOpenDirectoryManager && (
              <button
                type="button"
                onClick={onOpenDirectoryManager}
                className="px-2 py-0.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title={`เปิดหน้าต่างจัดการรายชื่อ${roleLabel}ในระบบ (เพิ่ม / แก้ไข / ลบ)`}
              >
                <Users className={`w-3 h-3 ${isTeal ? 'text-teal-600' : 'text-indigo-600'}`} />
                <span>จัดการรายชื่อ ({prosecutors.length})</span>
              </button>
            )}
          </div>

          {prosecutors.length === 0 && !showInlineAdd && (
            <div className="text-[10.5px] text-slate-500">
              ยังไม่มีรายชื่อ{roleLabel}ในระบบ — กด <strong>+ เพิ่มชื่อ{roleLabel}</strong> เพื่อบันทึกไว้เป็นแท็บตัวเลือกและพิมพ์ชื่อย่อเลือกอัตโนมัติ
            </div>
          )}

          {/* Inline quick add bar */}
          {showInlineAdd && canManageProsecutors && onQuickAddProsecutor && (
            <div
              className={`p-2.5 rounded-xl border space-y-2 ${
                isTeal
                  ? 'bg-teal-50/70 border-teal-200'
                  : 'bg-blue-50/70 border-blue-200'
              }`}
            >
              <div
                className={`flex items-center justify-between text-[11px] font-bold ${
                  isTeal ? 'text-teal-900' : 'text-blue-900'
                }`}
              >
                <span className="flex items-center gap-1">
                  <UserPlus className={`w-3.5 h-3.5 ${isTeal ? 'text-teal-600' : 'text-blue-600'}`} />
                  <span>เพิ่มชื่อ{roleLabel}เข้าในระบบ</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowInlineAdd(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                <input
                  type="text"
                  value={newFullName}
                  onChange={(e) => {
                    const v = e.target.value;
                    setNewFullName(v);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveInlineNew();
                    }
                  }}
                  placeholder={
                    isTeal
                      ? 'ชื่อ-สกุลเต็ม เช่น นายสมชาย ใจดี'
                      : 'ชื่อ-สกุลเต็ม เช่น นายธนพล บุญเจริญ'
                  }
                  className={`sm:col-span-6 px-2.5 py-1.5 text-xs border rounded-lg bg-white focus:outline-hidden focus:ring-2 ${
                    isTeal
                      ? 'border-teal-200 focus:ring-teal-500/30'
                      : 'border-blue-200 focus:ring-blue-500/30'
                  }`}
                />
                <input
                  type="text"
                  value={newShortName}
                  onChange={(e) => setNewShortName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveInlineNew();
                    }
                  }}
                  placeholder="ชื่อย่อ เช่น ธพ, สช"
                  className={`sm:col-span-3 px-2.5 py-1.5 text-xs border rounded-lg bg-white focus:outline-hidden focus:ring-2 ${
                    isTeal
                      ? 'border-teal-200 focus:ring-teal-500/30'
                      : 'border-blue-200 focus:ring-blue-500/30'
                  }`}
                />
                <button
                  type="button"
                  disabled={!newFullName.trim() || isSavingNew}
                  onClick={handleSaveInlineNew}
                  className={`sm:col-span-3 px-2.5 py-1.5 rounded-lg text-white text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                    isTeal
                      ? 'bg-teal-600 hover:bg-teal-700'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {isSavingNew ? 'กำลังบันทึก...' : 'บันทึกและเลือก'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
