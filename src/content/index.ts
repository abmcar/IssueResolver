import { AppError, toErrorPayload } from '../core/errors';
import { DEFAULT_LANG, LANG_STORAGE_KEY, normalizeLang, type Lang } from '../core/i18n';
import { parseIssueUrl } from '../core/issueUrl';
import { PORT_NAME, type PanelCall, type PanelResponse, type Ping, type RuntimeRequest } from '../core/protocol';
import type { AnalysisSession, IssueRef, IssueSnapshot } from '../core/types';
import { SuggestionCard, type View } from './card';
import { EntryButton } from './entry';
import { waitForIssue } from './extract';

/** One request over its own Port. Pings keep the service worker alive while the model works. */
function request(call: PanelCall): Promise<AnalysisSession | null> {
  return new Promise((resolve, reject) => {
    let port: chrome.runtime.Port;
    try {
      port = chrome.runtime.connect({ name: PORT_NAME });
    } catch {
      reject(new AppError('error.reloaded'));
      return;
    }
    let settled = false;
    const ping = setInterval(() => {
      try {
        port.postMessage({ type: 'ping' } satisfies Ping);
      } catch {
        // Port already gone; onDisconnect settles the promise
      }
    }, 20_000);
    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearInterval(ping);
      fn();
    };
    port.onMessage.addListener((res: PanelResponse) => {
      settle(() => (res.ok ? resolve(res.session) : reject(new AppError(res.code, res.params))));
      port.disconnect();
    });
    port.onDisconnect.addListener(() => settle(() => reject(new AppError('error.disconnected'))));
    try {
      port.postMessage(call);
    } catch {
      settle(() => reject(new AppError('error.reloaded')));
    }
  });
}

let lang: Lang = DEFAULT_LANG;
let currentRef = parseIssueUrl(location.href);
let view: View = { session: null, status: null };
/** Bumped by every action and navigation; replies to older ones are ignored */
let seq = 0;
/** Re-runs the last action that failed */
let retry: (() => void) | null = null;

function setView(next: View): void {
  view = next;
  card.render(view);
}

function fail(e: unknown, rerun: () => void): void {
  retry = rerun;
  setView({ session: view.session, status: { kind: 'error', error: toErrorPayload(e) } });
}

/** Read the issue from the page; only possible while the page shows it */
async function readSnapshot(ref: IssueRef): Promise<IssueSnapshot | null> {
  if (parseIssueUrl(location.href)?.key !== ref.key) return null;
  const page = await waitForIssue(document, ref);
  return page ? { ...ref, ...page, source: 'dom' } : null;
}

/**
 * Generate suggestions for the issue on this page, or show the saved ones.
 * `startOver` discards the saved session; `fallback` is issue content already read.
 */
async function analyze(ref: IssueRef, startOver: boolean, fallback: IssueSnapshot | null = null): Promise<void> {
  const my = ++seq;
  const keep = view.session;
  card.show();
  const rerun = () => void analyze(ref, startOver, fallback);
  try {
    if (!startOver) {
      setView({ session: keep, status: { kind: 'loading', message: 'status.loading' } });
      const existing = await request({ type: 'load', key: ref.key });
      if (my !== seq) return;
      if (existing) return setView({ session: existing, status: null });
    }
    setView({ session: keep, status: { kind: 'loading', message: 'status.reading' } });
    const snapshot = (await readSnapshot(ref)) ?? fallback;
    if (my !== seq) return;
    setView({ session: keep, status: { kind: 'loading', message: snapshot ? 'status.analyzing' : 'status.fallbackApi' } });
    const session = await request({ type: 'analyze', ref, snapshot, force: startOver });
    if (my !== seq) return;
    setView({ session, status: null });
  } catch (e) {
    if (my === seq) fail(e, rerun);
  }
}

async function refine(text: string): Promise<void> {
  const session = view.session;
  if (!session) return;
  const my = ++seq;
  card.takeDraft();
  setView({ session, status: { kind: 'loading', message: 'status.refining' } });
  try {
    const updated = await request({ type: 'refine', key: session.snapshot.key, supplement: text });
    if (my !== seq) return;
    setView({ session: updated, status: null });
  } catch (e) {
    if (my !== seq) return;
    card.restoreDraft(text);
    fail(e, () => void refine(text));
  }
}

/** A new issue is on screen: reset the card and show saved suggestions, if any */
async function enterIssue(ref: IssueRef): Promise<void> {
  const my = ++seq;
  retry = null;
  card.hide();
  card.clearDraft();
  setView({ session: null, status: null });
  entry.setVisible(true);
  try {
    const saved = await request({ type: 'load', key: ref.key });
    if (my === seq && saved) {
      setView({ session: saved, status: null });
      card.show();
    }
  } catch {
    // Nothing saved, or the extension was reloaded; the button still works
  }
}

function leaveIssue(): void {
  ++seq;
  card.hide();
  entry.setVisible(false);
}

function openSettings(): void {
  void chrome.runtime.sendMessage({ type: 'openOptions' } satisfies RuntimeRequest).catch(() => undefined);
}

const card = new SuggestionCard({
  onHide: () => card.hide(),
  onRefine: (text) => void refine(text),
  onStartOver() {
    const s = view.session;
    if (s) void analyze(s.snapshot, true, s.snapshot);
  },
  onRetry() {
    retry?.();
  },
  onOpenSettings: openSettings,
  onLangChange(next) {
    void chrome.storage.local.set({ [LANG_STORAGE_KEY]: next });
  },
});

const entry = new EntryButton(() => {
  if (!currentRef) return;
  const ref = currentRef;
  card.show();
  card.scrollIntoView();
  if (view.status?.kind === 'loading') return;
  if (view.session) card.focusComposer();
  else void analyze(ref, false);
}, lang);

function applyLang(next: Lang): void {
  lang = next;
  card.setLang(lang);
  entry.setLang(lang);
}

void chrome.storage.local.get(LANG_STORAGE_KEY).then((v) => applyLang(normalizeLang(v[LANG_STORAGE_KEY])));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && LANG_STORAGE_KEY in changes) applyLang(normalizeLang(changes[LANG_STORAGE_KEY].newValue));
});

if (currentRef) void enterIssue(currentRef);

/** GitHub navigates without reloading (Turbo, React Router). Content scripts can't see pushState, so watch the URL. */
let lastHref = location.href;
function onLocationMaybeChanged(): void {
  if (location.href === lastHref) return;
  lastHref = location.href;
  const next = parseIssueUrl(location.href);
  if (next?.key === currentRef?.key) return;
  currentRef = next;
  if (currentRef) void enterIssue(currentRef);
  else leaveIssue();
}
setInterval(() => {
  if (!document.hidden) onLocationMaybeChanged();
}, 500);
window.addEventListener('popstate', onLocationMaybeChanged);
document.addEventListener('turbo:load', onLocationMaybeChanged);
document.addEventListener('visibilitychange', onLocationMaybeChanged);
