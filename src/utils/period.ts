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

export function formatProjectPeriod(periodStart: string, periodEnd?: string): string {
  const start = periodStart.trim();
  const end = periodEnd?.trim();
  if (!end || end === start) {
    return formatToken(start);
  }
  return `${formatToken(start)} to ${formatToken(end)}`;
}
