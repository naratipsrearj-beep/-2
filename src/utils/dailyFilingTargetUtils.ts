import { AppealCase, DailyFilingTarget } from '../types/appeal';

export interface DailyFilingProgress {
  filingDate: string;
  expectedCount: number | null;
  actualCount: number;
  remainingCount: number;
  isTargetSet: boolean;
  isIncomplete: boolean;
  isComplete: boolean;
  isOverTarget: boolean;
  percent: number;
}

export interface IncompleteDailyFilingAlert {
  filingDate: string;
  expectedCount: number;
  actualCount: number;
  remainingCount: number;
  percent: number;
  updatedBy?: string;
  updatedAt?: string;
}

export function isValidFilingDateStr(dateStr?: string | null): boolean {
  if (!dateStr) return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim());
}

export function getDailyFilingProgress(
  filingDate: string,
  cases: AppealCase[],
  targets: DailyFilingTarget[]
): DailyFilingProgress {
  const cleanDate = (filingDate || '').trim();
  const actualCount = cleanDate
    ? cases.filter((c) => (c.filingDate || '').trim() === cleanDate).length
    : 0;
  const target = cleanDate
    ? targets.find((t) => (t.filingDate || '').trim() === cleanDate && Number(t.expectedCount) > 0)
    : undefined;
  const expectedCount = target ? Math.round(Number(target.expectedCount)) : null;

  if (expectedCount === null || expectedCount <= 0) {
    return {
      filingDate: cleanDate,
      expectedCount: null,
      actualCount,
      remainingCount: 0,
      isTargetSet: false,
      isIncomplete: false,
      isComplete: false,
      isOverTarget: false,
      percent: 0,
    };
  }

  const remainingCount = Math.max(0, expectedCount - actualCount);
  const percent = Math.min(100, Math.round((actualCount / expectedCount) * 100));

  return {
    filingDate: cleanDate,
    expectedCount,
    actualCount,
    remainingCount,
    isTargetSet: true,
    isIncomplete: actualCount < expectedCount,
    isComplete: actualCount === expectedCount,
    isOverTarget: actualCount > expectedCount,
    percent,
  };
}

export function getIncompleteDailyFilingAlerts(
  cases: AppealCase[],
  targets: DailyFilingTarget[]
): IncompleteDailyFilingAlert[] {
  if (!targets || targets.length === 0) return [];

  const countByDate: Record<string, number> = {};
  for (const c of cases) {
    const d = (c.filingDate || '').trim();
    if (!d) continue;
    countByDate[d] = (countByDate[d] || 0) + 1;
  }

  const alerts: IncompleteDailyFilingAlert[] = [];
  for (const t of targets) {
    const d = (t.filingDate || '').trim();
    const expected = Math.round(Number(t.expectedCount || 0));
    if (!isValidFilingDateStr(d) || expected <= 0) continue;

    const actual = countByDate[d] || 0;
    if (actual < expected) {
      alerts.push({
        filingDate: d,
        expectedCount: expected,
        actualCount: actual,
        remainingCount: expected - actual,
        percent: Math.min(100, Math.round((actual / expected) * 100)),
        updatedBy: t.updatedBy,
        updatedAt: t.updatedAt,
      });
    }
  }

  alerts.sort((a, b) => b.filingDate.localeCompare(a.filingDate));
  return alerts;
}
