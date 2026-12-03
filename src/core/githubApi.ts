import { AppError } from './errors';
import type { FetchLike } from './llm';
import type { IssueRef, IssueSnapshot } from './types';

/** Fallback when the page can't be read: get the issue's title and body from the GitHub REST API */
export async function fetchIssueFromApi(ref: IssueRef, token: string, fetchImpl: FetchLike = fetch): Promise<IssueSnapshot> {
  const auth = token.trim();
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (auth) headers.Authorization = `Bearer ${auth}`;

  let res: Response;
  try {
    res = await fetchImpl(`https://api.github.com/repos/${ref.owner}/${ref.repo}/issues/${ref.number}`, { headers });
  } catch {
    throw new AppError('error.githubNetwork');
  }

  if (res.status === 401) throw new AppError('error.githubBadToken');
  if (res.status === 403 || res.status === 429) {
    const message = String((await res.json().catch(() => null))?.message ?? '');
    const limited = res.status === 429 || res.headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(message);
    if (limited) throw new AppError('error.githubRateLimited');
    throw new AppError(auth ? 'error.githubNoAccess' : 'error.githubNotFound');
  }
  if (res.status === 404) throw new AppError(auth ? 'error.githubNoAccess' : 'error.githubNotFound');
  if (!res.ok) throw new AppError('error.githubHttp', { status: res.status });

  const data = (await res.json()) as { title?: string; body?: string | null };
  return { ...ref, title: (data.title ?? '').trim(), body: (data.body ?? '').trim(), source: 'api' };
}
