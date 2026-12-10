const UTC_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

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
