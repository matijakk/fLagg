import { session, type LastResult } from '../../app';
import { nameOf } from '../../data';
import { formatDateHr } from '../../dates';
import { accuracy } from '../../game/scoring';
import type { AnswerRecord } from '../../game/types';
import { navigate, type Screen } from '../../router';
import { MODE_LABEL, penaltyLabel } from '../../strings';
import { h } from '../dom';
import { flagImg } from '../components/flag';
import { footer, topBar } from '../components/chrome';
import { lazyMapPanel } from '../components/lazyMap';
import { shareButton } from '../components/shareButton';

function statRow(correct: number, wrong: number): HTMLElement {
  const item = (label: string, value: string) =>
    h('div', { class: 'stat' }, h('dt', { class: 'eyebrow' }, label), h('dd', { class: 'stat__value num' }, value));
  return h(
    'dl',
    { class: 'stats-row' },
    item('Točno', String(correct)),
    item('Netočno', String(wrong)),
    item('Točnost', `${accuracy(correct, wrong)} %`),
  );
}

/** "odabrano: X" (ponuđeni odgovori), "upisano: „…"" ili "preskočeno" (upisivanje). */
function pickedLabel(a: AnswerRecord): string {
  if (a.skipped) return 'preskočeno';
  if (a.typed !== undefined) return `upisano: „${a.typed.trim()}“`;
  return `odabrano: ${nameOf(a.pickedCode)}`;
}

function missedList(answers: AnswerRecord[]): HTMLElement | null {
  const missed = answers.filter((a) => !a.correct);
  if (!missed.length) return null;
  return h(
    'section',
    { class: 'block', 'aria-labelledby': 'missed-title' },
    h('h2', { class: 'eyebrow', id: 'missed-title' }, `Promašene zastave (${missed.length})`),
    h(
      'ul',
      { class: 'missed' },
      missed.map((a) =>
        h(
          'li',
          { class: 'missed__item' },
          flagImg(a.code, ''),
          h(
            'div',
            { class: 'missed__text' },
            h('span', { class: 'missed__name' }, nameOf(a.code)),
            h('span', { class: 'missed__picked' }, pickedLabel(a)),
          ),
        ),
      ),
    ),
  );
}

function scoreHead(eyebrow: string, score: number, badge: HTMLElement | null): HTMLElement {
  return h(
    'header',
    { class: 'result-head' },
    h('p', { class: 'eyebrow' }, eyebrow),
    h(
      'h1',
      { class: 'display', tabindex: '-1', 'data-autofocus': '' },
      h('span', { class: 'num' }, String(score)),
      h('span', { class: 'display__unit' }, ' bodova'),
    ),
    badge,
  );
}

function renderFree(last: Extract<LastResult, { kind: 'free' }>): HTMLElement[] {
  const r = last.result;
  const again = () => {
    session.config = { kind: 'free', mode: r.mode, durationSec: r.durationSec, penaltySec: r.penaltySec };
    navigate('/play');
  };
  return [
    h(
      'section',
      { class: 'block' },
      scoreHead(
        `Slobodna igra · ${MODE_LABEL[r.mode]} · ${r.durationSec} s · kazna ${penaltyLabel(r.penaltySec)}`,
        r.score,
        last.isRecord
          ? h('p', { class: 'badge badge--accent' }, 'Novi rekord')
          : h('p', { class: 'badge' }, `Rekord: ${last.best}`),
      ),
      statRow(r.correct, r.wrong),
      h(
        'div',
        { class: 'actions' },
        h('button', { class: 'btn btn--primary', type: 'button', onclick: again }, 'Igraj ponovno'),
        h('a', { class: 'btn', href: '#/setup' }, 'Postavke'),
      ),
    ),
    ...[missedList(r.answers)].filter((x): x is HTMLElement => !!x),
  ];
}

function renderDaily(last: Extract<LastResult, { kind: 'daily' }>, mapHost: HTMLElement): HTMLElement[] {
  const r = last.result;
  const correct = r.parts.reduce((s, p) => s + p.correct, 0);
  const wrong = r.parts.reduce((s, p) => s + p.wrong, 0);
  return [
    h(
      'section',
      { class: 'block' },
      scoreHead(
        `Dnevni izazov · ${formatDateHr(r.date)}`,
        r.totalScore,
        last.counted ? null : h('p', { class: 'badge' }, 'Trening — ne boduje se'),
      ),
      h(
        'ol',
        { class: 'parts' },
        r.parts.map((p, i) =>
          h(
            'li',
            { class: 'parts__item' },
            h('span', { class: 'parts__num' }, String(i + 1)),
            h('span', { class: 'parts__label' }, MODE_LABEL[p.mode]),
            h('span', { class: 'parts__meta num' }, `${p.correct}/${p.correct + p.wrong} · ${p.score}`),
          ),
        ),
      ),
      statRow(correct, wrong),
      h(
        'div',
        { class: 'actions' },
        shareButton(r),
        h('a', { class: 'btn', href: '#/' }, 'Početna'),
      ),
    ),
    mapHost,
    ...[missedList(r.parts.flatMap((p) => p.answers))].filter((x): x is HTMLElement => !!x),
  ];
}

export const resultsScreen: Screen = (root) => {
  const last = session.last;
  if (!last) {
    navigate('/');
    return;
  }
  const mapHost = h(
    'section',
    { class: 'block map-block', 'aria-labelledby': 'map-title' },
    h('h2', { class: 'eyebrow', id: 'map-title' }, 'Karta'),
  );
  root.append(
    topBar({ back: '/' }),
    h('main', { class: 'page', id: 'main' }, last.kind === 'free' ? renderFree(last) : renderDaily(last, mapHost)),
    footer(),
  );
  if (last.kind !== 'daily') return;
  // današnje nove države se bojaju samo nakon službenog (prvog) pokušaja
  return lazyMapPanel(mapHost, { today: last.result.date, initial: 'week', animate: last.counted });
};
