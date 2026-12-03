import { diffAdvice, type StepChange } from '../core/diff';
import { errorAction, type ErrorPayload } from '../core/errors';
import { LANGS, t, type Lang, type MessageKey } from '../core/i18n';
import { supplements } from '../core/session';
import type { Advice, AnalysisSession, IssueRef } from '../core/types';
import { BASE_STYLE, h, icon, spinner, type Child } from './dom';

export type Status = { kind: 'loading'; message: MessageKey } | { kind: 'error'; error: ErrorPayload } | null;

export interface View {
  /** The session on screen; kept while a newer request runs */
  session: AnalysisSession | null;
  status: Status;
}

export interface PanelHandlers {
  onClose(): void;
  onRefine(text: string): void;
  onStartOver(): void;
  onSwitchToCurrent(): void;
  onRetry(): void;
  onOpenSettings(): void;
  onLangChange(lang: Lang): void;
}

const STYLE = `${BASE_STYLE}
.overlay {
  position: fixed; top: 72px; right: 16px; bottom: 16px; z-index: 2147483000;
  width: 440px; max-width: calc(100vw - 32px);
  display: flex; flex-direction: column; overflow: hidden;
  font: var(--text-body-size-medium, 14px) / 1.5 var(--fontStack-sansSerif, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif);
  color: var(--fgColor-default, #1f2328);
  background: var(--overlay-bgColor, #fff);
  border: var(--borderWidth-thin, 1px) solid var(--overlay-borderColor, #d1d9e080);
  border-radius: var(--borderRadius-large, 12px);
  box-shadow: var(--shadow-floating-large, 0 0 0 1px #d1d9e000, 0 40px 80px 0 #25292e3d);
}
.overlay[hidden] { display: none; }
.header { display: flex; align-items: flex-start; gap: 8px; padding: 8px 8px 8px 16px; border-bottom: var(--borderWidth-thin, 1px) solid var(--borderColor-muted, #d1d9e0b3); }
.titles { flex: 1; min-width: 0; padding: 6px 0; }
.title { margin: 0; font-size: var(--text-body-size-medium, 14px); font-weight: var(--base-text-weight-semibold, 600); line-height: 20px; display: flex; align-items: center; gap: 8px; }
.title .octicon { color: var(--fgColor-attention, #9a6700); }
.subtitle { display: flex; gap: 4px; margin-top: 2px; font-size: var(--text-body-size-small, 12px); color: var(--fgColor-muted, #59636e); text-decoration: none; min-width: 0; }
.subtitle[hidden] { display: none; }
.subtitle:hover .subtitle-text { color: var(--fgColor-accent, #0969da); text-decoration: underline; }
.subtitle .octicon { margin-top: 1px; color: var(--fgColor-muted, #59636e); }
.subtitle-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.subtitle-number { flex: none; }
.actions { display: flex; gap: 4px; position: relative; }
.body { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
.flash { display: flex; gap: 8px; align-items: flex-start; padding: 12px 16px; border: var(--borderWidth-thin, 1px) solid; border-radius: var(--borderRadius-medium, 6px); }
.flash > .octicon { margin-top: 3px; }
.flash-content { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
.flash p { margin: 0; word-break: break-word; }
.flash-info { background: var(--bgColor-accent-muted, #ddf4ff); border-color: var(--borderColor-accent-muted, #54aeff66); }
.flash-info > .octicon { color: var(--fgColor-accent, #0969da); }
.flash-warn { background: var(--bgColor-attention-muted, #fff8c5); border-color: var(--borderColor-attention-muted, #d4a72c66); }
.flash-warn > .octicon { color: var(--fgColor-attention, #9a6700); }
.flash-error { background: var(--bgColor-danger-muted, #ffebe9); border-color: var(--borderColor-danger-muted, #ff818266); }
.flash-error > .octicon { color: var(--fgColor-danger, #d1242f); }
.flash-heading { font-weight: var(--base-text-weight-semibold, 600); }
.quote { color: var(--fgColor-muted, #59636e); font-size: var(--text-body-size-small, 12px); }
.progress { display: flex; align-items: center; gap: 8px; color: var(--fgColor-muted, #59636e); }
.blankslate { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 48px 16px; color: var(--fgColor-muted, #59636e); text-align: center; }
section h3 { margin: 0 0 8px; font-size: var(--text-body-size-small, 12px); font-weight: var(--base-text-weight-semibold, 600); line-height: 18px; color: var(--fgColor-muted, #59636e); }
section p { margin: 0; white-space: pre-wrap; word-break: break-word; }
.muted { color: var(--fgColor-muted, #59636e); }
ol, ul { margin: 0; padding-left: 20px; }
li { word-break: break-word; }
li + li { margin-top: 12px; }
.steps > li::marker { color: var(--fgColor-muted, #59636e); }
.step-title { font-weight: var(--base-text-weight-semibold, 600); }
.step-detail { margin-top: 2px; color: var(--fgColor-muted, #59636e); white-space: pre-wrap; }
.questions li + li, .context li + li { margin-top: 4px; }
.Label { display: inline-flex; align-items: center; height: 20px; padding: 0 7px; margin-left: 6px; vertical-align: 1px;
  font-size: var(--text-body-size-small, 12px); font-weight: var(--base-text-weight-medium, 500); line-height: 1;
  border: var(--borderWidth-thin, 1px) solid; border-radius: var(--borderRadius-full, 999px); white-space: nowrap; }
.Label-success { color: var(--fgColor-success, #1a7f37); border-color: var(--borderColor-success-emphasis, #1a7f37); }
.Label-accent { color: var(--fgColor-accent, #0969da); border-color: var(--borderColor-accent-emphasis, #0969da); }
.removed { margin-top: 12px; font-size: var(--text-body-size-small, 12px); color: var(--fgColor-muted, #59636e); }
.removed ul { padding-left: 16px; margin-top: 4px; }
.removed li + li { margin-top: 2px; }
details.previous { border-top: var(--borderWidth-thin, 1px) solid var(--borderColor-muted, #d1d9e0b3); padding-top: 12px; }
details.previous > summary { cursor: pointer; color: var(--fgColor-muted, #59636e); font-size: var(--text-body-size-small, 12px); font-weight: var(--base-text-weight-semibold, 600); }
details.previous > summary:hover { color: var(--fgColor-accent, #0969da); }
details.previous .previous-body { margin-top: 12px; display: flex; flex-direction: column; gap: 16px; }
.meta { margin: 0; font-size: var(--text-body-size-small, 12px); color: var(--fgColor-muted, #59636e); }
.footer { padding: 12px 16px; border-top: var(--borderWidth-thin, 1px) solid var(--borderColor-muted, #d1d9e0b3); display: flex; flex-direction: column; gap: 8px; }
textarea {
  width: 100%; min-height: 56px; max-height: 160px; resize: vertical; padding: 6px 12px; margin: 0;
  font: inherit; line-height: 20px; color: var(--fgColor-default, #1f2328);
  background: var(--control-bgColor-rest, #f6f8fa);
  border: var(--borderWidth-thin, 1px) solid var(--control-borderColor-rest, #d1d9e0);
  border-radius: var(--borderRadius-medium, 6px);
  box-shadow: var(--shadow-inset, inset 0 1px 0 0 #1f23280a);
}
textarea::placeholder { color: var(--fgColor-muted, #59636e); }
textarea:focus { background: var(--bgColor-default, #fff); border-color: var(--focus-outlineColor, #0969da); outline: none; box-shadow: inset 0 0 0 1px var(--focus-outlineColor, #0969da); }
textarea:disabled { color: var(--fgColor-disabled, #818b98); background: var(--control-bgColor-disabled, #eff2f5); cursor: not-allowed; }
.footer-row { display: flex; align-items: center; gap: 8px; }
.hint { flex: 1; font-size: var(--text-body-size-small, 12px); color: var(--fgColor-muted, #59636e); }
.disclaimer { margin: 0; font-size: var(--text-body-size-small, 12px); color: var(--fgColor-muted, #59636e); display: flex; gap: 4px; align-items: center; }
.menu {
  position: absolute; top: calc(100% + 4px); right: 0; z-index: 1; min-width: 192px; padding: 8px 0;
  background: var(--overlay-bgColor, #fff); border-radius: var(--borderRadius-large, 12px);
  box-shadow: var(--shadow-floating-small, 0 0 0 1px #d1d9e080, 0 6px 12px -3px #25292e0a, 0 6px 18px 0 #25292e1f);
}
.menu[hidden] { display: none; }
.menu-group { padding: 6px 16px; font-size: var(--text-body-size-small, 12px); font-weight: var(--base-text-weight-semibold, 600); color: var(--fgColor-muted, #59636e); }
.menu-item { display: flex; align-items: center; gap: 8px; width: calc(100% - 16px); margin: 0 8px; padding: 6px 8px; border: 0; border-radius: var(--borderRadius-medium, 6px);
  background: transparent; color: var(--fgColor-default, #1f2328); font: inherit; text-align: left; cursor: pointer; }
.menu-item:hover { background: var(--control-transparent-bgColor-hover, #818b981a); }
.menu-item .check { visibility: hidden; }
.menu-item[aria-checked="true"] .check { visibility: visible; }
.menu-item .octicon:not(.check) { color: var(--fgColor-muted, #59636e); }
.menu-divider { height: 1px; margin: 8px 0; background: var(--borderColor-muted, #d1d9e0b3); }
`;

const CHANGE_LABEL: Record<Exclude<StepChange, 'kept'>, { key: MessageKey; cls: string }> = {
  new: { key: 'label.new', cls: 'Label-success' },
  modified: { key: 'label.updated', cls: 'Label-accent' },
};

interface Elements {
  overlay: HTMLElement;
  title: HTMLElement;
  subtitle: HTMLAnchorElement;
  subtitleText: HTMLElement;
  subtitleNumber: HTMLElement;
  menuButton: HTMLButtonElement;
  menu: HTMLElement;
  close: HTMLButtonElement;
  body: HTMLElement;
  label: HTMLElement;
  textarea: HTMLTextAreaElement;
  hint: HTMLElement;
  startOver: HTMLButtonElement;
  update: HTMLButtonElement;
  disclaimer: HTMLElement;
}

export class Panel {
  private host: HTMLElement | null = null;
  private els!: Elements;
  private lang: Lang = 'en';
  private view: View = { session: null, status: null };
  private currentRef: IssueRef | null = null;
  /** Unsent context per issue, so text typed for one issue never lands on another */
  private drafts = new Map<string, string>();
  private draftKey: string | null = null;
  private previousOpen = false;

  constructor(private handlers: PanelHandlers) {}

  get isOpen(): boolean {
    return !!this.host && !this.els.overlay.hidden;
  }

  /** Built on first use, so pages where the panel never opens pay nothing */
  private mount(): void {
    if (this.host) return;
    this.host = document.createElement('issue-next-steps-panel');
    // Keep typing in the panel from reaching GitHub's page-wide keyboard shortcuts
    for (const type of ['keydown', 'keyup', 'keypress']) this.host.addEventListener(type, (e) => e.stopPropagation());
    const root = this.host.attachShadow({ mode: 'open' });
    root.append(h('style', {}, STYLE));

    const close = h('button', { class: 'btn btn-invisible btn-icon', type: 'button' }, icon('x'));
    close.addEventListener('click', () => this.handlers.onClose());
    const menuButton = h('button', { class: 'btn btn-invisible btn-icon', type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false' }, icon('kebab'));
    menuButton.addEventListener('click', () => this.toggleMenu());
    const menu = h('div', { class: 'menu', role: 'menu', hidden: true });

    const title = h('h2', { class: 'title', id: 'panel-title' });
    const subtitleText = h('span', { class: 'subtitle-text' });
    const subtitleNumber = h('span', { class: 'subtitle-number' });
    const subtitle = h('a', { class: 'subtitle', href: '#' }, icon('issueOpened'), subtitleText, subtitleNumber);

    const body = h('div', { class: 'body' });
    const label = h('label', { class: 'sr-only', for: 'context' });
    const textarea = h('textarea', { id: 'context', rows: '2', maxlength: '1000' });
    textarea.addEventListener('input', () => this.syncControls());
    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        this.submit();
      }
    });
    const update = h('button', { class: 'btn btn-sm btn-primary', type: 'button' });
    update.addEventListener('click', () => this.submit());
    const startOver = h('button', { class: 'btn btn-sm', type: 'button' });
    startOver.addEventListener('click', () => this.handlers.onStartOver());
    const hint = h('span', { class: 'hint' });
    const disclaimer = h('p', { class: 'disclaimer' });

    const overlay = h(
      'div',
      { class: 'overlay', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'panel-title', hidden: true },
      h('div', { class: 'header' }, h('div', { class: 'titles' }, title, subtitle), h('div', { class: 'actions' }, menuButton, close, menu)),
      body,
      h('div', { class: 'footer' }, label, textarea, h('div', { class: 'footer-row' }, hint, startOver, update), disclaimer),
    );
    overlay.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!this.els.menu.hidden) this.closeMenu(true);
      else this.handlers.onClose();
    });
    root.addEventListener('click', (e) => {
      if (!this.els.menu.hidden && !e.composedPath().some((n) => n === menu || n === menuButton)) this.closeMenu(false);
    });
    root.append(overlay);
    // Attached to <html>: Turbo replaces <body> on navigation
    document.documentElement.append(this.host);
    this.els = { overlay, title, subtitle, subtitleText, subtitleNumber, menuButton, menu, close, body, label, textarea, hint, startOver, update, disclaimer };
  }

  open(): void {
    this.mount();
    this.els.overlay.hidden = false;
  }

  close(): void {
    if (this.host) this.els.overlay.hidden = true;
  }

  setLang(lang: Lang): void {
    this.lang = lang;
    if (this.host) this.render(this.view, this.currentRef);
  }

  /** Empty the context box once its text is sent */
  takeDraft(): string {
    const text = this.els.textarea.value;
    this.els.textarea.value = '';
    this.syncControls();
    return text;
  }

  /** Put unsent text back after a failed update, without overwriting newer typing */
  restoreDraft(key: string, text: string): void {
    if (this.draftKey === key) {
      if (!this.els.textarea.value) this.els.textarea.value = text;
    } else if (!this.drafts.get(key)) {
      this.drafts.set(key, text);
    }
    this.syncControls();
  }

  private submit(): void {
    const text = this.els.textarea.value.trim();
    if (text && !this.busy && this.view.session) this.handlers.onRefine(text);
  }

  private get busy(): boolean {
    return this.view.status?.kind === 'loading';
  }

  private syncControls(): void {
    const { textarea, update, startOver } = this.els;
    textarea.disabled = this.busy || !this.view.session;
    update.disabled = textarea.disabled || !textarea.value.trim();
    startOver.disabled = this.busy || !this.view.session;
  }

  private toggleMenu(): void {
    if (this.els.menu.hidden) this.openMenu();
    else this.closeMenu(true);
  }

  private openMenu(): void {
    const { menu, menuButton } = this.els;
    const items: Node[] = [h('div', { class: 'menu-group', role: 'presentation' }, t(this.lang, 'menu.language'))];
    for (const { value, label } of LANGS) {
      const item = h('button', { class: 'menu-item', type: 'button', role: 'menuitemradio', 'aria-checked': String(value === this.lang), lang: value }, icon('check', 'octicon check'), label);
      item.addEventListener('click', () => {
        this.closeMenu(true);
        if (value !== this.lang) this.handlers.onLangChange(value);
      });
      items.push(item);
    }
    const settings = h('button', { class: 'menu-item', type: 'button', role: 'menuitem' }, icon('gear'), t(this.lang, 'menu.settings'));
    settings.addEventListener('click', () => {
      this.closeMenu(false);
      this.handlers.onOpenSettings();
    });
    items.push(h('div', { class: 'menu-divider', role: 'separator' }), settings);
    menu.replaceChildren(...items);
    menu.hidden = false;
    menuButton.setAttribute('aria-expanded', 'true');
    menu.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }

  private closeMenu(returnFocus: boolean): void {
    this.els.menu.hidden = true;
    this.els.menuButton.setAttribute('aria-expanded', 'false');
    if (returnFocus) this.els.menuButton.focus();
  }

  render(view: View, currentRef: IssueRef | null): void {
    this.mount();
    this.view = view;
    this.currentRef = currentRef;
    const T = (k: MessageKey, p?: Record<string, string | number>) => t(this.lang, k, p);
    const els = this.els;
    const session = view.session;

    els.title.replaceChildren(icon('lightBulb'), T('panel.title'));
    els.close.setAttribute('aria-label', T('panel.close'));
    els.menuButton.setAttribute('aria-label', T('panel.moreOptions'));
    els.label.textContent = T('context.label');
    els.textarea.placeholder = T('context.placeholder');
    els.update.textContent = T('action.update');
    els.startOver.replaceChildren(icon('sync'), T('action.startOver'));
    els.startOver.title = T('action.startOverHint');
    els.hint.textContent = T('hint.keys');
    els.disclaimer.replaceChildren(icon('info'), T('panel.disclaimer'));

    // The issue these suggestions are for
    const target = session?.snapshot ?? currentRef;
    els.subtitle.hidden = !target;
    if (target) {
      els.subtitle.href = target.url;
      els.subtitle.title = target.url;
      els.subtitleText.textContent = session ? session.snapshot.title : `${target.owner}/${target.repo}`;
      els.subtitleNumber.textContent = `#${target.number}`;
    }

    // Unsent context follows the issue it was typed for
    const key = target?.key ?? null;
    if (key !== this.draftKey) {
      if (this.draftKey && els.textarea.value.trim()) this.drafts.set(this.draftKey, els.textarea.value);
      els.textarea.value = (key && this.drafts.get(key)) || '';
      if (key) this.drafts.delete(key);
      this.draftKey = key;
    }

    const previous = els.body.querySelector<HTMLDetailsElement>('details.previous');
    if (previous) this.previousOpen = previous.open;

    const nodes: Child[] = [];
    if (session && currentRef && currentRef.key !== session.snapshot.key) {
      const btn = h('button', { class: 'btn btn-sm', type: 'button' }, icon('arrowSwitch'), T('action.switchTo', { number: currentRef.number }));
      btn.disabled = this.busy;
      btn.addEventListener('click', () => this.handlers.onSwitchToCurrent());
      const ref = `${session.snapshot.owner}/${session.snapshot.repo}#${session.snapshot.number}`;
      nodes.push(h('div', { class: 'flash flash-warn' }, icon('alert'), h('div', { class: 'flash-content' }, h('p', {}, T('stale.notice', { ref })), btn)));
    }

    const status = view.status;
    if (status?.kind === 'loading') {
      nodes.push(
        session
          ? h('div', { class: 'progress', role: 'status' }, spinner(), T(status.message))
          : h('div', { class: 'blankslate', role: 'status' }, spinner(32), h('div', {}, T(status.message))),
      );
    } else if (status?.kind === 'error') {
      nodes.push(this.errorFlash(status.error));
    }

    if (session) nodes.push(...this.sessionNodes(session));

    els.body.replaceChildren(...nodes.filter((n): n is Node | string => !!n));
    this.syncControls();
  }

  private errorFlash(error: ErrorPayload): HTMLElement {
    const content = h('div', { class: 'flash-content' }, h('p', {}, t(this.lang, error.code, error.params)));
    const action = errorAction(error.code);
    if (action) {
      const settings = action === 'settings';
      const btn = h('button', { class: 'btn btn-sm', type: 'button' }, icon(settings ? 'gear' : 'sync'), t(this.lang, settings ? 'action.openSettings' : 'action.retry'));
      btn.addEventListener('click', () => (settings ? this.handlers.onOpenSettings() : this.handlers.onRetry()));
      content.append(btn);
    }
    return h('div', { class: 'flash flash-error', role: 'alert' }, icon('stop'), content);
  }

  private adviceNodes(advice: Advice, prev: Advice | null, prevRound: number): Child[] {
    const T = (k: MessageKey) => t(this.lang, k);
    const diff = prev ? diffAdvice(prev, advice, prevRound) : null;

    const steps = advice.steps.length
      ? h('ol', { class: 'steps' }, ...advice.steps.map((s, i) => {
          const change = diff?.changes[i];
          const label = change && change !== 'kept' ? h('span', { class: `Label ${CHANGE_LABEL[change].cls}` }, T(CHANGE_LABEL[change].key)) : null;
          return h('li', {}, h('div', {}, h('span', { class: 'step-title' }, s.title), label), s.detail ? h('div', { class: 'step-detail' }, s.detail) : null);
        }))
      : h('p', { class: 'muted' }, T('empty.steps'));

    const removed = diff?.removed.length
      ? h('div', { class: 'removed' }, T('label.removed'), h('ul', {}, ...diff.removed.map((r) => h('li', {}, h('del', {}, r)))))
      : null;

    const questions = advice.clarifications.length
      ? h('ul', { class: 'questions' }, ...advice.clarifications.map((c) => h('li', {}, c)))
      : h('p', { class: 'muted' }, T('empty.questions'));

    return [
      h('section', {}, h('h3', {}, T('section.summary')), h('p', {}, advice.summary || T('empty.summary'))),
      h('section', {}, h('h3', {}, T('section.steps')), steps, removed),
      h('section', {}, h('h3', {}, T('section.questions')), questions),
    ];
  }

  private sessionNodes(session: AnalysisSession): Child[] {
    const T = (k: MessageKey, p?: Record<string, string | number>) => t(this.lang, k, p);
    const n = session.rounds.length;
    const latest = session.rounds[n - 1];
    const prev = n > 1 ? session.rounds[n - 2] : null;

    const changes = latest.supplement
      ? h('div', { class: 'flash flash-info' }, icon('info'),
          h('div', { class: 'flash-content' },
            h('p', { class: 'flash-heading' }, T('changes.title')),
            h('p', {}, latest.result.changes || T('changes.unexplained')),
            h('p', { class: 'quote' }, T('changes.basedOn', { text: latest.supplement }))))
      : null;

    const added = supplements(session);
    const context = added.length
      ? h('section', {}, h('h3', {}, T('section.context')), h('ol', { class: 'context' }, ...added.map((s) => h('li', {}, s))))
      : null;

    const previous = prev
      ? h('details', { class: 'previous', open: this.previousOpen }, h('summary', {}, T('previous.show')),
          h('div', { class: 'previous-body' }, ...this.adviceNodes(prev.result, n > 2 ? session.rounds[n - 3].result : null, n - 3)))
      : null;

    const meta = h('p', { class: 'meta' }, `${T(session.snapshot.source === 'dom' ? 'issue.sourceDom' : 'issue.sourceApi')} · ${session.model}`);

    return [changes, ...this.adviceNodes(latest.result, prev?.result ?? null, n - 2), context, previous, meta];
  }
}
