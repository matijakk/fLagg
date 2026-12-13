import { applyAnswer, initialScore, type ScoreState } from './scoring';
import type { AnswerRecord, Question, QuestionSource, Tier } from './types';

export type Phase = 'ready' | 'question' | 'feedback' | 'over';

export interface EngineOptions {
  source: QuestionSource;
  durationMs: number;
  /** oduzima se od preostalog vremena za svaki netočan odgovor */
  penaltyMs: number;
  tierOf: (code: string) => Tier;
  /** injektirani sat (ms) — testovi ga zamjenjuju */
  now?: () => number;
}

export interface AnswerOutcome {
  correct: boolean;
  points: number;
  answer: string;
  picked: string;
}

/**
 * Stanje jedne igre (jednog dijela). Bez DOM-a; UI zove start/answer/advance/tick.
 * Timer teče i tijekom feedbacka.
 */
export class GameEngine {
  phase: Phase = 'ready';
  question: Question | null = null;
  score: ScoreState = initialScore();
  readonly answers: AnswerRecord[] = [];

  private endAt = 0;
  private readonly now: () => number;

  constructor(private readonly opts: EngineOptions) {
    this.now = opts.now ?? (() => performance.now());
  }

  start(): void {
    if (this.phase !== 'ready') return;
    this.endAt = this.now() + this.opts.durationMs;
    this.question = this.opts.source.next();
    this.phase = this.question ? 'question' : 'over';
  }

  timeLeftMs(): number {
    if (this.phase === 'ready') return this.opts.durationMs;
    return Math.max(0, this.endAt - this.now());
  }

  answer(picked: string): AnswerOutcome | null {
    if (this.phase !== 'question' || !this.question) return null;
    if (this.tick()) return null;
    const q = this.question;
    const correct = picked === q.answer;
    const { state, points } = applyAnswer(this.score, correct, this.opts.tierOf(q.answer));
    this.score = state;
    this.answers.push({ code: q.answer, pickedCode: picked, correct, points });
    if (!correct) this.endAt -= this.opts.penaltyMs;
    this.phase = 'feedback';
    return { correct, points, answer: q.answer, picked };
  }

  /** Nakon feedbacka: sljedeće pitanje ili kraj. */
  advance(): void {
    if (this.phase !== 'feedback') return;
    if (this.tick()) return;
    this.question = this.opts.source.next();
    this.phase = this.question ? 'question' : 'over';
  }

  /** Provjeri istek vremena; vraća true ako je igra gotova. */
  tick(): boolean {
    if (this.phase === 'question' || this.phase === 'feedback') {
      if (this.endAt - this.now() <= 0) this.phase = 'over';
    }
    return this.phase === 'over';
  }

  upcoming(n: number): Question[] {
    return this.opts.source.peek(n);
  }
}
