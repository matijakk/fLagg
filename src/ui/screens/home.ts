import { session, store } from '../../app';
import { formatDateHr, formatDateLong } from '../../dates';
import { DAILY_PARTS, zagrebDate } from '../../game/daily';
import type { Screen } from '../../router';
import { navigate } from '../../router';
import type { DailyResult } from '../../storage/ResultsStore';
import { MODE_LABEL, penaltyLabel } from '../../strings';
import { h } from '../dom';
import { footer, topBar } from '../components/chrome';
import { shareButton } from '../components/shareButton';

export const homeScreen: Screen = (root) => {
  const today = zagrebDate();
  const daily = h('section', { class: 'block block--daily', 'aria-labelledby': 'daily-title' });

  const playDaily = (practice: boolean) => {
    session.config = { kind: 'daily', date: today, practice };
    navigate('/play');
  };

  const eyebrow = h(
    'p',
    { class: 'eyebrow eyebrow--split' },
    h('span', null, 'Dnevni izazov'),
    h('time', { datetime: today }, formatDateHr(today)),
  );

  const renderUnplayed = () =>
    daily.replaceChildren(
      eyebrow,
      h('h1', { class: 'display', id: 'daily-title', tabindex: '-1', 'data-autofocus': '' }, formatDateLong(today)),
      h('p', { class: 'lede' }, 'Isti izazov za sve igrače. Boduje se samo prvi pokušaj.'),
      h(
        'ol',
        { class: 'parts' },
        DAILY_PARTS.map((p, i) =>
          h(
            'li',
            { class: 'parts__item' },
            h('span', { class: 'parts__num' }, String(i + 1)),
            h('span', { class: 'parts__label' }, MODE_LABEL[p.mode]),
            h('span', { class: 'parts__meta' }, `${p.durationSec} s · netočno ${penaltyLabel(p.penaltySec)}`),
          ),
        ),
      ),
      h('button', { class: 'btn btn--primary btn--block', type: 'button', onclick: () => playDaily(false) }, 'Igraj dnevni izazov'),
    );

  const renderPlayed = (r: DailyResult) =>
    daily.replaceChildren(
      eyebrow,
      h(
        'h1',
        { class: 'display', id: 'daily-title', tabindex: '-1', 'data-autofocus': '' },
        h('span', { class: 'num' }, String(r.totalScore)),
        h('span', { class: 'display__unit' }, ' bodova'),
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
      h(
        'div',
        { class: 'actions' },
        shareButton(r),
        h('button', { class: 'btn', type: 'button', onclick: () => playDaily(true) }, 'Ponovi kao trening'),
      ),
      h('p', { class: 'note' }, 'Novi izazov u ponoć po zagrebačkom vremenu.'),
    );

  renderUnplayed();
  void store.getDaily(today).then((r) => r && renderPlayed(r));

  root.append(
    topBar(),
    h(
      'main',
      { class: 'page', id: 'main' },
      daily,
      h(
        'section',
        { class: 'block', 'aria-labelledby': 'free-title' },
        h('p', { class: 'eyebrow' }, 'Slobodna igra'),
        h('h2', { class: 'title', id: 'free-title' }, 'Vježbaj koliko želiš'),
        h('p', { class: 'lede' }, 'Tri moda, uključujući upisivanje naziva, od 30 do 120 sekundi. Pamte se rekordi za svaku kombinaciju.'),
        h('a', { class: 'btn btn--block', href: '#/setup' }, 'Postavi igru'),
      ),
      h(
        'nav',
        { class: 'block block--links', 'aria-label': 'Ostalo' },
        h('a', { class: 'row-link', href: '#/map' }, h('span', null, 'Karta tjedna'), h('span', { 'aria-hidden': 'true' }, '→')),
        h('a', { class: 'row-link', href: '#/stats' }, h('span', null, 'Statistika'), h('span', { 'aria-hidden': 'true' }, '→')),
      ),
    ),
    footer(),
  );
};
