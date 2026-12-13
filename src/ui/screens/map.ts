import { zagrebDate } from '../../game/daily';
import type { Screen } from '../../router';
import { h } from '../dom';
import { footer, topBar } from '../components/chrome';
import { lazyMapPanel } from '../components/lazyMap';

export const mapScreen: Screen = (root) => {
  const host = h('section', { class: 'block map-block', 'aria-label': 'Karta' });
  root.append(
    topBar({ back: '/' }),
    h(
      'main',
      { class: 'page page--map', id: 'main' },
      h(
        'section',
        { class: 'block' },
        h('p', { class: 'eyebrow' }, 'Tvoja karta'),
        h('h1', { class: 'title', tabindex: '-1', 'data-autofocus': '' }, 'Karta'),
        h('p', { class: 'lede' }, 'Države pogođene u dnevnim izazovima ovog tjedna. Svakog ponedjeljka kreće ispočetka.'),
      ),
      host,
    ),
    footer(),
  );
  return lazyMapPanel(host, { today: zagrebDate(), initial: 'week' });
};
