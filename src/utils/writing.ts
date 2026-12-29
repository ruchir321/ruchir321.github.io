const UTC_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export interface WritingLedgerRow {
  area: string;
  change: string;
  outcome: string;
}

export interface WritingLedger {
  caption: string;
  rows: WritingLedgerRow[];
}

export const WRITING_SUMMARIES: Record<string, string> = {
  'deleting-46-percent-ai-codebase':
    'Cutting 258,912 lines of dead AI code and noisy tests in 3 days kept a live platform running with zero downtime and made every remaining test signal real regressions.',
  'multi-agent-build-week-4-lanes':
    'Splitting 1,163 files into 4 isolated ownership lanes and separating builders from approvers landed 129 verified merges in 46 hours with zero cross-lane overlap across the final 21 merges.',
};

export const WRITING_LEDGERS: Record<string, WritingLedger> = {
  'deleting-46-percent-ai-codebase': {
    caption: 'Dec 5 to Dec 15 audit · All 18 packages intact',
    rows: [
      { area: 'Production Python', change: '212,626 to 114,104 lines', outcome: '-46.3%' },
      { area: 'Python tests', change: '259,694 to 99,304 lines', outcome: '-61.8%' },
      { area: 'Test functions', change: '10,146 to 1,806 tests', outcome: '-82.2%' },
      { area: 'Total tracked files', change: '1,384 to 922 files', outcome: '-33.4% (-462)' },
    ],
  },
  'multi-agent-build-week-4-lanes': {
    caption: '46-hour Build Week audit · Dec 3 to Dec 5',
    rows: [
      { area: 'Build lanes', change: '9 tangled to 4 isolated', outcome: '80-min audit' },
      { area: 'File ownership', change: '1,163 files · 557 rules', outcome: '0 unmapped' },
      { area: 'Verified merges', change: '4 lanes + shared ops', outcome: '129 total' },
      { area: 'Day-2 lane isolation', change: 'Final 21 merges', outcome: '21 / 21 single-lane' },
    ],
  },
};

export function formatWritingDate(date: Date): string {
  return UTC_DATE_FORMATTER.format(date);
}

export function resolveReadingTime(explicit?: string, body?: string): string {
  if (explicit && explicit.trim().length > 0) {
    return explicit.trim();
  }
  const words = (body ?? '').trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 220));
  return `${minutes} min read`;
}
