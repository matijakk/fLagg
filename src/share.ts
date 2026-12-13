import type { DailyResult } from './storage/ResultsStore';
import { formatDateHr } from './dates';
import { MODE_LABEL } from './strings';

export { formatDateHr };

const PER_ROW = 10;

/** Tekst za dijeljenje u stilu Wordlea. Čista funkcija. */
export function buildShareText(result: DailyResult, url: string): string {
  const lines = [`fLagg ${formatDateHr(result.date)}${result.practice ? ' (trening)' : ''}`];
  for (const part of result.parts) {
    lines.push('', `${MODE_LABEL[part.mode]}: ${part.score}`);
    const marks = part.answers.map((a) => (a.correct ? '✅' : '❌'));
    for (let i = 0; i < marks.length; i += PER_ROW) lines.push(marks.slice(i, i + PER_ROW).join(''));
  }
  lines.push('', `Ukupno: ${result.totalScore} 🏁`, url);
  return lines.join('\n');
}

/** Web Share API na touch uređajima, inače clipboard. */
export async function shareText(
  text: string,
): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && typeof navigator.share === 'function') {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
