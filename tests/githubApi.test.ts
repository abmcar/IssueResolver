import { describe, expect, it, vi } from 'vitest';
import { fetchIssueFromApi } from '../src/core/githubApi';
import { parseIssueUrl } from '../src/core/issueUrl';
import { jsonResponse } from './helpers';

const ref = parseIssueUrl('https://github.com/acme/widget/issues/42')!;
const code = (p: Promise<unknown>) => p.then(() => null, (e: { code: string }) => e.code);

describe('fetchIssueFromApi', () => {
  it('reads title and body and sends the token', async () => {
    const f = vi.fn().mockResolvedValue(jsonResponse({ title: 'T', body: null }));
    expect(await fetchIssueFromApi(ref, ' tok ', f)).toMatchObject({ title: 'T', body: '', source: 'api', key: 'acme/widget#42' });
    expect(f.mock.calls[0][0]).toBe('https://api.github.com/repos/acme/widget/issues/42');
    expect(f.mock.calls[0][1].headers.Authorization).toBe('Bearer tok');
  });

  it('maps status codes to actionable errors', async () => {
    const res = (status: number, body: unknown = {}, headers: Record<string, string> = {}) => vi.fn().mockResolvedValue(jsonResponse(body, status, headers));
    expect(await code(fetchIssueFromApi(ref, '', res(404)))).toBe('error.githubNotFound');
    expect(await code(fetchIssueFromApi(ref, 'tok', res(404)))).toBe('error.githubNoAccess');
    expect(await code(fetchIssueFromApi(ref, 'tok', res(401)))).toBe('error.githubBadToken');
    expect(await code(fetchIssueFromApi(ref, '', res(403, { message: 'API rate limit exceeded' })))).toBe('error.githubRateLimited');
    expect(await code(fetchIssueFromApi(ref, 'tok', res(403, {}, { 'x-ratelimit-remaining': '0' })))).toBe('error.githubRateLimited');
    expect(await code(fetchIssueFromApi(ref, 'tok', res(403, { message: 'Resource not accessible' })))).toBe('error.githubNoAccess');
    expect(await code(fetchIssueFromApi(ref, '', res(502)))).toBe('error.githubHttp');
    expect(await code(fetchIssueFromApi(ref, '', vi.fn().mockRejectedValue(new TypeError('offline'))))).toBe('error.githubNetwork');
  });
});
