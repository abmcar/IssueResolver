import { t, type Lang } from '../core/i18n';
import { BASE_STYLE, h, icon } from './dom';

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
.btn[aria-pressed="true"] { background: var(--button-default-bgColor-selected, #e6eaef); }
.btn .octicon { color: var(--fgColor-attention, #9a6700); }
`;

/**
 * The "Suggest next steps" button. It sits with the issue header's own buttons;
 * if GitHub's header can't be found it floats at the bottom right instead.
 * GitHub re-renders its header, so the button is re-attached when it's dropped.
 */
export class EntryButton {
  private host: HTMLElement | null = null;
  private button!: HTMLButtonElement;
  private label!: HTMLElement;
  private observer: MutationObserver | null = null;
  private fallbackTimer: number | undefined;
  private wanted = false;

  constructor(
    private onClick: () => void,
    private lang: Lang,
  ) {}

  private build(): HTMLElement {
    if (this.host) return this.host;
    const host = document.createElement('issue-next-steps-button');
    const root = host.attachShadow({ mode: 'open' });
    this.label = h('span', {});
    this.button = h('button', { class: 'btn', type: 'button', 'aria-pressed': 'false' }, icon('lightBulb'), this.label);
    this.button.addEventListener('click', () => this.onClick());
    root.append(h('style', {}, STYLE), this.button);
    this.host = host;
    this.setLang(this.lang);
    return host;
  }

  setLang(lang: Lang): void {
    this.lang = lang;
    if (this.host) this.label.textContent = t(lang, 'entry.button');
  }

  setPressed(pressed: boolean): void {
    if (this.host) this.button.setAttribute('aria-pressed', String(pressed));
  }

  /** Show the button on an issue page, or remove it elsewhere */
  setVisible(visible: boolean): void {
    this.wanted = visible;
    if (!visible) {
      this.observer?.disconnect();
      this.observer = null;
      clearTimeout(this.fallbackTimer);
      this.host?.remove();
      return;
    }
    this.place();
    if (!this.observer) {
      this.observer = new MutationObserver(() => this.place());
      // <html>, not <body>: Turbo swaps <body> on navigation
      this.observer.observe(document.documentElement, { childList: true, subtree: true });
    }
  }

  private place(): void {
    if (!this.wanted) return;
    const host = this.build();
    const container = HEADER_ACTION_SELECTORS.map((s) => document.querySelector(s)).find(Boolean);
    if (container) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = undefined;
      if (host.parentElement !== container) {
        host.removeAttribute('data-floating');
        container.prepend(host);
      }
      return;
    }
    if (host.isConnected && !host.hasAttribute('data-floating')) host.remove();
    // The header may still be rendering; only float if it doesn't show up
    if (!host.isConnected && this.fallbackTimer === undefined) {
      this.fallbackTimer = window.setTimeout(() => {
        this.fallbackTimer = undefined;
        if (!this.wanted || host.isConnected) return;
        host.setAttribute('data-floating', '');
        document.documentElement.append(host);
      }, 1500);
    }
  }
}
