import { store } from '../../app';
import { nameOf } from '../../data';
import { addDays, formatDateHr } from '../../dates';
import { zagrebDate } from '../../game/daily';
import { accuracy, DEFAULT_PENALTY_SEC, PENALTIES, type PenaltySec } from '../../game/scoring';
import { DURATIONS, MODES } from '../../game/types';
import type { Screen } from '../../router';
import type { DailyResult, Stats } from '../../storage/ResultsStore';
import { MODE_LABEL, penaltyLabel } from '../../strings';
import { h } from '../dom';
import { flagImg } from '../components/flag';
import { footer, topBar } from '../components/chrome';

const DAYS_SHOWN = 14;

function summary(s: Stats): HTMLElement {
  const item = (label: string, value: string) =>
    h('div', { class: 'stat' }, h('dt', { class: 'eyebrow' }, label), h('dd', { class: 'stat__value num' }, value));
  return h(
    'dl',
    { class: 'stats-grid' },
    item('Odigrano', String(s.gamesPlayed)),
    item('Točnost', `${accuracy(s.totalCorrect, s.totalWrong)} %`),
    item('Dnevni niz', String(s.dailyStreak)),
    item('Najbolji dnevni', s.bestDaily == null ? '—' : String(s.bestDaily)),
  );
}

/** Jedna tablica (mod × vrijeme) po kazni; kazne bez rekorda se ne prikazuju (osim zadane). */
function recordsTable(s: Stats): HTMLElement {
  const best = (mode: string, d: number, p: number) =>
    s.records.find((r) => r.mode === mode && r.durationSec === d && r.penaltySec === p)?.score;
  const shown = PENALTIES.filter(
    (p) => s.records.some((r) => r.penaltySec === p) || (p === DEFAULT_PENALTY_SEC && !s.records.length),
  );
  const table = (p: PenaltySec) =>
    h(
      'div',
      { class: 'table-wrap' },
      h(
        'table',
        { class: 'table' },
        h('caption', { class: 'table__caption' }, `Kazna za netočan odgovor: ${penaltyLabel(p)}`),
        h(
          'thead',
          null,
          h('tr', null, h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Mod')), DURATIONS.map((d) => h('th', { scope: 'col', class: 'num' }, `${d} s`))),
        ),
        h(
          'tbody',
          null,
          MODES.map((m) =>
            h(
              'tr',
              null,
              h('th', { scope: 'row' }, MODE_LABEL[m]),
              DURATIONS.map((d) => h('td', { class: 'num' }, String(best(m, d, p) ?? '—'))),
            ),
          ),
        ),
      ),
    );
  return h(
    'section',
    { class: 'block', 'aria-labelledby': 'rec-title' },
    h('h2', { class: 'eyebrow', id: 'rec-title' }, 'Rekordi — slobodna igra'),
    shown.map(table),
  );
}

function recentDays(today: string, daily: DailyResult[]): HTMLElement {
  const byDate = new Map(daily.map((d) => [d.date, d]));
  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(today, i - DAYS_SHOWN + 1));
  return h(
    'section',
    { class: 'block', 'aria-labelledby': 'days-title' },
    h('h2', { class: 'eyebrow', id: 'days-title' }, `Dnevni izazov — zadnjih ${DAYS_SHOWN} dana`),
    h(
      'ol',
      { class: 'days' },
      days.map((d) => {
        const r = byDate.get(d);
        const label = `${formatDateHr(d)}: ${r ? `${r.totalScore} bodova` : 'nije odigrano'}`;
        return h(
          'li',
          { class: `days__cell${r ? ' is-played' : ''}${d === today ? ' is-today' : ''}`, title: label, 'aria-label': label },
          h('span', { class: 'days__day', 'aria-hidden': 'true' }, String(Number(d.slice(8)))),
        );
      }),
    ),
  );
}

function mostMissed(s: Stats): HTMLElement | null {
  if (!s.mostMissed.length) return null;
  return h(
    'section',
    { class: 'block', 'aria-labelledby': 'mm-title' },
    h('h2', { class: 'eyebrow', id: 'mm-title' }, 'Najčešće promašene'),
    h(
      'ol',
      { class: 'missed missed--ranked' },
      s.mostMissed.map((m) =>
        h(
          'li',
          { class: 'missed__item' },
          flagImg(m.code, ''),
          h('div', { class: 'missed__text' }, h('span', { class: 'missed__name' }, nameOf(m.code))),
          h('span', { class: 'missed__count num' }, `${m.count}×`),
        ),
      ),
    ),
  );
}

export const statsScreen: Screen = (root) => {
  const today = zagrebDate();
  const main = h(
    'main',
    { class: 'page', id: 'main' },
    h(
      'section',
      { class: 'block' },
      h('p', { class: 'eyebrow' }, 'Na ovom uređaju'),
      h('h1', { class: 'title', tabindex: '-1', 'data-autofocus': '' }, 'Statistika'),
    ),
  );
  root.append(topBar({ back: '/' }), main, footer());

  void Promise.all([store.getStats(today), store.listDaily(addDays(today, -DAYS_SHOWN), today)]).then(
    ([s, daily]) => {
      main.firstElementChild!.append(summary(s));
      main.append(recordsTable(s), recentDays(today, daily));
      const mm = mostMissed(s);
      if (mm) main.append(mm);
    },
  );
};
