import { buildShareText, shareText } from '../../share';
import type { DailyResult } from '../../storage/ResultsStore';
import { h } from '../dom';
import { toast } from './chrome';

export function shareButton(result: DailyResult, cls = 'btn btn--primary'): HTMLButtonElement {
  return h(
    'button',
    {
      class: cls,
      type: 'button',
      onclick: async () => {
        const url = `${location.origin}${import.meta.env.BASE_URL}`;
        const outcome = await shareText(buildShareText(result, url));
        if (outcome === 'copied') toast('Rezultat je kopiran');
        else if (outcome === 'failed') toast('Dijeljenje nije uspjelo');
      },
    },
    'Podijeli',
  );
}
