import { ATTRIBUTION } from '../../strings';
import { currentTheme, toggleTheme } from '../../theme';
import { h, icon, ICONS } from '../dom';

export function wordmark(asLink = true): HTMLElement {
  const inner = ['f', h('span', { class: 'wordmark__l' }, 'L'), 'agg'];
  return asLink
    ? h('a', { class: 'wordmark', href: '#/', 'aria-label': 'fLagg — početna' }, ...inner)
    : h('span', { class: 'wordmark' }, ...inner);
}

export function themeToggle(): HTMLButtonElement {
  const label = () => (currentTheme() === 'dark' ? 'Uključi svijetlu temu' : 'Uključi tamnu temu');
  const btn = h(
    'button',
    {
      class: 'icon-btn',
      type: 'button',
      'aria-label': label(),
      title: label(),
      onclick: () => {
        toggleTheme();
        btn.setAttribute('aria-label', label());
        btn.title = label();
      },
    },
    icon(ICONS.theme),
  );
  return btn;
}

/** Gornja traka: povratak ili wordmark lijevo, prekidač teme desno. */
export function topBar(opts: { back?: string } = {}): HTMLElement {
  const left = opts.back
    ? h(
        'a',
        { class: 'icon-btn', href: `#${opts.back}`, 'aria-label': 'Natrag' },
        icon(ICONS.back),
      )
    : wordmark();
  return h(
    'header',
    { class: 'topbar' },
    left,
    opts.back ? wordmark() : null,
    themeToggle(),
  );
}

export function footer(): HTMLElement {
  return h(
    'footer',
    { class: 'footer' },
    h(
      'a',
      { href: 'https://flagpedia.net', target: '_blank', rel: 'noopener' },
      ATTRIBUTION,
    ),
  );
}

let toastTimer = 0;
export function toast(message: string): void {
  let el = document.querySelector<HTMLElement>('.toast');
  if (!el) {
    el = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
    document.body.append(el);
  }
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el!.classList.remove('is-visible'), 2200);
}

/** Grupa radio gumba (nativni inputi, stilizirani). */
export function choiceGroup<T extends string | number>(opts: {
  legend: string;
  name: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
  variant?: 'stack' | 'row';
}): HTMLFieldSetElement {
  return h(
    'fieldset',
    { class: `choice choice--${opts.variant ?? 'row'}` },
    h('legend', { class: 'eyebrow' }, opts.legend),
    h(
      'div',
      { class: 'choice__items' },
      opts.options.map((o) =>
        h(
          'label',
          { class: 'choice__item' },
          h('input', {
            type: 'radio',
            name: opts.name,
            value: String(o.value),
            checked: o.value === opts.value,
            onchange: () => opts.onChange(o.value),
          }),
          h(
            'span',
            { class: 'choice__body' },
            h('span', { class: 'choice__label' }, o.label),
            o.hint ? h('span', { class: 'choice__hint' }, o.hint) : null,
          ),
        ),
      ),
    ),
  );
}
