/**
 * Panel tjedne/dnevne karte: prekidač "Danas / Ovaj tjedan", karta, brojač, dijeljenje
 * kao PNG. Ulazna točka lazy chunka karte — ekrani ga učitavaju s import().
 */
import { store } from '../../app';
import { countries, nameOf } from '../../data';
import { formatDateHr, formatRangeHr } from '../../dates';
import { dailyOutcome, weeklyDiscovery, weekRange } from '../../game/weeklyMap';
import { h } from '../dom';
import { toast } from './chrome';
import { createWorldMap, type Fill } from './worldMap';

export type MapMode = 'day' | 'week';

export interface MapPanelOptions {
  today: string;
  initial?: MapMode;
  /** oboji današnje nove države jednu po jednu (rezultati službenog dnevnog izazova) */
  animate?: boolean;
}

const TOTAL = countries.length;
const STEP_MS = 150;
const MAX_REVEAL_MS = 3000;

const flags = (codes: readonly string[]) => new Map<string, Fill>(codes.map((c) => [c, 'flag']));

export async function mountMapPanel(host: HTMLElement, opts: MapPanelOptions): Promise<() => void> {
  const { today } = opts;
  const [from, to] = weekRange(today);
  const [week, todayResult] = await Promise.all([store.listDaily(from, today), store.getDaily(today)]);
  const wk = weeklyDiscovery(week, today);
  const wkBefore = weeklyDiscovery(week, today, { includeToday: false });
  const day = todayResult ? dailyOutcome(todayResult.parts) : null;

  let mode: MapMode = opts.initial === 'day' && day ? 'day' : 'week';
  const timers: number[] = [];
  const stopReveal = () => timers.splice(0).forEach(clearTimeout);

  // --- DOM ---
  const map = createWorldMap();
  const eyebrow = h('p', { class: 'eyebrow' });
  const count = h('p', { class: 'map-count num', 'aria-live': 'polite' });
  const srList = h('p', { class: 'sr-only' });
  const empty = h('p', { class: 'note' });

  const seg = (value: MapMode, label: string) =>
    h(
      'button',
      {
        class: 'seg__btn',
        type: 'button',
        'aria-pressed': 'false',
        disabled: value === 'day' && !day,
        title: value === 'day' && !day ? 'Današnji izazov još nije odigran' : null,
        onclick: () => {
          if (mode === value) return;
          mode = value;
          stopReveal();
          render();
        },
      },
      label,
    );
  const segDay = seg('day', 'Danas');
  const segWeek = seg('week', 'Ovaj tjedan');

  const spoiler = h('input', { type: 'checkbox', class: 'map-spoiler__input' });
  const spoilerRow = h('label', { class: 'map-spoiler' }, spoiler, h('span', null, 'Uključi današnje (spoiler)'));
  const warn = h('p', { class: 'map-warn' }, '⚠️ otkriva današnje države');
  const shareBtn = h('button', { class: 'btn', type: 'button', onclick: () => void share() }, 'Podijeli kartu');

  host.append(
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Prikaz karte' }, segDay, segWeek),
    h('div', { class: 'map-head' }, eyebrow, count),
    map.el,
    srList,
    empty,
    h('div', { class: 'map-share' }, shareBtn, warn, spoilerRow),
  );
  requestAnimationFrame(() => map.center());

  const weekCountText = (n: number) =>
    `${n}/${TOTAL} otkriveno ovaj tjedan${wk.todayNew.length ? ` (+${wk.todayNew.length} danas)` : ''}`;
  const dayCountText = () =>
    day && todayResult
      ? `${day.correct.length} pogođeno · ${day.missed.length} promašeno · ${todayResult.totalScore} bodova`
      : '';

  function render(animate = false) {
    segDay.setAttribute('aria-pressed', String(mode === 'day'));
    segWeek.setAttribute('aria-pressed', String(mode === 'week'));
    warn.hidden = mode !== 'day';
    spoilerRow.hidden = mode !== 'week' || !wk.todayPlayed || !wk.todayNew.length;

    if (mode === 'day' && day) {
      const fills = flags(day.correct);
      for (const c of day.missed) fills.set(c, 'missed');
      map.setAll(fills);
      eyebrow.textContent = `Dnevni izazov · ${formatDateHr(today)}`;
      count.textContent = dayCountText();
      map.setLabel(`Karta današnjeg izazova: ${dayCountText()}.`);
      srList.textContent = day.correct.length ? `Pogođene: ${day.correct.map(nameOf).join(', ')}.` : '';
      empty.hidden = true;
      return;
    }

    eyebrow.textContent = `Ovaj tjedan · ${formatRangeHr(from, to)}`;
    map.setLabel(`Karta tjedna: ${wk.codes.length} od ${TOTAL} država otkriveno.`);
    srList.textContent = wk.codes.length ? `Otkrivene: ${wk.codes.map(nameOf).join(', ')}.` : '';
    empty.hidden = wk.codes.length > 0;
    empty.textContent = 'Odigraj dnevni izazov i pogođene države pojavit će se na karti.';

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate || reduced || !wk.todayNew.length) {
      map.setAll(flags(wk.codes));
      count.textContent = weekCountText(wk.codes.length);
      return;
    }
    // današnje nove države jedna po jedna: ~150 ms po državi, ukupno najviše 3 s
    map.setAll(flags(wkBefore.codes));
    let shown = wkBefore.codes.length;
    count.textContent = weekCountText(shown);
    const step = Math.min(STEP_MS, MAX_REVEAL_MS / wk.todayNew.length);
    wk.todayNew.forEach((code, i) => {
      timers.push(
        window.setTimeout(() => {
          map.set(code, 'flag');
          count.textContent = weekCountText(++shown);
        }, 400 + i * step),
      );
    });
  }

  async function share() {
    shareBtn.disabled = true;
    const label = shareBtn.textContent;
    shareBtn.textContent = 'Pripremam sliku…';
    try {
      const { shareMapImage } = await import('../mapImage');
      const spec =
        mode === 'day' && day
          ? {
              eyebrow: formatDateHr(today),
              title: 'Dnevni izazov',
              subtitle: dayCountText(),
              fills: new Map<string, Fill>([...flags(day.correct), ...day.missed.map((c) => [c, 'missed'] as [string, Fill])]),
              fileName: `flagg-dan-${today}.png`,
            }
          : (() => {
              const data = spoiler.checked ? wk : wkBefore;
              return {
                eyebrow: formatRangeHr(from, to),
                title: 'Ovaj tjedan',
                subtitle: `${data.codes.length}/${TOTAL} otkriveno`,
                fills: flags(data.codes),
                fileName: `flagg-tjedan-${from}.png`,
              };
            })();
      const outcome = await shareMapImage(spec);
      if (outcome === 'downloaded') toast('Slika karte je preuzeta');
      else if (outcome === 'failed') toast('Izrada slike nije uspjela');
    } catch {
      toast('Izrada slike nije uspjela');
    } finally {
      shareBtn.disabled = false;
      shareBtn.textContent = label;
    }
  }

  render(opts.animate && mode === 'week');
  return stopReveal;
}
