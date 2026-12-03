import type { IssueRef } from './types';

const ISSUE_PATH = /^\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)\/issues\/(\d+)\/?$/;

/** 解析 GitHub Issue 页面链接；不是 Issue 页时返回 null。忽略 query 和 hash。 */
export function parseIssueUrl(href: string): IssueRef | null {
  let u: URL;
  try {
    u = new URL(href);
  } catch {
    return null;
  }
  if (u.hostname !== 'github.com') return null;
  const m = ISSUE_PATH.exec(u.pathname);
  if (!m) return null;
  const [, owner, repo, num] = m;
  const number = Number(num);
  if (!Number.isSafeInteger(number) || number <= 0) return null;
  return {
    owner,
    repo,
    number,
    key: `${owner.toLowerCase()}/${repo.toLowerCase()}#${number}`,
    url: `https://github.com/${owner}/${repo}/issues/${number}`,
  };
}

/**
 * Whether the page currently shows `ref`, not leftovers of the previous page after
 * a soft navigation. GitHub's tab title ends with "· Issue #N · owner/repo" (plus
 * "· GitHub" in some views); the issue's own title comes first and may itself
 * mention other issue numbers, so only the suffix is checked. If the title format
 * isn't recognized, fall back to the "#N" shown in the issue header.
 */
export function pageShowsIssue(docTitle: string, headerText: string | null, ref: IssueRef): boolean {
  const m = /Issue #(\d+) · ([\w.-]+)\/([\w.-]+)(?: · GitHub)?\s*$/.exec(docTitle);
  if (m) {
    return Number(m[1]) === ref.number && `${m[2]}/${m[3]}`.toLowerCase() === `${ref.owner}/${ref.repo}`.toLowerCase();
  }
  return !!headerText && new RegExp(`#${ref.number}(?!\\d)`).test(headerText);
}
