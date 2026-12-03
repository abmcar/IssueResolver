import type { ErrorPayload } from './errors';
import type { AnalysisSession, IssueRef, IssueSnapshot, Settings } from './types';

export const PORT_NAME = 'issue-advice';

/** What the content script asks the background to do (one request per Port) */
export type PanelCall =
  | { type: 'load'; key: string }
  /** force: analyze again even if a saved session exists (Start over) */
  | { type: 'analyze'; ref: IssueRef; snapshot: IssueSnapshot | null; force: boolean }
  | { type: 'refine'; key: string; supplement: string };

/** Sent every 20s while waiting so the service worker isn't shut down as idle */
export type Ping = { type: 'ping' };

export type PanelResponse = { ok: true; session: AnalysisSession | null } | ({ ok: false } & ErrorPayload);

export type RuntimeRequest = { type: 'openOptions' } | { type: 'testLlm'; settings: Settings };

export type RuntimeResponse = { ok: true; model: string } | ({ ok: false } & ErrorPayload);
