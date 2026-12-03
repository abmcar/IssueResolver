import { AppError, toErrorPayload } from '../core/errors';
import { DEFAULT_LANG, LANG_STORAGE_KEY, normalizeLang, type Lang } from '../core/i18n';
import { parseIssueUrl } from '../core/issueUrl';
import { PORT_NAME, type PanelCall, type PanelResponse, type Ping, type RuntimeRequest } from '../core/protocol';
import type { AnalysisSession, IssueRef, IssueSnapshot } from '../core/types';
import { EntryButton } from './entry';
import { waitForIssue } from './extract';
import { Panel, type View } from './panel';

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
/** Bumped by every action; replies to older actions are ignored */
let seq = 0;
/** Re-runs the last action that failed */
let retry: (() => void) | null = null;

function setView(next: View): void {
  view = next;
  panel.render(view, currentRef);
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
 * Show suggestions for `ref`: a saved session if there is one (or the one being
 * generated), otherwise analyze. `startOver` discards the saved session.
 * `fallback` is issue content already read, used if the page can't be read now.
 */
async function analyze(ref: IssueRef, startOver: boolean, fallback: IssueSnapshot | null = null): Promise<void> {
  const my = ++seq;
  const keep = view.session;
  panel.open();
  entry.setPressed(true);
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
  const key = session.snapshot.key;
  panel.takeDraft();
  setView({ session, status: { kind: 'loading', message: 'status.refining' } });
  try {
    const updated = await request({ type: 'refine', key, supplement: text });
    if (my !== seq) return;
    setView({ session: updated, status: null });
  } catch (e) {
    panel.restoreDraft(key, text);
    if (my === seq) fail(e, () => void refine(text));
  }
}

function openSettings(): void {
  void chrome.runtime.sendMessage({ type: 'openOptions' } satisfies RuntimeRequest).catch(() => undefined);
}

const panel = new Panel({
  onClose() {
    panel.close();
    entry.setPressed(false);
  },
  onRefine: (text) => void refine(text),
  onStartOver() {
    const s = view.session;
    if (s) void analyze(s.snapshot, true, s.snapshot);
  },
  onSwitchToCurrent() {
    if (currentRef) void analyze(currentRef, false);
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
  if (panel.isOpen) {
    panel.close();
    entry.setPressed(false);
  } else if (currentRef) {
    void analyze(currentRef, false);
  }
}, lang);
entry.setVisible(!!currentRef);

function applyLang(next: Lang): void {
  lang = next;
  panel.setLang(lang);
  entry.setLang(lang);
}

void chrome.storage.local.get(LANG_STORAGE_KEY).then((v) => applyLang(normalizeLang(v[LANG_STORAGE_KEY])));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && LANG_STORAGE_KEY in changes) applyLang(normalizeLang(changes[LANG_STORAGE_KEY].newValue));
});

/** GitHub navigates without reloading (Turbo, React Router). Content scripts can't see pushState, so watch the URL. */
let lastHref = location.href;
function onLocationMaybeChanged(): void {
  if (location.href === lastHref) return;
  lastHref = location.href;
  const next = parseIssueUrl(location.href);
  if (next?.key === currentRef?.key) return;
  currentRef = next;
  entry.setVisible(!!currentRef);
  if (panel.isOpen) panel.render(view, currentRef);
}
setInterval(() => {
  if (!document.hidden) onLocationMaybeChanged();
}, 500);
window.addEventListener('popstate', onLocationMaybeChanged);
document.addEventListener('turbo:load', onLocationMaybeChanged);
document.addEventListener('visibilitychange', onLocationMaybeChanged);
