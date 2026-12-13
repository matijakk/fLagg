/** Pomoćne funkcije za datume u obliku YYYY-MM-DD (kalendarski, bez vremenske zone). */

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "2026-12-13" → "13. 12. 2026." */
export function formatDateHr(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${d}. ${m}. ${y}.`;
}

/** "2026-12-13" → "nedjelja, 13. prosinca" */
export function formatDateLong(date: string): string {
  return new Intl.DateTimeFormat('hr-HR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}
