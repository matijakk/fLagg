import { session, store } from '../../app';
import { nameOf, pool, tierOf } from '../../data';
import { generateDaily } from '../../game/daily';
import { GameEngine, type AnswerOutcome } from '../../game/engine';
import { createArraySource, createEndlessSource } from '../../game/questions';
import { mulberry32, randomSeed } from '../../game/rng';
import type { MatchResult } from '../../game/matching';
import { comboBonus, MODE_MULTIPLIER, type PenaltySec } from '../../game/scoring';
import type { Mode, QuestionSource } from '../../game/types';
import { navigate, type Screen } from '../../router';
import { buildDailyResult, type PartResult } from '../../storage/ResultsStore';
import { MODE_HINT, MODE_LABEL, MODE_PROMPT, penaltyLabel, penaltySpoken } from '../../strings';
import { h, icon, ICONS } from '../dom';
import { toast } from '../components/chrome';
import { flagImg, flagsFor, preloadFlags } from '../components/flag';

const FEEDBACK_OK_MS = 250;
const FEEDBACK_WRONG_MS = 600;
/** typeName: točan naziv treba stići pročitati */
const FEEDBACK_TYPED_WRONG_MS = 900;
const TIME_UP_MS = 700;
const WARN_BELOW_MS = 10_000;
const PRELOAD_AHEAD = 3;

interface PartPlan {
  mode: Mode;
  durationSec: number;
  penaltySec: PenaltySec;
  source: QuestionSource;
}

const emptyPart = (p: PartPlan): PartResult => ({
  mode: p.mode,
  durationSec: p.durationSec,
  penaltySec: p.penaltySec,
  score: 0,
  correct: 0,
  wrong: 0,
  answers: [],
});

export const gameScreen: Screen = (root) => {
  const config = session.config;
  if (!config) {
    navigate('/');
    return;
  }

  const plans: PartPlan[] =
    config.kind === 'free'
      ? [
          {
            mode: config.mode,
            durationSec: config.durationSec,
            penaltySec: config.penaltySec,
            source: createEndlessSource(pool, config.mode, mulberry32(randomSeed())),
          },
        ]
      : generateDaily(config.date, pool).parts.map((p) => ({
          mode: p.mode,
          durationSec: p.durationSec,
          penaltySec: p.penaltySec,
          source: createArraySource(p.questions),
        }));

  const results: PartResult[] = [];
  let idx = 0;
  let engine: GameEngine | null = null;
  let raf = 0;
  let timer = 0;
  let options: HTMLButtonElement[] = [];
  let done = false;

  // --- mod "Upiši državu": usklađivač se učitava lazy, tek kad zatreba ---
  type Matcher = (input: string) => MatchResult;
  let matcher: Matcher | null = null;
  let matcherLoad: Promise<Matcher> | null = null;
  const loadMatcher = (): Promise<Matcher> =>
    (matcherLoad ??= import('../../data/matcher').then(
      (m) => (matcher = m.matchCountry),
      (err: unknown) => {
        matcherLoad = null;
        throw err;
      },
    ));

  // --- HUD ---
  const scoreEl = h('span', { class: 'hud__score num' }, '0');
  const comboEl = h('span', { class: 'hud__combo' });
  const timeEl = h('span', { class: 'hud__time num' });
  const penaltyEl = h('span', { class: 'hud__penalty', 'aria-hidden': 'true' });
  const pointsEl = h('span', { class: 'hud__points num', 'aria-hidden': 'true' });
  const barFill = h('span', { class: 'timebar__fill' });
  const timebar = h('div', { class: 'timebar', 'aria-hidden': 'true' }, barFill);
  const stage = h('main', { class: 'stage', id: 'main' });
  const live = h('p', { class: 'sr-only', 'aria-live': 'polite' });

  // Polje za upis: isti element kroz cijelu igru (nikad se ne skida iz DOM-a između
  // pitanja), pa ostaje fokusirano i tipkovnica na mobitelu ne skače.
  const typePrompt = h('div', { class: 'prompt' });
  const typeInput = h('input', {
    class: 'type-input',
    type: 'text',
    name: 'country',
    'aria-label': 'Naziv države',
    placeholder: 'Naziv države',
    autocomplete: 'off',
    autocorrect: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    enterkeyhint: 'done',
    oninput: () => {
      if (typeMsg.classList.contains('is-hint')) setTypeMsg('');
    },
  });
  const typeMsg = h('p', { class: 'type-msg', 'aria-hidden': 'true' });
  /** tap na gumb ne smije maknuti fokus s polja (inače se tipkovnica zatvori) */
  const keepFocus = (e: Event) => e.preventDefault();
  const typeForm = h(
    'form',
    {
      class: 'type-form',
      autocomplete: 'off',
      novalidate: true,
      onsubmit: (e: Event) => {
        e.preventDefault();
        submitTyped();
      },
    },
    typeInput,
    typeMsg,
    h(
      'div',
      { class: 'type-actions' },
      h('button', { class: 'btn', type: 'button', onpointerdown: keepFocus, onmousedown: keepFocus, onclick: () => skipTyped() }, 'Preskoči'),
      h('button', { class: 'btn btn--primary', type: 'submit', onpointerdown: keepFocus, onmousedown: keepFocus }, 'Potvrdi'),
    ),
  );
  const setTypeMsg = (text: string, tone?: 'is-hint' | 'is-ok' | 'is-bad') => {
    typeMsg.textContent = text;
    typeMsg.className = `type-msg${tone ? ` ${tone}` : ''}`;
  };

  const hud = h(
    'header',
    { class: 'hud' },
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Prekini igru', onclick: () => exit() }, icon(ICONS.close)),
    h(
      'div',
      { class: 'hud__center' },
      h('span', { class: 'sr-only' }, 'Bodovi: '),
      scoreEl,
      pointsEl,
      comboEl,
    ),
    h(
      'div',
      { class: 'hud__right' },
      penaltyEl,
      h('span', { class: 'sr-only' }, 'Preostalo sekundi: '),
      timeEl,
    ),
  );

  root.append(h('div', { class: 'game' }, hud, timebar, stage, live));

  const flashTimers = new Map<HTMLElement, number>();
  const flash = (el: HTMLElement) => {
    el.classList.remove('is-shown');
    void el.offsetWidth; // restart animacije
    el.classList.add('is-shown');
    clearTimeout(flashTimers.get(el));
    flashTimers.set(el, window.setTimeout(() => el.classList.remove('is-shown'), 600));
  };

  const renderTime = () => {
    if (!engine) return;
    const total = plans[idx].durationSec * 1000;
    const left = engine.timeLeftMs();
    timeEl.textContent = String(Math.ceil(left / 1000));
    barFill.style.transform = `scaleX(${left / total})`;
    timebar.classList.toggle('is-warn', left < WARN_BELOW_MS);
    timeEl.classList.toggle('is-warn', left < WARN_BELOW_MS);
  };

  const renderScore = (out?: AnswerOutcome) => {
    if (!engine) return;
    scoreEl.textContent = String(engine.score.score);
    const streak = engine.score.streak;
    const bonus = comboBonus(streak);
    comboEl.textContent = streak >= 2 ? `niz ${streak}${bonus ? ` · +${bonus}` : ''}` : '';
    comboEl.classList.toggle('is-hot', bonus > 0);
    if (out?.correct) {
      pointsEl.textContent = `+${out.points}`;
      flash(pointsEl);
    }
  };

  const preloadUpcoming = () => {
    if (!engine) return;
    preloadFlags(engine.upcoming(PRELOAD_AHEAD).flatMap(flagsFor));
  };

  // --- tijek ---
  const showIntro = () => {
    const plan = plans[idx];
    engine = new GameEngine({
      source: plan.source,
      durationMs: plan.durationSec * 1000,
      penaltyMs: plan.penaltySec * 1000,
      tierOf,
    });
    penaltyEl.textContent = penaltyLabel(plan.penaltySec);
    renderTime();
    renderScore();
    preloadUpcoming();

    const typing = plan.mode === 'typeName';
    if (typing) loadMatcher().catch(() => toast('Učitavanje nije uspjelo — provjeri vezu.'));
    const startBtn = h('button', { class: 'btn btn--primary btn--block', type: 'button', onclick: startPart }, 'Kreni');
    const prev = results[idx - 1];
    const rule = (label: string, value: string) =>
      h('li', null, h('span', null, label), h('span', { class: 'num' }, value));
    stage.replaceChildren(
      h(
        'section',
        { class: 'intro' },
        h(
          'p',
          { class: 'eyebrow' },
          config.kind === 'daily'
            ? `Dnevni izazov${config.practice ? ' · trening' : ''} · dio ${idx + 1} od ${plans.length}`
            : 'Slobodna igra',
        ),
        h('h1', { class: 'display' }, MODE_LABEL[plan.mode]),
        h('p', { class: 'lede' }, MODE_HINT[plan.mode]),
        h(
          'ul',
          { class: 'rules' },
          rule('Vrijeme', `${plan.durationSec} s`),
          rule(typing ? 'Netočno ili preskočeno' : 'Netočan odgovor', penaltyLabel(plan.penaltySec)),
          typing ? rule('Bodovi za točan odgovor', `×${MODE_MULTIPLIER[plan.mode]}`) : null,
          typing ? rule('Dvosmislen upis', 'preciziraj, bez kazne') : null,
          rule('Niz od 4+ točnih', 'do +50'),
        ),
        prev ? h('p', { class: 'note' }, `Dio ${idx}: ${prev.score} bodova, ${prev.correct} točnih.`) : null,
        startBtn,
        h(
          'p',
          { class: 'hint-keys' },
          typing ? 'Enter potvrđuje · Esc preskače' : 'Enter za početak · tipke 1–4 za odgovore',
        ),
      ),
    );
    startBtn.focus();
  };

  function startPart() {
    if (!engine || engine.phase !== 'ready') return;
    if (plans[idx].mode === 'typeName' && !matcher) {
      // obično je već učitan tijekom intra; inače pričekaj pa kreni
      loadMatcher().then(startPart, () => toast('Učitavanje nije uspjelo — provjeri vezu.'));
      return;
    }
    engine.start();
    renderQuestion();
    const loop = () => {
      if (!engine) return;
      renderTime();
      if (engine.tick()) {
        timeUp();
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  const renderQuestion = () => {
    const q = engine?.question;
    if (!q) return;
    preloadUpcoming();
    if (q.mode === 'typeName') {
      renderTypedQuestion(q.answer);
      return;
    }
    const choose = (code: string) => () => answer(code);

    let prompt: HTMLElement;
    let grid: HTMLElement;
    if (q.mode === 'nameToFlag') {
      prompt = h(
        'div',
        { class: 'prompt' },
        h('p', { class: 'eyebrow' }, MODE_PROMPT[q.mode]),
        h('h1', { class: 'prompt__name' }, nameOf(q.answer)),
      );
      options = q.options.map((code, i) =>
        h(
          'button',
          { class: 'opt opt--flag', type: 'button', 'data-code': code, 'aria-label': `Zastava ${i + 1}`, onclick: choose(code) },
          h('span', { class: 'key', 'aria-hidden': 'true' }, String(i + 1)),
          flagImg(code, ''),
          h('span', { class: 'mark', 'aria-hidden': 'true' }),
        ),
      );
      grid = h('div', { class: 'options options--flags' }, options);
    } else {
      prompt = h(
        'div',
        { class: 'prompt' },
        h('p', { class: 'eyebrow' }, MODE_PROMPT[q.mode]),
        flagImg(q.answer, 'Zastava koju treba prepoznati', 'flag--lg'),
      );
      options = q.options.map((code, i) =>
        h(
          'button',
          { class: 'opt opt--name', type: 'button', 'data-code': code, onclick: choose(code) },
          h('span', { class: 'key', 'aria-hidden': 'true' }, String(i + 1)),
          h('span', { class: 'opt__label' }, nameOf(code)),
          h('span', { class: 'mark', 'aria-hidden': 'true' }),
        ),
      );
      grid = h('div', { class: 'options options--names' }, options);
    }
    stage.classList.remove('is-locked');
    stage.replaceChildren(prompt, grid);
  };

  const answer = (code: string) => {
    const out = engine?.answer(code);
    if (!out) return;
    stage.classList.add('is-locked');
    for (const b of options) {
      const c = b.dataset.code;
      b.setAttribute('aria-disabled', 'true');
      if (c === out.answer) b.classList.add('is-correct');
      else if (c === code) b.classList.add('is-wrong');
      else b.classList.add('is-dim');
    }
    renderScore(out);
    if (out.correct) {
      live.textContent = `Točno, plus ${out.points}.`;
    } else {
      live.textContent = `Netočno. Točan odgovor: ${nameOf(out.answer)}.${penaltySpoken(plans[idx].penaltySec)}`;
      showPenalty();
    }
    advanceAfter(out.correct ? FEEDBACK_OK_MS : FEEDBACK_WRONG_MS);
  };

  const showPenalty = () => {
    if (plans[idx].penaltySec > 0) {
      flash(penaltyEl);
      renderTime();
    }
  };

  const advanceAfter = (ms: number) => {
    timer = window.setTimeout(() => {
      if (!engine) return;
      engine.advance();
      if (engine.phase === 'over') timeUp();
      else renderQuestion();
    }, ms);
  };

  // --- mod "Upiši državu" ---
  const renderTypedQuestion = (code: string) => {
    typePrompt.replaceChildren(
      h('p', { class: 'eyebrow' }, MODE_PROMPT.typeName),
      flagImg(code, 'Zastava koju treba prepoznati', 'flag--lg'),
    );
    typeInput.value = '';
    typeInput.readOnly = false;
    typeInput.classList.remove('is-correct', 'is-wrong');
    setTypeMsg('');
    options = [];
    stage.classList.remove('is-locked');
    // polje se ne premješta između pitanja — samo zastava se mijenja
    if (typeForm.parentNode !== stage) stage.replaceChildren(typePrompt, typeForm);
    if (document.activeElement !== typeInput) typeInput.focus({ preventScroll: true });
  };

  const submitTyped = () => {
    if (!engine || engine.phase !== 'question' || !matcher) return;
    const text = typeInput.value;
    if (!text.trim()) return;
    const res = matcher(text);
    if (res.kind === 'ambiguous') {
      // ne kažnjava se: igrač dopunjava upis
      setTypeMsg('Preciziraj — upis odgovara više država.', 'is-hint');
      live.textContent = 'Preciziraj, upis odgovara više država.';
      return;
    }
    const out = engine.answer(res.kind === 'match' ? res.code : '', text);
    if (out) typedFeedback(out, false);
  };

  const skipTyped = () => {
    const out = engine?.phase === 'question' ? engine.skip() : null;
    if (out) typedFeedback(out, true);
  };

  const typedFeedback = (out: AnswerOutcome, skipped: boolean) => {
    typeInput.readOnly = true;
    stage.classList.add('is-locked');
    renderScore(out);
    const name = nameOf(out.answer);
    if (out.correct) {
      typeInput.classList.add('is-correct');
      setTypeMsg(`Točno — ${name}`, 'is-ok');
      live.textContent = `Točno, ${name}, plus ${out.points}.`;
    } else {
      const what = skipped ? 'Preskočeno' : 'Netočno';
      typeInput.classList.add('is-wrong');
      setTypeMsg(`${what} — točno je ${name}`, 'is-bad');
      live.textContent = `${what}. Točan odgovor: ${name}.${penaltySpoken(plans[idx].penaltySec)}`;
      showPenalty();
    }
    advanceAfter(out.correct ? FEEDBACK_OK_MS : FEEDBACK_TYPED_WRONG_MS);
  };

  const timeUp = () => {
    if (!engine) return;
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    renderTime();
    stage.classList.add('is-locked');
    typeInput.readOnly = true;
    const outOfQuestions = engine.timeLeftMs() > 0;
    stage.append(
      h('div', { class: 'timeup', role: 'status' }, outOfQuestions ? 'Kraj pitanja' : 'Vrijeme!'),
    );
    timer = window.setTimeout(finishPart, TIME_UP_MS);
  };

  function finishPart() {
    if (!engine) return;
    const plan = plans[idx];
    results.push({
      mode: plan.mode,
      durationSec: plan.durationSec,
      penaltySec: plan.penaltySec,
      score: engine.score.score,
      correct: engine.score.correct,
      wrong: engine.score.wrong,
      answers: engine.answers.slice(),
    });
    engine = null;
    idx++;
    if (idx < plans.length) showIntro();
    else void finishGame();
  }

  const finishGame = async () => {
    if (done) return;
    done = true;
    cleanup();
    const finishedAt = new Date().toISOString();
    if (config.kind === 'free') {
      const result = { ...results[0], finishedAt };
      const { isRecord, best } = await store.saveFreeGame(result);
      session.last = { kind: 'free', result, isRecord, best };
    } else {
      const { counted, saved } = await store.saveDaily(buildDailyResult(config.date, results, finishedAt));
      session.last = { kind: 'daily', result: saved, counted };
    }
    navigate('/results');
  };

  const exit = () => {
    const started = results.length > 0 || (engine && engine.phase !== 'ready');
    if (config.kind === 'daily' && !config.practice && started) {
      const ok = window.confirm(
        'Prekinuti dnevni izazov? Rezultat se sprema ovakav kakav je i neće se moći ponoviti za bodove.',
      );
      if (!ok) return;
      if (engine && engine.phase !== 'ready') {
        const plan = plans[idx];
        results.push({ ...emptyPart(plan), score: engine.score.score, correct: engine.score.correct, wrong: engine.score.wrong, answers: engine.answers.slice() });
        idx++;
      }
      while (results.length < plans.length) results.push(emptyPart(plans[results.length]));
      engine = null;
      void finishGame();
      return;
    }
    navigate('/');
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const typing = plans[idx]?.mode === 'typeName';
    if (e.key === 'Escape') {
      // u modu upisivanja Esc preskače pitanje; igra se prekida gumbom ✕
      if (typing && engine && engine.phase !== 'ready') {
        e.preventDefault();
        skipTyped();
        return;
      }
      exit();
      return;
    }
    if (!typing && engine?.phase === 'question' && /^[1-4]$/.test(e.key)) {
      e.preventDefault();
      options[Number(e.key) - 1]?.click();
    }
  };
  document.addEventListener('keydown', onKey);

  function cleanup() {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    document.removeEventListener('keydown', onKey);
  }

  showIntro();
  return cleanup;
};
