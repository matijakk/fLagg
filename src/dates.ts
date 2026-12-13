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

/**
 * Raspon tjedna: "7.–13. 12. 2026.", "30. 11. – 6. 12. 2026.",
 * "28. 12. 2026. – 3. 1. 2027."
 */
export function formatRangeHr(from: string, to: string): string {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  if (y1 !== y2) return `${formatDateHr(from)} – ${formatDateHr(to)}`;
  if (m1 !== m2) return `${d1}. ${m1}. – ${d2}. ${m2}. ${y2}.`;
  return `${d1}.–${d2}. ${m2}. ${y2}.`;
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
