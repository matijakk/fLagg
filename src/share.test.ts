import { describe, expect, it } from 'vitest';
import { buildShareText, formatDateHr } from './share';
import type { DailyResult } from './storage/ResultsStore';

const answers = (pattern: string) =>
  [...pattern].map((ch, i) => ({
    code: `c${i}`,
    pickedCode: ch === '1' ? `c${i}` : 'x',
    correct: ch === '1',
    points: ch === '1' ? 100 : 0,
  }));

const result: DailyResult = {
  version: 1,
  date: '2026-12-13',
  parts: [
    { mode: 'nameToFlag', durationSec: 60, penaltySec: 1, score: 1100, correct: 11, wrong: 1, answers: answers('111101111111') },
    { mode: 'flagToName', durationSec: 60, penaltySec: 1, score: 300, correct: 3, wrong: 1, answers: answers('1011') },
  ],
  totalScore: 1400,
  correctCodes: [],
  practice: false,
  finishedAt: '',
};

describe('share', () => {
  it('formatira datum na hrvatski način', () => {
    expect(formatDateHr('2026-01-05')).toBe('5. 1. 2026.');
  });

  it('gradi tekst s emoji nizovima u redovima po 10', () => {
    expect(buildShareText(result, 'https://x.github.io/fLagg/')).toBe(
      [
        'fLagg 13. 12. 2026.',
        '',
        'Država → zastava: 1100',
        '✅✅✅✅❌✅✅✅✅✅',
        '✅✅',
        '',
        'Zastava → država: 300',
        '✅❌✅✅',
        '',
        'Ukupno: 1400 🏁',
        'https://x.github.io/fLagg/',
      ].join('\n'),
    );
  });

  it('označava trening', () => {
    expect(buildShareText({ ...result, practice: true }, '')).toMatch(/^fLagg 13\. 12\. 2026\. \(trening\)/);
  });
});
