const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const YEAR_MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const YEAR_RE = /^\d{4}$/;

function formatToken(token: string): string {
  const trimmed = token.trim();
  if (trimmed === 'Present') {
    return 'Present';
  }
  const ym = YEAR_MONTH_RE.exec(trimmed);
  if (ym) {
    const year = ym[1];
    const monthIndex = Number(ym[2]) - 1;
    const monthLabel = MONTHS[monthIndex];
    if (year && monthLabel) {
      return `${monthLabel} ${year}`;
    }
  }
  if (YEAR_RE.test(trimmed)) {
    return trimmed;
  }
  return trimmed;
}

export interface PeriodComparable {
  periodStart: string;
  periodEnd?: string;
  publishedAt?: Date | string;
  order?: number;
}

function periodRank(token: string, boundary: 'start' | 'end'): number {
  const trimmed = token.trim();
  if (trimmed === 'Present') {
    return Number.POSITIVE_INFINITY;
  }
  const ym = YEAR_MONTH_RE.exec(trimmed);
  if (ym) {
    return Number(ym[1]) * 100 + Number(ym[2]);
  }
  if (YEAR_RE.test(trimmed)) {
    return Number(trimmed) * 100 + (boundary === 'end' ? 12 : 1);
  }
  return 0;
}

export function compareProjectPeriodsDesc(a: PeriodComparable, b: PeriodComparable): number {
  const endA = periodRank(a.periodEnd ?? a.periodStart, 'end');
  const endB = periodRank(b.periodEnd ?? b.periodStart, 'end');
  if (endA !== endB) {
    return endB - endA;
  }
  const startA = periodRank(a.periodStart, 'start');
  const startB = periodRank(b.periodStart, 'start');
  if (startA !== startB) {
    return startB - startA;
  }
  const orderDiff = (a.order ?? 100) - (b.order ?? 100);
  if (orderDiff !== 0) {
    return orderDiff;
  }
  const pubA = a.publishedAt ? Date.parse(String(a.publishedAt)) : 0;
  const pubB = b.publishedAt ? Date.parse(String(b.publishedAt)) : 0;
  return pubB - pubA;
}

export function formatProjectPeriod(periodStart: string, periodEnd?: string): string {
  const start = periodStart.trim();
  const end = periodEnd?.trim();
  if (!end || end === start) {
    return formatToken(start);
  }
  return `${formatToken(start)} to ${formatToken(end)}`;
}
