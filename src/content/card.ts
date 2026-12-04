import { diffAdvice, type StepChange } from '../core/diff';
import { errorAction, type ErrorPayload } from '../core/errors';
import { LANGS, t, type Lang, type MessageKey } from '../core/i18n';
import { supplements } from '../core/session';
import type { Advice, AnalysisSession } from '../core/types';
import { BASE_STYLE, h, icon, spinner, type Child } from './dom';
import { Placement, type Spot } from './placement';

export type Status = { kind: 'loading'; message: MessageKey } | { kind: 'error'; error: ErrorPayload } | null;

export interface View {
  /** The session on screen; kept while a newer request runs */
  session: AnalysisSession | null;
  status: Status;
}

export interface CardHandlers {
  onHide(): void;
  onRefine(text: string): void;
  onStartOver(): void;
  onRetry(): void;
  onOpenSettings(): void;
  onLangChange(lang: Lang): void;
}

/** Between the issue's description and its timeline, newest layout first */
function locateTimelineSlot(): Spot | null {
  const issue = document.querySelector('[data-testid="issue-viewer-issue-container"]');
  if (issue?.parentNode) return { parent: issue.parentNode, before: issue.nextSibling };
  const classic = document.querySelector('.js-discussion > .js-comment-container, .js-discussion > .TimelineItem');
  if (classic?.parentNode) return { parent: classic.parentNode, before: classic.nextSibling };
  return null;
}

/**
 * Styled after an issue comment on github.com: a bordered box with a muted header
 * (avatar, name, label, ⋯ menu), joined to the timeline by its vertical line.
 */
const STYLE = `${BASE_STYLE}
:host { display: block; position: relative; padding-top: 16px; color: var(--fgColor-default, #1f2328);
  font: var(--text-body-size-medium, 14px) / 1.5 var(--fontStack-sansSerif, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif); }
:host::before { content: ""; position: absolute; top: 0; left: 20px; width: 2px; height: 16px; background: var(--borderColor-muted, #d1d9e0b3); }
:host([hidden]) { display: none; }
:host([data-floating]) { position: fixed; right: 16px; bottom: 16px; z-index: 2147482999; width: 440px; max-width: calc(100vw - 32px); padding-top: 0; }
:host([data-floating])::before { display: none; }
:host([data-floating]) .card { box-shadow: var(--shadow-floating-large, 0 40px 80px 0 #25292e3d); }
:host([data-floating]) .body { max-height: 55vh; overflow-y: auto; }

.card { background: var(--bgColor-default, #fff); border: var(--borderWidth-thin, 1px) solid var(--borderColor-default, #d1d9e0); border-radius: var(--borderRadius-medium, 6px); }
.header { position: relative; display: flex; align-items: center; gap: 8px; min-height: 37px; padding: 4px 4px 4px 8px;
  background: var(--bgColor-muted, #f6f8fa); border-bottom: var(--borderWidth-thin, 1px) solid var(--borderColor-default, #d1d9e0);
  border-radius: var(--borderRadius-medium, 6px) var(--borderRadius-medium, 6px) 0 0; }
.avatar { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 20px; height: 20px; border-radius: 50%;
  color: var(--fgColor-muted, #59636e); background: var(--bgColor-default, #fff); box-shadow: 0 0 0 1px var(--avatar-borderColor, #1f23281a); }
.avatar .octicon { width: 12px; height: 12px; }
.byline { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fgColor-muted, #59636e); }
.byline strong { color: var(--fgColor-default, #1f2328); font-weight: var(--base-text-weight-semibold, 600); }
.Label { display: inline-flex; align-items: center; height: 20px; padding: 0 7px; flex: none;
  font-size: var(--text-body-size-small, 12px); font-weight: var(--base-text-weight-medium, 500); line-height: 1; white-space: nowrap;
  color: var(--fgColor-muted, #59636e); border: var(--borderWidth-thin, 1px) solid var(--borderColor-default, #d1d9e0); border-radius: var(--borderRadius-full, 999px); }
.Label-success { color: var(--fgColor-success, #1a7f37); border-color: var(--borderColor-success-emphasis, #1a7f37); }
.Label-accent { color: var(--fgColor-accent, #0969da); border-color: var(--borderColor-accent-emphasis, #0969da); }

.body { padding: 16px; display: flex; flex-direction: column; gap: 16px; }
.body:empty { display: none; }
section h3 { margin: 0 0 8px; font-size: var(--text-body-size-medium, 14px); font-weight: var(--base-text-weight-semibold, 600); line-height: 1.5; }
section p { margin: 0; white-space: pre-wrap; word-break: break-word; }
ol, ul { margin: 0; padding-left: 2em; }
li { word-break: break-word; }
li + li { margin-top: 8px; }
.step-title { font-weight: var(--base-text-weight-semibold, 600); }
.step-title + .Label { margin-left: 6px; vertical-align: 1px; }
.step-detail { margin-top: 2px; color: var(--fgColor-muted, #59636e); white-space: pre-wrap; }
.questions li + li, .context li + li { margin-top: 4px; }
.muted { color: var(--fgColor-muted, #59636e); }
.removed { margin-top: 8px; font-size: var(--text-body-size-small, 12px); color: var(--fgColor-muted, #59636e); }
.removed ul { padding-left: 2em; margin-top: 2px; }
.removed li + li { margin-top: 0; }
.changes { padding: 8px 12px; background: var(--bgColor-muted, #f6f8fa); border: var(--borderWidth-thin, 1px) solid var(--borderColor-muted, #d1d9e0b3); border-radius: var(--borderRadius-medium, 6px); }
.changes h3 { display: flex; align-items: center; gap: 6px; margin: 0 0 4px; font-size: var(--text-body-size-medium, 14px); font-weight: var(--base-text-weight-semibold, 600); }
.changes h3 .octicon { color: var(--fgColor-muted, #59636e); }
.changes p { margin: 0; }
.changes .quote { margin-top: 4px; font-size: var(--text-body-size-small, 12px); color: var(--fgColor-muted, #59636e); }
.progress { display: flex; align-items: center; gap: 8px; color: var(--fgColor-muted, #59636e); }
.flash { display: flex; gap: 8px; align-items: flex-start; padding: 12px 16px; border: var(--borderWidth-thin, 1px) solid; border-radius: var(--borderRadius-medium, 6px);
  background: var(--bgColor-danger-muted, #ffebe9); border-color: var(--borderColor-danger-muted, #ff818266); }
.flash > .octicon { margin-top: 3px; color: var(--fgColor-danger, #d1242f); }
.flash-content { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
.flash p { margin: 0; word-break: break-word; }
details.previous > summary { cursor: pointer; width: fit-content; color: var(--fgColor-muted, #59636e); font-size: var(--text-body-size-small, 12px); }
details.previous > summary:hover { color: var(--fgColor-accent, #0969da); }
details.previous .previous-body { margin-top: 12px; padding-left: 12px; border-left: 2px solid var(--borderColor-muted, #d1d9e0b3); display: flex; flex-direction: column; gap: 12px; }
code { padding: 0.2em 0.4em; margin: 0; font-size: 85%; white-space: break-spaces; border-radius: var(--borderRadius-medium, 6px);
  background: var(--bgColor-neutral-muted, #818b981f); font-family: var(--fontStack-monospace, ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace); }
.meta { margin: 0; font-size: var(--text-body-size-small, 12px); color: var(--fgColor-muted, #59636e); }

.composer { padding: 16px; border-top: var(--borderWidth-thin, 1px) solid var(--borderColor-default, #d1d9e0); display: flex; flex-direction: column; gap: 8px; }
textarea {
  display: block; width: 100%; min-height: 64px; max-height: 200px; resize: vertical; padding: 8px; margin: 0;
  font: inherit; line-height: 1.5; color: var(--fgColor-default, #1f2328);
  background: var(--bgColor-default, #fff);
  border: var(--borderWidth-thin, 1px) solid var(--control-borderColor-rest, #d1d9e0);
  border-radius: var(--borderRadius-medium, 6px);
}
textarea::placeholder { color: var(--fgColor-muted, #59636e); }
textarea:focus { border-color: var(--focus-outlineColor, #0969da); outline: none; box-shadow: inset 0 0 0 1px var(--focus-outlineColor, #0969da); }
textarea:disabled { color: var(--fgColor-disabled, #818b98); background: var(--control-bgColor-disabled, #eff2f5); cursor: not-allowed; }
.composer-row { display: flex; align-items: center; gap: 8px; }
.disclaimer { flex: 1; display: flex; align-items: center; gap: 4px; margin: 0; font-size: var(--text-body-size-small, 12px); color: var(--fgColor-muted, #59636e); }

.menu { position: absolute; top: calc(100% + 4px); right: 4px; z-index: 1; min-width: 192px; padding: 8px 0;
  background: var(--overlay-bgColor, #fff); border-radius: var(--borderRadius-large, 12px);
  box-shadow: var(--shadow-floating-small, 0 0 0 1px #d1d9e080, 0 6px 12px -3px #25292e0a, 0 6px 18px 0 #25292e1f); }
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

/** Text with `inline code` spans, like GitHub renders it; still text nodes only */
function rich(text: string): Node[] {
  return text.split(/`([^`\n]+)`/).map((part, i) => (i % 2 ? h('code', {}, part) : document.createTextNode(part)));
}

const CHANGE_LABEL: Record<Exclude<StepChange, 'kept'>, { key: MessageKey; cls: string }> = {
  new: { key: 'label.new', cls: 'Label-success' },
  modified: { key: 'label.updated', cls: 'Label-accent' },
};

/** The suggestions card in the issue's timeline */
export class SuggestionCard {
  private host: HTMLElement;
  private placement: Placement;
  private byline: HTMLElement;
  private aiLabel: HTMLElement;
  private menuButton: HTMLButtonElement;
  private menu: HTMLElement;
  private body: HTMLElement;
  private composer: HTMLElement;
  private label: HTMLElement;
  private textarea: HTMLTextAreaElement;
  private disclaimer: HTMLElement;
  private startOver: HTMLButtonElement;
  private update: HTMLButtonElement;
  private lang: Lang = 'en';
  private view: View = { session: null, status: null };
  private previousOpen = false;

  constructor(private handlers: CardHandlers) {
    this.host = document.createElement('issue-next-steps-card');
    // Keep typing in the card from reaching GitHub's page-wide keyboard shortcuts
    for (const type of ['keydown', 'keyup', 'keypress']) this.host.addEventListener(type, (e) => e.stopPropagation());
    const root = this.host.attachShadow({ mode: 'open' });

    this.byline = h('div', { class: 'byline', id: 'byline' });
    this.aiLabel = h('span', { class: 'Label' });
    this.menuButton = h('button', { class: 'btn btn-sm btn-invisible btn-icon', type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false' }, icon('kebab'));
    // detail is 0 when the button is activated from the keyboard; only then move focus into the menu, like Primer's ActionMenu
    this.menuButton.addEventListener('click', (e) => (this.menu.hidden ? this.openMenu(e.detail === 0) : this.closeMenu(true)));
    this.menu = h('div', { class: 'menu', role: 'menu', hidden: true });

    this.body = h('div', { class: 'body' });
    this.label = h('label', { class: 'sr-only', for: 'context' });
    this.textarea = h('textarea', { id: 'context', rows: '2', maxlength: '1000' });
    this.textarea.addEventListener('input', () => this.syncControls());
    this.textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        this.submit();
      }
    });
    this.disclaimer = h('p', { class: 'disclaimer' });
    this.startOver = h('button', { class: 'btn', type: 'button' });
    this.startOver.addEventListener('click', () => this.handlers.onStartOver());
    this.update = h('button', { class: 'btn btn-primary', type: 'button' });
    this.update.addEventListener('click', () => this.submit());
    this.composer = h('div', { class: 'composer' }, this.label, this.textarea, h('div', { class: 'composer-row' }, this.disclaimer, this.startOver, this.update));

    const card = h(
      'div',
      { class: 'card', role: 'region', 'aria-labelledby': 'byline' },
      h('div', { class: 'header' }, h('span', { class: 'avatar' }, icon('lightBulb')), this.byline, this.aiLabel, this.menuButton, this.menu),
      this.body,
      this.composer,
    );
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.menu.hidden) this.closeMenu(true);
    });
    root.addEventListener('click', (e) => {
      if (!this.menu.hidden && !e.composedPath().some((n) => n === this.menu || n === this.menuButton)) this.closeMenu(false);
    });
    root.append(h('style', {}, STYLE), card);
    this.placement = new Placement(this.host, locateTimelineSlot);
  }

  get isShown(): boolean {
    return this.placement.active;
  }

  show(): void {
    this.placement.start();
  }

  hide(): void {
    this.closeMenu(false);
    this.placement.stop();
  }

  scrollIntoView(): void {
    if (!this.placement.floating) this.host.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  focusComposer(): void {
    if (!this.textarea.disabled) this.textarea.focus({ preventScroll: true });
  }

  setLang(lang: Lang): void {
    this.lang = lang;
    this.render(this.view);
  }

  /** Empty the context box once its text is sent */
  takeDraft(): string {
    const text = this.textarea.value;
    this.textarea.value = '';
    this.syncControls();
    return text;
  }

  /** Put unsent text back after a failed update, without overwriting newer typing */
  restoreDraft(text: string): void {
    if (!this.textarea.value) this.textarea.value = text;
    this.syncControls();
  }

  /** Drop any unsent text, e.g. when the page moves to another issue */
  clearDraft(): void {
    this.textarea.value = '';
    this.syncControls();
  }

  private submit(): void {
    const text = this.textarea.value.trim();
    if (text && !this.busy && this.view.session) this.handlers.onRefine(text);
  }

  private get busy(): boolean {
    return this.view.status?.kind === 'loading';
  }

  private syncControls(): void {
    this.textarea.disabled = this.busy || !this.view.session;
    this.update.disabled = this.textarea.disabled || !this.textarea.value.trim();
    this.startOver.disabled = this.busy || !this.view.session;
    this.composer.hidden = !this.view.session;
  }

  private openMenu(fromKeyboard: boolean): void {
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
    const hide = h('button', { class: 'menu-item', type: 'button', role: 'menuitem' }, icon('x'), t(this.lang, 'menu.hide'));
    hide.addEventListener('click', () => {
      this.closeMenu(false);
      this.handlers.onHide();
    });
    items.push(h('div', { class: 'menu-divider', role: 'separator' }), settings, hide);
    this.menu.replaceChildren(...items);
    this.menu.hidden = false;
    this.menuButton.setAttribute('aria-expanded', 'true');
    if (fromKeyboard) this.menu.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }

  private closeMenu(returnFocus: boolean): void {
    if (this.menu.hidden) return;
    this.menu.hidden = true;
    this.menuButton.setAttribute('aria-expanded', 'false');
    if (returnFocus) this.menuButton.focus();
  }

  render(view: View): void {
    this.view = view;
    const T = (k: MessageKey, p?: Record<string, string | number>) => t(this.lang, k, p);
    const session = view.session;

    // Header, like "<author> commented" on a comment
    this.byline.replaceChildren(h('strong', {}, T('card.title')), session ? ` · ${session.model}` : '');
    this.aiLabel.textContent = T('label.ai');
    this.aiLabel.title = T('panel.disclaimer');
    this.menuButton.setAttribute('aria-label', T('panel.moreOptions'));

    // Composer, like the comment box at the bottom of an issue
    this.label.textContent = T('context.label');
    this.textarea.placeholder = T('context.placeholder');
    this.disclaimer.replaceChildren(icon('info'), T('panel.disclaimer'));
    this.startOver.replaceChildren(icon('sync'), T('action.startOver'));
    this.startOver.title = T('action.startOverHint');
    this.update.textContent = T('action.update');

    const previous = this.body.querySelector<HTMLDetailsElement>('details.previous');
    if (previous) this.previousOpen = previous.open;

    const nodes: Child[] = [];
    const status = view.status;
    if (status?.kind === 'loading') nodes.push(h('div', { class: 'progress', role: 'status' }, spinner(), T(status.message)));
    else if (status?.kind === 'error') nodes.push(this.errorFlash(status.error));
    if (session) nodes.push(...this.sessionNodes(session));

    this.body.replaceChildren(...nodes.filter((n): n is Node | string => !!n));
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
    return h('div', { class: 'flash', role: 'alert' }, icon('stop'), content);
  }

  private adviceNodes(advice: Advice, prev: Advice | null, prevRound: number): Child[] {
    const T = (k: MessageKey) => t(this.lang, k);
    const diff = prev ? diffAdvice(prev, advice, prevRound) : null;

    const steps = advice.steps.length
      ? h('ol', { class: 'steps' }, ...advice.steps.map((s, i) => {
          const change = diff?.changes[i];
          const label = change && change !== 'kept' ? h('span', { class: `Label ${CHANGE_LABEL[change].cls}` }, T(CHANGE_LABEL[change].key)) : null;
          return h('li', {}, h('div', {}, h('span', { class: 'step-title' }, ...rich(s.title)), label), s.detail ? h('div', { class: 'step-detail' }, ...rich(s.detail)) : null);
        }))
      : h('p', { class: 'muted' }, T('empty.steps'));

    const removed = diff?.removed.length
      ? h('div', { class: 'removed' }, T('label.removed'), h('ul', {}, ...diff.removed.map((r) => h('li', {}, h('del', {}, ...rich(r))))))
      : null;

    const questions = advice.clarifications.length
      ? h('ul', { class: 'questions' }, ...advice.clarifications.map((c) => h('li', {}, ...rich(c))))
      : h('p', { class: 'muted' }, T('empty.questions'));

    return [
      h('section', {}, h('h3', {}, T('section.summary')), h('p', {}, ...(advice.summary ? rich(advice.summary) : [T('empty.summary')]))),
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
      ? h('div', { class: 'changes' },
          h('h3', {}, icon('info'), T('changes.title')),
          h('p', {}, ...(latest.result.changes ? rich(latest.result.changes) : [T('changes.unexplained')])),
          h('p', { class: 'quote' }, T('changes.basedOn', { text: latest.supplement })))
      : null;

    const added = supplements(session);
    const context = added.length
      ? h('section', {}, h('h3', {}, T('section.context')), h('ol', { class: 'context' }, ...added.map((s) => h('li', {}, s))))
      : null;

    const previous = prev
      ? h('details', { class: 'previous', open: this.previousOpen }, h('summary', {}, T('previous.show')),
          h('div', { class: 'previous-body' }, ...this.adviceNodes(prev.result, n > 2 ? session.rounds[n - 3].result : null, n - 3)))
      : null;

    const meta = h('p', { class: 'meta' }, T(session.snapshot.source === 'dom' ? 'issue.sourceDom' : 'issue.sourceApi'));

    return [changes, ...this.adviceNodes(latest.result, prev?.result ?? null, n - 2), context, previous, meta];
  }
}
