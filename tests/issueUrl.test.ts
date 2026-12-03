import { describe, expect, it } from 'vitest';
import { pageShowsIssue, parseIssueUrl } from '../src/core/issueUrl';

describe('parseIssueUrl', () => {
  it('parses an issue link', () => {
    expect(parseIssueUrl('https://github.com/Microsoft/vscode/issues/123')).toEqual({
      owner: 'Microsoft',
      repo: 'vscode',
      number: 123,
      key: 'microsoft/vscode#123',
      url: 'https://github.com/Microsoft/vscode/issues/123',
    });
  });

  it('ignores query, hash and a trailing slash', () => {
    const ref = parseIssueUrl('https://github.com/a/b.js/issues/7/?x=1#issuecomment-9');
    expect(ref?.key).toBe('a/b.js#7');
  });

  it('returns null for other pages', () => {
    for (const href of [
      'https://github.com/a/b/issues',
      'https://github.com/a/b/issues/new',
      'https://github.com/a/b/pull/3',
      'https://github.com/a/b/issues/3/edit',
      'https://gitlab.com/a/b/issues/3',
      'not a url',
    ]) {
      expect(parseIssueUrl(href)).toBeNull();
    }
  });
});

describe('pageShowsIssue', () => {
  const ref = parseIssueUrl('https://github.com/acme/widget/issues/456')!;

  it('reads the suffix, not issue numbers in the title itself', () => {
    expect(pageShowsIssue('Follow-up to Issue #123 · Issue #456 · acme/widget · GitHub', null, ref)).toBe(true);
    expect(pageShowsIssue('Follow-up to Issue #456 · Issue #123 · acme/widget', null, ref)).toBe(false);
  });

  it('checks the repository too', () => {
    expect(pageShowsIssue('Crash · Issue #456 · other/repo', null, ref)).toBe(false);
    expect(pageShowsIssue('Crash · Issue #456 · ACME/Widget', null, ref)).toBe(true);
  });

  it('falls back to the header when the title format is unknown', () => {
    expect(pageShowsIssue('Something else', 'Crash #456', ref)).toBe(true);
    expect(pageShowsIssue('Something else', 'Crash #4567', ref)).toBe(false);
    expect(pageShowsIssue('Fix · Pull Request #456 · acme/widget', null, ref)).toBe(false);
  });
});
