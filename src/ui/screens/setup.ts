import { session, store } from '../../app';
import { PENALTIES, type PenaltySec } from '../../game/scoring';
import { DURATIONS, MODES, type DurationSec, type Mode } from '../../game/types';
import { navigate, type Screen } from '../../router';
import { loadPrefs, savePrefs } from '../../storage/prefs';
import { MODE_HINT, MODE_LABEL } from '../../strings';
import { h } from '../dom';
import { choiceGroup, footer, topBar } from '../components/chrome';

export const setupScreen: Screen = (root) => {
  let { mode, durationSec, penaltySec } = loadPrefs();
  const bestEl = h('span', { class: 'num' }, '—');

  const refreshBest = async () => {
    const best = await store.getBest(mode, durationSec, penaltySec);
    bestEl.textContent = best == null ? '—' : String(best);
  };

  const start = () => {
    savePrefs({ mode, durationSec, penaltySec });
    session.config = { kind: 'free', mode, durationSec, penaltySec };
    navigate('/play');
  };

  root.append(
    topBar({ back: '/' }),
    h(
      'main',
      { class: 'page', id: 'main' },
      h(
        'section',
        { class: 'block' },
        h('p', { class: 'eyebrow' }, 'Slobodna igra'),
        h('h1', { class: 'title', tabindex: '-1', 'data-autofocus': '' }, 'Postavke igre'),
        choiceGroup<Mode>({
          legend: 'Mod',
          name: 'mode',
          value: mode,
          variant: 'stack',
          options: MODES.map((m) => ({ value: m, label: MODE_LABEL[m], hint: MODE_HINT[m] })),
          onChange: (v) => {
            mode = v;
            void refreshBest();
          },
        }),
        choiceGroup<DurationSec>({
          legend: 'Vrijeme',
          name: 'duration',
          value: durationSec,
          options: DURATIONS.map((d) => ({ value: d, label: `${d} s` })),
          onChange: (v) => {
            durationSec = v;
            void refreshBest();
          },
        }),
        choiceGroup<PenaltySec>({
          legend: 'Kazna za netočan odgovor',
          name: 'penalty',
          value: penaltySec,
          options: PENALTIES.map((p) => ({ value: p, label: p === 0 ? '0 s' : `−${p} s` })),
          onChange: (v) => {
            penaltySec = v;
            void refreshBest();
          },
        }),
        h('p', { class: 'record-line' }, h('span', { class: 'eyebrow' }, 'Rekord'), bestEl),
        h('button', { class: 'btn btn--primary btn--block', type: 'button', onclick: start }, 'Kreni'),
      ),
    ),
    footer(),
  );
  void refreshBest();
};
