import { toErrorPayload } from '../core/errors';
import { LANGS, LANG_STORAGE_KEY, normalizeLang, t, type Lang, type MessageKey, type MessageParams } from '../core/i18n';
import type { RuntimeRequest, RuntimeResponse } from '../core/protocol';
import { hostOf, isAllowedBaseUrl, mergeSettings, originPattern, SETTINGS_KEY } from '../core/settings';
import type { Settings } from '../core/types';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = $<HTMLFormElement>('form');
const flash = $<HTMLDivElement>('flash');
const languageSelect = $<HTMLSelectElement>('language');
const testButton = $<HTMLButtonElement>('test');

/** Text inputs map 1:1 to settings fields; jsonMode is the one checkbox */
const TEXT_FIELDS = ['baseUrl', 'apiKey', 'model', 'githubToken'] as const;
const jsonMode = $<HTMLInputElement>('jsonMode');

let lang: Lang = 'en';

function applyCopy(): void {
  document.documentElement.lang = lang;
  document.title = t(lang, 'options.title');
  $('title').textContent = t(lang, 'options.title');
  $('lead').textContent = t(lang, 'options.lead');
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n]')) el.textContent = t(lang, el.dataset.i18n as MessageKey);
  for (const el of document.querySelectorAll<HTMLInputElement>('[data-i18n-placeholder]')) {
    el.placeholder = t(lang, el.dataset.i18nPlaceholder as MessageKey);
  }
  flash.hidden = true;
}

function showFlash(kind: 'success' | 'error', key: MessageKey, params?: MessageParams): void {
  flash.className = `flash flash-${kind}`;
  flash.textContent = t(lang, key, params);
  flash.hidden = false;
}

function readForm(): Settings {
  const s = mergeSettings({});
  for (const k of TEXT_FIELDS) s[k] = $<HTMLInputElement>(k).value.trim();
  s.jsonMode = jsonMode.checked;
  return s;
}

/** Ask for access to the model host. Must be the first await inside the click, to keep the user gesture. */
async function ensurePermission(baseUrl: string): Promise<boolean> {
  const input = $<HTMLInputElement>('baseUrl');
  if (!isAllowedBaseUrl(baseUrl)) {
    input.setAttribute('aria-invalid', 'true');
    showFlash('error', 'options.badBaseUrl');
    return false;
  }
  input.removeAttribute('aria-invalid');
  try {
    if (await chrome.permissions.request({ origins: [originPattern(baseUrl)] })) return true;
  } catch {
    // treated as denied
  }
  showFlash('error', 'options.permissionDenied', { host: hostOf(baseUrl) });
  return false;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const s = readForm();
  if (!(await ensurePermission(s.baseUrl))) return;
  if (!form.reportValidity()) return;
  await chrome.storage.local.set({ [SETTINGS_KEY]: s });
  showFlash('success', 'options.saved');
});

testButton.addEventListener('click', async () => {
  const s = readForm();
  if (!(await ensurePermission(s.baseUrl))) return;
  testButton.disabled = true;
  flash.hidden = true;
  testButton.textContent = t(lang, 'options.testing');
  try {
    const res = (await chrome.runtime.sendMessage({ type: 'testLlm', settings: s } satisfies RuntimeRequest)) as RuntimeResponse | undefined;
    if (res?.ok) showFlash('success', 'options.testOk', { model: res.model });
    else showFlash('error', res?.code ?? 'error.disconnected', res?.params);
  } catch (err) {
    const { code, params } = toErrorPayload(err);
    showFlash('error', code === 'error.unknown' ? 'error.disconnected' : code, params);
  } finally {
    testButton.disabled = false;
    testButton.textContent = t(lang, 'options.test');
  }
});

languageSelect.addEventListener('change', () => {
  lang = normalizeLang(languageSelect.value);
  applyCopy();
  void chrome.storage.local.set({ [LANG_STORAGE_KEY]: lang });
});

async function init(): Promise<void> {
  const stored = await chrome.storage.local.get([SETTINGS_KEY, LANG_STORAGE_KEY]);
  lang = normalizeLang(stored[LANG_STORAGE_KEY]);
  for (const { value, label } of LANGS) languageSelect.append(new Option(label, value, false, value === lang));
  const s = mergeSettings(stored[SETTINGS_KEY]);
  for (const k of TEXT_FIELDS) $<HTMLInputElement>(k).value = s[k];
  jsonMode.checked = s.jsonMode;
  applyCopy();
}

void init();
