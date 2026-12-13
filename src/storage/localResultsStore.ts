import { addDays } from '../dates';
import { DEFAULT_PENALTY_SEC, type PenaltySec } from '../game/scoring';
import type { AnswerRecord, Mode } from '../game/types';
import type {
  DailyResult,
  FreeGameResult,
  RecordEntry,
  ResultsStore,
  Stats,
} from './ResultsStore';

/** Minimalni dio Storage API-ja (localStorage ili zamjena u testovima). */
export type KeyValue = Pick<Storage, 'getItem' | 'setItem'>;

const PREFIX = 'flagg:v1:';
const K_DAILY = PREFIX + 'daily';
const K_BEST = PREFIX + 'best';
const K_HISTORY = PREFIX + 'history';
const HISTORY_LIMIT = 300;

interface HistoryEntry {
  kind: 'free' | 'daily' | 'practice';
  finishedAt: string;
  correct: number;
  wrong: number;
  missed: string[];
}

const bestKey = (mode: Mode, durationSec: number, penaltySec: PenaltySec) =>
  `${mode}:${durationSec}:${penaltySec}`;
const prevDate = (date: string) => addDays(date, -1);

export class LocalResultsStore implements ResultsStore {
  constructor(private readonly kv: KeyValue = localStorage) {}

  private read<T>(key: string, fallback: T): T {
    try {
      const raw = this.kv.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  private write(key: string, value: unknown): void {
    try {
      this.kv.setItem(key, JSON.stringify(value));
    } catch {
      /* kvota / privatni način — igra radi i bez spremanja */
    }
  }

  private pushHistory(kind: HistoryEntry['kind'], finishedAt: string, answers: AnswerRecord[]) {
    const history = this.read<HistoryEntry[]>(K_HISTORY, []);
    history.push({
      kind,
      finishedAt,
      correct: answers.filter((a) => a.correct).length,
      wrong: answers.filter((a) => !a.correct).length,
      missed: answers.filter((a) => !a.correct).map((a) => a.code),
    });
    this.write(K_HISTORY, history.slice(-HISTORY_LIMIT));
  }

  async getDaily(date: string): Promise<DailyResult | null> {
    return this.read<Record<string, DailyResult>>(K_DAILY, {})[date] ?? null;
  }

  async saveDaily(result: Omit<DailyResult, 'practice'>) {
    const all = this.read<Record<string, DailyResult>>(K_DAILY, {});
    const counted = !all[result.date];
    const saved: DailyResult = { ...result, practice: !counted };
    if (counted) {
      all[result.date] = saved;
      this.write(K_DAILY, all);
    }
    this.pushHistory(
      counted ? 'daily' : 'practice',
      result.finishedAt,
      result.parts.flatMap((p) => p.answers),
    );
    return { counted, saved };
  }

  async listDaily(fromDate?: string, toDate?: string): Promise<DailyResult[]> {
    return Object.values(this.read<Record<string, DailyResult>>(K_DAILY, {}))
      .filter((r) => (!fromDate || r.date >= fromDate) && (!toDate || r.date <= toDate))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async saveFreeGame(result: FreeGameResult) {
    const best = this.read<Record<string, number>>(K_BEST, {});
    const key = bestKey(result.mode, result.durationSec, result.penaltySec);
    const prev = best[key];
    const isRecord = result.score > 0 && (prev === undefined || result.score > prev);
    if (isRecord) {
      best[key] = result.score;
      this.write(K_BEST, best);
    }
    this.pushHistory('free', result.finishedAt, result.answers);
    return { isRecord, best: Math.max(prev ?? 0, result.score) };
  }

  async getBest(mode: Mode, durationSec: number, penaltySec: PenaltySec): Promise<number | null> {
    return this.read<Record<string, number>>(K_BEST, {})[bestKey(mode, durationSec, penaltySec)] ?? null;
  }

  async getStats(today: string): Promise<Stats> {
    const history = this.read<HistoryEntry[]>(K_HISTORY, []);
    const daily = this.read<Record<string, DailyResult>>(K_DAILY, {});
    const best = this.read<Record<string, number>>(K_BEST, {});

    const records: RecordEntry[] = Object.entries(best).map(([key, score]) => {
      const [mode, dur, pen] = key.split(':');
      return {
        mode: mode as Mode,
        durationSec: Number(dur),
        penaltySec: Number(pen ?? DEFAULT_PENALTY_SEC) as PenaltySec,
        score,
      };
    });

    let streak = 0;
    let day = daily[today] ? today : prevDate(today);
    while (daily[day]) {
      streak++;
      day = prevDate(day);
    }

    const missCount = new Map<string, number>();
    for (const h of history) for (const c of h.missed) missCount.set(c, (missCount.get(c) ?? 0) + 1);
    const mostMissed = [...missCount.entries()]
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code))
      .slice(0, 10);

    const dailyScores = Object.values(daily).map((d) => d.totalScore);
    return {
      gamesPlayed: history.length,
      totalCorrect: history.reduce((s, h) => s + h.correct, 0),
      totalWrong: history.reduce((s, h) => s + h.wrong, 0),
      records,
      dailyStreak: streak,
      dailyPlayed: dailyScores.length,
      bestDaily: dailyScores.length ? Math.max(...dailyScores) : null,
      mostMissed,
    };
  }
}
