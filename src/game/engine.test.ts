import { describe, expect, it } from 'vitest';
import { GameEngine } from './engine';
import { createArraySource } from './questions';
import type { Question } from './types';

const q = (answer: string): Question => ({
  mode: 'nameToFlag',
  answer,
  options: [answer, 'x1', 'x2', 'x3'],
});

function setup(n = 10, durationMs = 30_000, penaltyMs = 3000) {
  let t = 1000;
  const clock = { advance: (ms: number) => (t += ms) };
  const engine = new GameEngine({
    source: createArraySource(Array.from({ length: n }, (_, i) => q(`c${i}`))),
    durationMs,
    penaltyMs,
    tierOf: () => 1,
    now: () => t,
  });
  return { engine, clock };
}

describe('GameEngine', () => {
  it('točan odgovor boduje, netočan oduzima 3 s', () => {
    const { engine } = setup();
    engine.start();
    expect(engine.timeLeftMs()).toBe(30_000);
    expect(engine.answer('c0')).toMatchObject({ correct: true, points: 100 });
    engine.advance();
    expect(engine.answer('x1')).toMatchObject({ correct: false, points: 0, answer: 'c1' });
    expect(engine.timeLeftMs()).toBe(27_000);
    expect(engine.score).toEqual({ score: 100, streak: 0, correct: 1, wrong: 1 });
  });

  it.each([
    [1000, 29_000],
    [0, 30_000],
  ])('kazna %i ms', (penaltyMs, left) => {
    const { engine } = setup(10, 30_000, penaltyMs);
    engine.start();
    engine.answer('x1');
    expect(engine.timeLeftMs()).toBe(left);
    expect(engine.score.wrong).toBe(1);
  });

  it('ignorira odgovor tijekom feedbacka', () => {
    const { engine } = setup();
    engine.start();
    engine.answer('c0');
    expect(engine.answer('c0')).toBeNull();
    expect(engine.answers).toHaveLength(1);
  });

  it('igra završava kad istekne vrijeme', () => {
    const { engine, clock } = setup();
    engine.start();
    clock.advance(29_999);
    expect(engine.tick()).toBe(false);
    clock.advance(1);
    expect(engine.tick()).toBe(true);
    expect(engine.phase).toBe('over');
    expect(engine.answer('c0')).toBeNull();
  });

  it('kazna može završiti igru', () => {
    const { engine, clock } = setup();
    engine.start();
    clock.advance(28_000);
    engine.answer('x1');
    expect(engine.tick()).toBe(true);
  });

  it('igra završava kad ponestane pitanja', () => {
    const { engine } = setup(2);
    engine.start();
    engine.answer('c0');
    engine.advance();
    engine.answer('c1');
    engine.advance();
    expect(engine.phase).toBe('over');
  });

  it('combo bonus kroz engine', () => {
    const { engine } = setup();
    engine.start();
    const pts: number[] = [];
    for (let i = 0; i < 5; i++) {
      pts.push(engine.answer(`c${i}`)!.points);
      engine.advance();
    }
    expect(pts).toEqual([100, 100, 100, 110, 120]);
  });
});

describe('GameEngine — typeName', () => {
  function typed(n = 5) {
    let t = 0;
    const engine = new GameEngine({
      source: createArraySource(
        Array.from({ length: n }, (_, i): Question => ({ mode: 'typeName', answer: `c${i}`, options: [] })),
      ),
      durationMs: 30_000,
      penaltyMs: 3000,
      tierOf: () => 1,
      now: () => t,
    });
    engine.start();
    return engine;
  }

  it('×1.5 na osnovne bodove, combo bez množenja', () => {
    const engine = typed();
    const pts: number[] = [];
    for (let i = 0; i < 4; i++) {
      pts.push(engine.answer(`c${i}`, `upis ${i}`)!.points);
      engine.advance();
    }
    expect(pts).toEqual([150, 150, 150, 160]);
    expect(engine.answers[0]).toEqual({ code: 'c0', pickedCode: 'c0', correct: true, points: 150, typed: 'upis 0' });
  });

  it('neprepoznat upis je netočan s kaznom i pamti upis', () => {
    const engine = typed();
    expect(engine.answer('', 'Atlantida')).toMatchObject({ correct: false, points: 0 });
    expect(engine.timeLeftMs()).toBe(27_000);
    expect(engine.answers[0]).toMatchObject({ pickedCode: '', typed: 'Atlantida', correct: false });
  });

  it('preskakanje = netočno, ista kazna, resetira niz', () => {
    const engine = typed();
    engine.answer('c0', 'x');
    engine.advance();
    expect(engine.skip()).toMatchObject({ correct: false, points: 0, answer: 'c1' });
    expect(engine.timeLeftMs()).toBe(27_000);
    expect(engine.score.streak).toBe(0);
    expect(engine.answers[1]).toEqual({ code: 'c1', pickedCode: '', correct: false, points: 0, skipped: true });
    expect(engine.skip()).toBeNull(); // tijekom feedbacka
  });
});
