import { AppealCase, MonthlyDutyRoster, ProsecutorProfile, LegalOfficerProfile } from '../types/appeal';

const THAI_TITLES_REGEX =
  /^(?:ว่าที่\s*ร\.ต\.|ร\.ต\.อ\.|ร\.ต\.ท\.|ร\.ต\.ต\.|พ\.ต\.ท\.|พ\.ต\.อ\.|ดร\.|นางสาว|น\.ส\.|นาง|นาย|อัยการ|อ\.)\s*/i;

const PROSECUTOR_ABBREV_PREFIX_REGEX = /^(?:อ\.\s*|อัยการ\s*)/i;

export function generateProsecutorId(): string {
  return `pros_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function generateLegalOfficerId(): string {
  return `lo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * ตรวจสอบว่าข้อความขึ้นต้นด้วย "อ." หรือ "อัยการ" (เช่น "อ.นพกช") หรือไม่
 */
export function hasProsecutorAbbrevPrefix(name: string): boolean {
  return PROSECUTOR_ABBREV_PREFIX_REGEX.test((name || '').trim());
}

/**
 * ตัดคำนำหน้าชื่อภาษาไทยออก รวมถึง "อ." / "อัยการ" เพื่อให้ข้อความหลัง อ. เป็นชื่ออัยการโดยตรง
 */
export function stripThaiTitles(name: string): string {
  let result = (name || '').trim().replace(/\s+/g, ' ');
  for (let i = 0; i < 3; i++) {
    const next = result.replace(THAI_TITLES_REGEX, '').trim();
    if (next === result) break;
    result = next;
  }
  return result;
}

export function getProsecutorNameTokens(fullName: string): {
  stripped: string;
  firstName: string;
  lastName: string;
  words: string[];
} {
  const stripped = stripThaiTitles(fullName).toLowerCase();
  const words = stripped.split(/\s+/).filter(Boolean);
  return {
    stripped,
    firstName: words[0] || '',
    lastName: words.length > 1 ? words[words.length - 1] : '',
    words,
  };
}

/**
 * สร้างตัวอักษรย่ออัตโนมัติจากชื่อ-สกุล (เช่น "นายธนพล บุญเจริญ" -> "ธบ")
 */
export function computeAutoInitials(fullName: string): string {
  const stripped = stripThaiTitles(fullName);
  if (!stripped) return '';
  const words = stripped.split(/\s+/).filter(Boolean);
  return words
    .map((word) => {
      // ดึงพยัญชนะต้นตัวแรก (ข้ามสระนำ เ แ โ ใ ไ)
      const consonantMatch = word.match(/[ก-ฮa-zA-Z0-9]/);
      return consonantMatch ? consonantMatch[0] : word[0];
    })
    .join('')
    .toLowerCase();
}

export function normalizeShortcutText(text: string): string {
  return (text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/^อ\./, '');
}

/**
 * เทียบข้อความ (เช่น "อ.นพกช" หรือ "นพกช" หรือชื่อย่อ) เพื่อหาตัวตนอัยการในระบบแบบไม่กำกวม
 * หากมีคำนำหน้า "อ." จะสังเกตข้อความหลัง "อ." ว่าเป็นชื่อของอัยการเจ้าของสำนวนนั้น
 */
export function resolveProsecutorFromText(
  rawText: string | undefined,
  prosecutors: ProsecutorProfile[]
): ProsecutorProfile | null {
  const rawTrimmed = (rawText || '').trim();
  if (!rawTrimmed || rawTrimmed === '-' || prosecutors.length === 0) return null;

  const rawLower = rawTrimmed.toLowerCase();

  // 1. ตรงกับชื่อเต็มเป๊ะ
  const exactFull = prosecutors.find((p) => p.fullName.trim().toLowerCase() === rawLower);
  if (exactFull) return exactFull;

  // 2. แยกชื่อหลัง "อ." หรือคำนำหน้าออก (เช่น "อ.นพกช" -> "นพกช")
  const strippedQuery = stripThaiTitles(rawTrimmed).toLowerCase();
  const queryWords = strippedQuery.split(/\s+/).filter(Boolean);
  const queryFirstWord = queryWords[0] || '';
  const isPrefixedWithAbbrev = hasProsecutorAbbrevPrefix(rawTrimmed);

  if (strippedQuery) {
    // 2a. ตรงกับชื่อ+นามสกุลที่ตัดคำนำหน้าแล้วเป๊ะ
    const exactStrippedMatches = prosecutors.filter(
      (p) => stripThaiTitles(p.fullName).toLowerCase() === strippedQuery
    );
    if (exactStrippedMatches.length === 1) return exactStrippedMatches[0];

    // 2b. ตรงกับ "ชื่อจริง" (คำแรกหลังคำนำหน้า/หลัง อ.) เป๊ะ เช่น "อ.นพกช" -> "นายนพกช พวงหอม"
    if (queryWords.length === 1 && queryFirstWord.length >= 2) {
      const exactFirstNameMatches = prosecutors.filter((p) => {
        const tokens = getProsecutorNameTokens(p.fullName);
        return tokens.firstName === queryFirstWord;
      });
      if (exactFirstNameMatches.length === 1) return exactFirstNameMatches[0];
    }

    // 2c. ตรงกับคำขึ้นต้นชื่อจริง (กรณีพิมพ์หรือบันทึกชื่อย่อหลัง อ. แบบไม่กำกวม)
    if (strippedQuery.length >= 2) {
      const prefixMatches = prosecutors.filter((p) => {
        const tokens = getProsecutorNameTokens(p.fullName);
        return (
          tokens.stripped.startsWith(strippedQuery) ||
          (queryWords.length === 1 && tokens.firstName.startsWith(queryFirstWord))
        );
      });
      if (prefixMatches.length === 1 && (isPrefixedWithAbbrev || strippedQuery.length >= 3)) {
        return prefixMatches[0];
      }
    }

    // 2d. กรณีระบุชื่อและนามสกุลบางส่วน เช่น "อ.นพกช พวงหอม"
    if (queryWords.length >= 2) {
      const multiWordMatches = prosecutors.filter((p) => {
        const tokens = getProsecutorNameTokens(p.fullName);
        return queryWords.every((qw) => tokens.words.some((w) => w.startsWith(qw)));
      });
      if (multiWordMatches.length === 1) return multiWordMatches[0];
    }
  }

  // 3. ตรวจจาก shortName แบบไม่กำกวม
  const cleanShort = normalizeShortcutText(rawTrimmed);
  const shortMatches = prosecutors.filter((p) => {
    const s = (p.shortName || '').trim().toLowerCase();
    const sClean = normalizeShortcutText(p.shortName || '');
    return s && (s === rawLower || (cleanShort && sClean === cleanShort));
  });
  if (shortMatches.length === 1) return shortMatches[0];

  return null;
}

/**
 * แปลงชื่ออัยการ (เช่น "อ.นพกช") เป็นชื่อ-สกุลเต็มจากรายชื่ออัยการในระบบหากพบตรงกันเพียง 1 ท่าน
 */
export function resolveProsecutorFullName(
  rawText: string | undefined,
  prosecutors: ProsecutorProfile[]
): string {
  const trimmed = (rawText || '').trim();
  if (!trimmed || trimmed === '-') return trimmed || '-';
  const matched = resolveProsecutorFromText(trimmed, prosecutors);
  return matched ? matched.fullName : trimmed;
}

/**
 * แปลงชื่อเต็มอัยการเป็นรูปแบบชื่อย่อ (เช่น "นางสาวคัทรินทร์ ทรัพย์อำนวยโชค" -> "อ.คัทรินทร์")
 */
export function formatShortProsecutorDisplay(rawName?: string): string {
  const clean = (rawName || '').trim();
  if (
    !clean ||
    clean === '-' ||
    clean === 'รอกำหนด' ||
    clean === 'ผู้ดูแลสำนวน' ||
    clean.startsWith('ไม่ระบุ') ||
    clean.startsWith('รอ')
  ) {
    return clean || 'รอกำหนด';
  }

  if (clean.includes('/')) {
    return clean
      .split('/')
      .map((part) => formatShortProsecutorDisplay(part))
      .join(' / ');
  }

  if (/^(?:นิติกร|ทนาย|พนักงาน|เจ้าหน้าที่)/.test(clean)) {
    return clean;
  }

  const stripped = stripThaiTitles(clean);
  const firstWord = stripped.split(/\s+/).filter(Boolean)[0];
  if (!firstWord || firstWord.length < 2) return clean;
  return `อ.${firstWord}`;
}

export interface ProsecutorMatchResult {
  prosecutor: ProsecutorProfile;
  matchType:
    | 'exact_short'
    | 'exact_name'
    | 'prefix_short'
    | 'name_prefix'
    | 'auto_initials'
    | 'contains';
  score: number;
}

/**
 * ค้นหาและจัดอันดับรายชื่ออัยการตามคำที่พิมพ์
 * (รองรับ "อ.<ชื่อ>" เช่น "อ.นพกช", ชื่อจริง, นามสกุล, ชื่อย่อ และอักษรย่อ)
 */
export function findProsecutorMatches(
  query: string,
  prosecutors: ProsecutorProfile[]
): ProsecutorMatchResult[] {
  const rawTrimmed = (query || '').trim().toLowerCase();
  const strippedQuery = stripThaiTitles(query).toLowerCase();
  const cleanQuery = normalizeShortcutText(query);
  const effectiveQuery = strippedQuery || rawTrimmed;
  if (!rawTrimmed || prosecutors.length === 0) return [];

  const queryWords = effectiveQuery.split(/\s+/).filter(Boolean);
  const results: ProsecutorMatchResult[] = [];

  for (const p of prosecutors) {
    const fullLower = p.fullName.trim().toLowerCase();
    const tokens = getProsecutorNameTokens(p.fullName);
    const shortLower = (p.shortName || '').trim().toLowerCase();
    const shortClean = normalizeShortcutText(p.shortName || '');
    const autoInit = computeAutoInitials(p.fullName);

    // ถ้าตรงกับชื่อเต็มอยู่แล้วไม่ต้องแนะนำซ้ำ
    if (fullLower === rawTrimmed) {
      continue;
    }

    if (shortLower && (shortLower === rawTrimmed || (cleanQuery && shortClean === cleanQuery))) {
      results.push({ prosecutor: p, matchType: 'exact_short', score: 100 });
      continue;
    }

    // ตรงกับข้อความหลัง "อ." หรือชื่อจริงแบบตรงตัว เช่น "อ.นพกช" -> "นายนพกช พวงหอม"
    if (
      effectiveQuery &&
      (tokens.stripped === effectiveQuery ||
        (queryWords.length === 1 && tokens.firstName === queryWords[0]))
    ) {
      results.push({ prosecutor: p, matchType: 'exact_name', score: 98 });
      continue;
    }

    if (
      shortLower &&
      (shortLower.startsWith(rawTrimmed) || (cleanQuery && shortClean.startsWith(cleanQuery)))
    ) {
      results.push({ prosecutor: p, matchType: 'prefix_short', score: 86 });
      continue;
    }

    if (
      tokens.stripped.startsWith(effectiveQuery) ||
      fullLower.startsWith(rawTrimmed) ||
      tokens.words.some((w) => w.startsWith(effectiveQuery)) ||
      (queryWords.length > 1 &&
        queryWords.every((qw) => tokens.words.some((w) => w.startsWith(qw))))
    ) {
      results.push({ prosecutor: p, matchType: 'name_prefix', score: 82 });
      continue;
    }

    if (cleanQuery && autoInit && (autoInit === cleanQuery || autoInit.startsWith(cleanQuery))) {
      results.push({
        prosecutor: p,
        matchType: 'auto_initials',
        score: autoInit === cleanQuery ? 75 : 70,
      });
      continue;
    }

    if (
      tokens.stripped.includes(effectiveQuery) ||
      fullLower.includes(rawTrimmed) ||
      (shortLower && shortLower.includes(rawTrimmed))
    ) {
      results.push({ prosecutor: p, matchType: 'contains', score: 40 });
    }
  }

  return results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.prosecutor.fullName.localeCompare(b.prosecutor.fullName, 'th');
  });
}

/**
 * ตรวจสอบว่าข้อความที่พิมพ์ตรงกับ "ชื่อย่อ" หรือ "อ.<ชื่อจริง>" แบบไม่กำกวม
 * (มี 1 คนเท่านั้น และไม่มีชื่ออื่นขึ้นต้นด้วยคำนี้เพื่อกันเลือกเร็วเกินขณะกำลังพิมพ์ต่อ)
 */
export function findUniqueExactShortMatch(
  typedText: string,
  prosecutors: ProsecutorProfile[]
): ProsecutorProfile | null {
  const rawTrimmed = (typedText || '').trim().toLowerCase();
  const cleanTyped = normalizeShortcutText(typedText);
  if (!rawTrimmed || prosecutors.length === 0) return null;

  // 1. ตรงกับ "ชื่อย่อ" ที่ตั้งไว้แบบไม่กำกวม
  const exactMatches = prosecutors.filter((p) => {
    const s = (p.shortName || '').trim().toLowerCase();
    const sClean = normalizeShortcutText(p.shortName || '');
    return s && (s === rawTrimmed || (cleanTyped && sClean === cleanTyped));
  });

  if (exactMatches.length === 1) {
    const target = exactMatches[0];
    const hasLongerSibling = prosecutors.some((other) => {
      if (other.id === target.id) return false;
      const os = (other.shortName || '').trim().toLowerCase();
      const osClean = normalizeShortcutText(other.shortName || '');
      return (
        (os && os !== rawTrimmed && os.startsWith(rawTrimmed)) ||
        (osClean && cleanTyped && osClean !== cleanTyped && osClean.startsWith(cleanTyped))
      );
    });
    if (!hasLongerSibling) return target;
  }

  // 2. กรณีพิมพ์นำหน้าด้วย "อ." หรือ "อัยการ" (เช่น "อ.นพกช") แล้วข้อความหลัง อ. ตรงกับชื่อจริงของอัยการ 1 ท่านแบบไม่กำกวม
  if (hasProsecutorAbbrevPrefix(typedText)) {
    const strippedQuery = stripThaiTitles(typedText).toLowerCase();
    const words = strippedQuery.split(/\s+/).filter(Boolean);
    const firstWord = words[0] || '';
    if (words.length === 1 && firstWord.length >= 2) {
      const nameMatches = prosecutors.filter((p) => {
        const tokens = getProsecutorNameTokens(p.fullName);
        return tokens.firstName === firstWord;
      });
      if (nameMatches.length === 1) {
        const target = nameMatches[0];
        const hasLongerFirstNameSibling = prosecutors.some((other) => {
          if (other.id === target.id) return false;
          const otherTokens = getProsecutorNameTokens(other.fullName);
          return (
            otherTokens.firstName.length > firstWord.length &&
            otherTokens.firstName.startsWith(firstWord)
          );
        });
        if (!hasLongerFirstNameSibling) return target;
      }
    }
  }

  return null;
}

/**
 * ตรวจสอบว่าชื่อฟิลด์/ตัวแปรใน Word เกี่ยวข้องกับอัยการหรือไม่
 */
export function isProsecutorPlaceholderTag(tag: string): boolean {
  const t = (tag || '').trim().toLowerCase();
  return t.includes('อัยการ') || t.includes('prosecutor') || t === 'responsibleperson';
}

/**
 * ตรวจสอบว่าชื่อฟิลด์/ตัวแปรใน Word เกี่ยวข้องกับนิติกรหรือไม่
 */
export function isLegalOfficerPlaceholderTag(tag: string): boolean {
  const t = (tag || '').trim().toLowerCase();
  return t.includes('นิติกร') || t.includes('legalofficer') || t === 'legal_officer';
}

/**
 * แปลงชื่อ/ชื่อย่อนิติกรเป็นชื่อเต็มจากฐานรายชื่อนิติกรในระบบ
 */
export function resolveLegalOfficerFullName(
  rawText: string | undefined,
  legalOfficers: LegalOfficerProfile[]
): string {
  const trimmed = (rawText || '').trim();
  if (!trimmed || trimmed === '-') return trimmed || '-';
  const strippedPref = trimmed.replace(/^นิติกร\s+/i, '').trim();
  const matched =
    resolveProsecutorFromText(trimmed, legalOfficers) ||
    (strippedPref !== trimmed ? resolveProsecutorFromText(strippedPref, legalOfficers) : null);
  return matched ? matched.fullName : trimmed;
}

/**
 * สกัดรายชื่อนิติกรที่มีอยู่เดิมจากตารางเวรชี้ (role ที่มีคำว่า "นิติกร") เพื่อนำเข้าได้ในคลิกเดียว
 */
export function extractExistingLegalOfficerNames(
  dutyRosters: MonthlyDutyRoster[],
  existingDirectory: LegalOfficerProfile[]
): string[] {
  const existingSet = new Set(
    existingDirectory.map((p) => p.fullName.trim().toLowerCase())
  );
  const candidates = new Set<string>();

  for (const r of dutyRosters) {
    for (const d of r.duties || []) {
      for (const off of d.officers || []) {
        const clean = (off.name || '').trim();
        const role = (off.role || '').trim();
        if (!clean || clean === '-' || clean === 'นิติกรเวร') continue;
        if (!role.includes('นิติกร') && !clean.startsWith('นิติกร')) continue;
        if (existingSet.has(clean.toLowerCase())) continue;
        if (resolveProsecutorFromText(clean, existingDirectory)) continue;
        candidates.add(clean);
      }
    }
  }

  return Array.from(candidates).sort((a, b) => a.localeCompare(b, 'th'));
}

/**
 * สร้างคำแนะนำชื่อย่อเริ่มต้นอัตโนมัติ (เช่น "ธบ" จาก "นายธนพล บุญเจริญ")
 */
export function suggestShortNameFromFullName(fullName: string): string {
  const initials = computeAutoInitials(fullName);
  return initials ? initials.toUpperCase() : '';
}

/**
 * สกัดรายชื่ออัยการที่มีอยู่เดิมจากสำนวนและตารางเวรชี้ เพื่อช่วยให้ผู้ใช้นำเข้าได้ในคลิกเดียว
 * (ข้ามชื่อย่ออย่าง "อ.นพกช" หากมีชื่อเต็มในระบบอยู่แล้ว)
 */
export function extractExistingProsecutorNames(
  cases: AppealCase[],
  dutyRosters: MonthlyDutyRoster[],
  existingDirectory: ProsecutorProfile[]
): string[] {
  const existingSet = new Set(
    existingDirectory.map((p) => p.fullName.trim().toLowerCase())
  );
  const candidates = new Set<string>();

  const tryAdd = (raw?: string) => {
    const clean = (raw || '').trim();
    if (!clean || clean === '-' || clean === 'ผู้ดูแลสำนวน') return;
    if (existingSet.has(clean.toLowerCase())) return;
    if (resolveProsecutorFromText(clean, existingDirectory)) return;
    candidates.add(clean);
  };

  for (const c of cases) {
    tryAdd(c.responsiblePerson);
    tryAdd(c.prosecutorName);
    tryAdd(c.submittedToDutyOfficer);
  }

  for (const r of dutyRosters) {
    for (const d of r.duties || []) {
      for (const off of d.officers || []) {
        if ((off.role || '').includes('นิติกร')) continue;
        tryAdd(off.name);
      }
    }
  }

  return Array.from(candidates).sort((a, b) => a.localeCompare(b, 'th'));
}

/**
 * สร้างตัวแปลงชื่ออัยการให้เป็นชื่อมาตรฐานเดียวกัน (Canonical) เพื่อไม่ให้ข้อมูลกระจัดกระจาย
 * เมื่อบางสำนวนใช้ "อ.<ชื่อ>" (เช่น "อ.คัทรินทร์") และบางสำนวนใช้ชื่อเต็ม ("นางสาวคัทรินทร์ ทรัพย์อำนวยโชค")
 */
export function createCaseProsecutorCanonicalizer(
  cases: AppealCase[],
  prosecutors: ProsecutorProfile[] = []
): {
  resolveName: (rawName?: string, fallback?: string) => string;
  resolveProfile: (rawName?: string) => ProsecutorProfile | null;
} {
  const seenFullLower = new Set(
    prosecutors.map((p) => p.fullName.trim().toLowerCase())
  );
  const effectiveDirectory: ProsecutorProfile[] = [...prosecutors];

  // เพิ่มชื่อ-สกุลเต็มที่พบในสำนวนเข้าในชุดเทียบสำรอง กรณียังไม่ได้บันทึกในรายชื่ออัยการกลาง
  for (const c of cases) {
    const candidates = [c.responsiblePerson, c.prosecutorName];
    for (const raw of candidates) {
      const clean = (raw || '').trim();
      if (!clean || clean === '-' || clean.includes('/') || clean.includes('ไม่ระบุ')) {
        continue;
      }
      if (hasProsecutorAbbrevPrefix(clean)) continue;
      const tokens = getProsecutorNameTokens(clean);
      if (tokens.words.length < 2) continue;
      if (seenFullLower.has(clean.toLowerCase())) continue;

      seenFullLower.add(clean.toLowerCase());
      effectiveDirectory.push({
        id: `virtual_${effectiveDirectory.length}`,
        fullName: clean,
        createdAt: '',
        updatedAt: '',
      });
    }
  }

  const cache = new Map<string, { name: string; profile: ProsecutorProfile | null }>();

  const lookup = (rawName?: string, fallback: string = 'ไม่ระบุอัยการเจ้าของสำนวน') => {
    const clean = (rawName || '').trim();
    if (!clean || clean === '-') {
      return { name: fallback, profile: null };
    }
    const cacheKey = `${clean}__${fallback}`;
    const cached = cache.get(cacheKey);
    if (cached) return cached;

    const matched = resolveProsecutorFromText(clean, effectiveDirectory);
    // กรณี matched เป็น virtual profile ให้ถือว่า profile จริงเป็น null ถ้าไม่มี shortName/id จริง
    const realProfile =
      matched && !matched.id.startsWith('virtual_')
        ? matched
        : null;
    const canonicalName = matched ? matched.fullName : clean;
    const entry = { name: canonicalName, profile: realProfile };
    cache.set(cacheKey, entry);
    return entry;
  };

  return {
    resolveName: (rawName?: string, fallback: string = 'ไม่ระบุอัยการเจ้าของสำนวน') =>
      lookup(rawName, fallback).name,
    resolveProfile: (rawName?: string) => lookup(rawName).profile,
  };
}
