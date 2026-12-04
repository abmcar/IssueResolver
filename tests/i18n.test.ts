import { describe, expect, it } from 'vitest';
import { errorAction } from '../src/core/errors';
import { MESSAGE_KEYS, t } from '../src/core/i18n';

describe('t', () => {
  it('fills parameters and keeps unknown ones visible', () => {
    expect(t('en', 'options.testOk', { model: 'm' })).toBe('Connected to m.');
    expect(t('zh-CN', 'options.testOk', { model: 'm' })).toBe('已连接到 m。');
    expect(t('en', 'options.testOk')).toBe('Connected to {model}.');
  });

  it('uses the same placeholders in both languages for every message', () => {
    const names = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    expect(MESSAGE_KEYS.length).toBeGreaterThan(50);
    for (const k of MESSAGE_KEYS) {
      expect(t('zh-CN', k).length, k).toBeGreaterThan(0);
      expect(names(t('zh-CN', k)), k).toEqual(names(t('en', k)));
    }
  });
});

describe('errorAction', () => {
  it('sends configuration problems to settings and everything else to retry', () => {
    expect(errorAction('error.notConfigured')).toBe('settings');
    expect(errorAction('error.githubBadToken')).toBe('settings');
    expect(errorAction('error.llmTimeout')).toBe('retry');
    expect(errorAction('error.reloaded')).toBeNull();
  });
});
