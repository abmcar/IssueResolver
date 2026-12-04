export interface Spot {
  parent: Node;
  /** Insert before this node; null appends */
  before: Node | null;
}

/**
 * Keeps an element at a spot in GitHub's page. GitHub re-renders with React and
 * swaps <body> on Turbo navigation, so the element is put back whenever it's
 * dropped. If the spot doesn't show up in time, the element floats instead.
 */
export class Placement {
  private observer: MutationObserver | null = null;
  private fallbackTimer: number | undefined;
  private frame = 0;

  constructor(
    private host: HTMLElement,
    private locate: () => Spot | null,
    private floatAfterMs = 1500,
  ) {}

  get active(): boolean {
    return !!this.observer;
  }

  get floating(): boolean {
    return this.host.hasAttribute('data-floating');
  }

  start(): void {
    this.place();
    if (this.observer) return;
    this.observer = new MutationObserver(() => {
      if (this.frame) return;
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.place();
      });
    });
    // <html>, not <body>: Turbo swaps <body> on navigation
    this.observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  stop(): void {
    this.observer?.disconnect();
    this.observer = null;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    clearTimeout(this.fallbackTimer);
    this.fallbackTimer = undefined;
    this.host.remove();
  }

  private place(): void {
    const spot = this.locate();
    if (spot) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = undefined;
      const inPlace = this.host.parentNode === spot.parent && (spot.before === this.host || this.host.nextSibling === spot.before);
      if (!inPlace) {
        this.host.removeAttribute('data-floating');
        spot.parent.insertBefore(this.host, spot.before);
      }
      return;
    }
    if (this.host.isConnected && !this.floating) this.host.remove();
    if (!this.host.isConnected && this.fallbackTimer === undefined) {
      this.fallbackTimer = window.setTimeout(() => {
        this.fallbackTimer = undefined;
        if (!this.active || this.host.isConnected) return;
        this.host.setAttribute('data-floating', '');
        document.documentElement.append(this.host);
      }, this.floatAfterMs);
    }
  }
}
