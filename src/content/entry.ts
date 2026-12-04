import { t, type Lang } from '../core/i18n';
import { BASE_STYLE, h, icon } from './dom';
import { Placement, type Spot } from './placement';

/** Where GitHub's issue header keeps its buttons ("Edit", "New issue"), newest layout first */
const HEADER_ACTION_SELECTORS = [
  '[data-testid="issue-header"] [class*="PageHeader-Actions"] [class*="buttonContainer"]',
  '[data-testid="issue-header"] [class*="PageHeader-Actions"]',
  '.gh-header-show .gh-header-actions',
];

const STYLE = `${BASE_STYLE}
:host { display: inline-flex; }
:host([data-floating]) { position: fixed; right: 24px; bottom: 24px; z-index: 2147482999; }
:host([data-floating]) .btn { box-shadow: var(--shadow-floating-small, 0 0 0 1px #d1d9e080, 0 6px 12px -3px #25292e0a, 0 6px 18px 0 #25292e1f); }
`;

function locateHeaderActions(): Spot | null {
  for (const sel of HEADER_ACTION_SELECTORS) {
    const el = document.querySelector(sel);
    if (el) return { parent: el, before: el.firstChild };
  }
  return null;
}

/**
 * The "Suggest next steps" button, placed with the issue header's own buttons.
 * If GitHub's header can't be found it floats at the bottom right instead.
 */
export class EntryButton {
  private host: HTMLElement;
  private label: HTMLElement;
  private placement: Placement;

  constructor(onClick: () => void, lang: Lang) {
    this.host = document.createElement('issue-next-steps-button');
    const root = this.host.attachShadow({ mode: 'open' });
    this.label = h('span', {});
    const button = h('button', { class: 'btn', type: 'button' }, icon('lightBulb'), this.label);
    button.addEventListener('click', onClick);
    root.append(h('style', {}, STYLE), button);
    this.placement = new Placement(this.host, locateHeaderActions);
    this.setLang(lang);
  }

  setLang(lang: Lang): void {
    this.label.textContent = t(lang, 'entry.button');
  }

  /** Show the button on an issue page, or remove it elsewhere */
  setVisible(visible: boolean): void {
    if (visible) this.placement.start();
    else this.placement.stop();
  }
}
