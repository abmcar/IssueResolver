import { pageShowsIssue } from '../core/issueUrl';
import type { IssueRef } from '../core/types';

/** Selectors verified on GitHub's React issue page (2026-12), then the classic page */
const TITLE_SELECTORS = ['[data-testid="issue-title"]', 'bdi.js-issue-title', '.js-issue-title'];
const BODY_SELECTORS = [
  '[data-testid="issue-body"] [data-testid="markdown-body"]',
  '[data-testid="issue-body-viewer"]',
  '.js-comment-container .comment-body',
];
const HEADER_SELECTORS = ['[data-testid="issue-header"]', '.gh-header-show'];
const EMPTY_BODY = /^no description provided\.?$/i;

function first(doc: Document, selectors: string[]): HTMLElement | null {
  for (const sel of selectors) {
    const el = doc.querySelector<HTMLElement>(sel);
    if (el) return el;
  }
  return null;
}

/**
 * Rendered text keeps the issue's line breaks, but innerText skips collapsed
 * <details> blocks, where issue templates often put logs. Those use textContent.
 */
function readableText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
  if (!(node instanceof HTMLElement)) return '';
  if (node.tagName === 'DETAILS' && !(node as HTMLDetailsElement).open) return `\n${(node.textContent ?? '').trim()}\n`;
  if (!node.querySelector('details:not([open])')) return node.innerText;
  return [...node.childNodes].map(readableText).join('\n');
}

export interface PageIssue {
  title: string;
  body: string;
}

/** The issue's title and body, or null if the page doesn't (yet) show `ref` */
export function extractIssueFromDom(doc: Document, ref: IssueRef): PageIssue | null {
  const header = first(doc, HEADER_SELECTORS);
  if (!pageShowsIssue(doc.title, header?.textContent ?? null, ref)) return null;
  const title = first(doc, TITLE_SELECTORS)?.innerText.trim();
  const bodyEl = first(doc, BODY_SELECTORS);
  if (!title || !bodyEl) return null;
  const body = readableText(bodyEl).replace(/\n{3,}/g, '\n\n').trim();
  return { title, body: EMPTY_BODY.test(body) ? '' : body };
}

/** The page may still be rendering; wait up to timeoutMs */
export async function waitForIssue(doc: Document, ref: IssueRef, timeoutMs = 3000): Promise<PageIssue | null> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const r = extractIssueFromDom(doc, ref);
    if (r || Date.now() >= deadline) return r;
    await new Promise((res) => setTimeout(res, 250));
  }
}
