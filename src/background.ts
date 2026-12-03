import { analyzeIssue, refineAnalysis } from './core/analyze';
import { AppError, toErrorPayload } from './core/errors';
import { fetchIssueFromApi } from './core/githubApi';
import { LANG_STORAGE_KEY, normalizeLang, type Lang } from './core/i18n';
import { chat } from './core/llm';
import {
  PORT_NAME,
  type PanelCall,
  type PanelResponse,
  type Ping,
  type RuntimeRequest,
  type RuntimeResponse,
} from './core/protocol';
import { hostOf, isLlmConfigured, mergeSettings, originPattern, SETTINGS_KEY } from './core/settings';
import type { AnalysisSession, Settings } from './core/types';

const SESSION_PREFIX = 'session:';

/**
 * Work queued per issue. A request for an issue waits for the one before it, so
 * reopening the panel or a second tab joins the running analysis instead of
 * failing, and a refine always builds on the latest saved session.
 */
const queues = new Map<string, Promise<unknown>>();

function enqueue<T>(key: string, task: () => Promise<T>): Promise<T> {
  const run = (queues.get(key) ?? Promise.resolve()).catch(() => undefined).then(task);
  const tail = run.catch(() => undefined);
  queues.set(key, tail);
  void tail.then(() => {
    if (queues.get(key) === tail) queues.delete(key);
  });
  return run;
}

async function getSettings(): Promise<Settings> {
  return mergeSettings((await chrome.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY]);
}

async function getLang(): Promise<Lang> {
  return normalizeLang((await chrome.storage.local.get(LANG_STORAGE_KEY))[LANG_STORAGE_KEY]);
}

async function loadSession(key: string): Promise<AnalysisSession | null> {
  const k = SESSION_PREFIX + key;
  return ((await chrome.storage.session.get(k))[k] as AnalysisSession | undefined) ?? null;
}

/** Sessions kept per browser session; the oldest are dropped beyond this */
const MAX_SESSIONS = 40;

async function saveSession(session: AnalysisSession): Promise<void> {
  await chrome.storage.session.set({ [SESSION_PREFIX + session.snapshot.key]: { ...session, updatedAt: Date.now() } });
  const all = await chrome.storage.session.get(null);
  const saved = Object.entries(all)
    .filter(([k]) => k.startsWith(SESSION_PREFIX))
    .sort(([, a], [, b]) => ((b as AnalysisSession).updatedAt ?? 0) - ((a as AnalysisSession).updatedAt ?? 0));
  if (saved.length > MAX_SESSIONS) await chrome.storage.session.remove(saved.slice(MAX_SESSIONS).map(([k]) => k));
}

/** Settings, checked for completeness and for permission to reach the model host */
async function readyLlmSettings(): Promise<Settings> {
  const settings = await getSettings();
  if (!isLlmConfigured(settings)) throw new AppError('error.notConfigured');
  if (!(await chrome.permissions.contains({ origins: [originPattern(settings.baseUrl)] }))) {
    throw new AppError('error.permission', { host: hostOf(settings.baseUrl) });
  }
  return settings;
}

async function handle(call: PanelCall): Promise<AnalysisSession | null> {
  switch (call.type) {
    case 'load':
      // Waits for queued work, so a reopened panel gets the result of the running analysis
      return enqueue(call.key, () => loadSession(call.key));

    case 'analyze':
      return enqueue(call.ref.key, async () => {
        if (!call.force) {
          // Another tab may have analyzed this issue while this request waited
          const existing = await loadSession(call.ref.key);
          if (existing) return existing;
        }
        const settings = await readyLlmSettings();
        const snapshot = call.snapshot?.title ? call.snapshot : await fetchIssueFromApi(call.ref, settings.githubToken);
        const session = await analyzeIssue(settings, snapshot, await getLang());
        await saveSession(session);
        return session;
      });

    case 'refine':
      return enqueue(call.key, async () => {
        const settings = await readyLlmSettings();
        const current = await loadSession(call.key);
        if (!current) throw new AppError('error.noSession');
        const session = await refineAnalysis(settings, current, call.supplement, await getLang());
        await saveSession(session);
        return session;
      });
  }
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== PORT_NAME) return;
  let connected = true;
  port.onDisconnect.addListener(() => {
    connected = false;
  });
  port.onMessage.addListener(async (msg: PanelCall | Ping) => {
    if (msg.type === 'ping') return;
    let res: PanelResponse;
    try {
      res = { ok: true, session: await handle(msg) };
    } catch (e) {
      res = { ok: false, ...toErrorPayload(e) };
    }
    if (connected) port.postMessage(res);
  });
});

chrome.runtime.onMessage.addListener((req: RuntimeRequest, _sender, sendResponse) => {
  if (req.type === 'openOptions') {
    void chrome.runtime.openOptionsPage();
    return false;
  }
  if (req.type === 'testLlm') {
    chat(req.settings, [{ role: 'user', content: 'Reply with the json object {"ok": true}.' }])
      .then((): RuntimeResponse => ({ ok: true, model: req.settings.model }))
      .catch((e): RuntimeResponse => ({ ok: false, ...toErrorPayload(e) }))
      .then(sendResponse);
    return true;
  }
  return false;
});

chrome.action.onClicked.addListener(() => {
  void chrome.runtime.openOptionsPage();
});
