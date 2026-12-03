import type { Settings } from './types';

export const SETTINGS_KEY = 'settings';

export const DEFAULT_SETTINGS: Settings = {
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: '',
  jsonMode: true,
  githubToken: '',
};

/** Merge what's in storage over the defaults, field by field */
export function mergeSettings(stored: unknown): Settings {
  return { ...DEFAULT_SETTINGS, ...(stored && typeof stored === 'object' ? stored : {}) };
}

export function isLlmConfigured(s: Pick<Settings, 'baseUrl' | 'apiKey' | 'model'>): boolean {
  return !!(s.baseUrl.trim() && s.apiKey.trim() && s.model.trim());
}

/** Host permission pattern for a base URL (ports are matched implicitly) */
export function originPattern(baseUrl: string): string {
  const u = new URL(baseUrl);
  return `${u.protocol}//${u.hostname}/*`;
}

/** The manifest's optional_host_permissions only cover HTTPS and local HTTP */
export function isAllowedBaseUrl(baseUrl: string): boolean {
  try {
    const u = new URL(baseUrl);
    if (u.protocol === 'https:') return true;
    return u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname);
  } catch {
    return false;
  }
}

export function hostOf(baseUrl: string): string {
  try {
    return new URL(baseUrl).host;
  } catch {
    return baseUrl;
  }
}
