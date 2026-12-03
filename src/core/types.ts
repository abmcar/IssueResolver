import type { Lang } from './i18n';

/** A parsed GitHub issue location */
export interface IssueRef {
  owner: string;
  repo: string;
  number: number;
  /** Normalized key: owner/repo#number, with owner/repo lowercased */
  key: string;
  /** Canonical link: https://github.com/owner/repo/issues/number */
  url: string;
}

/** Issue content as read from the page or the GitHub API */
export interface IssueSnapshot extends IssueRef {
  title: string;
  body: string;
  source: 'dom' | 'api';
  /** Length of the original body when `body` was cut to fit the prompt */
  bodyLength?: number;
}

export interface AdviceStep {
  title: string;
  detail: string;
  /**
   * Refine rounds only: id of the previous version's step this one continues
   * (see stepId), or null for a new step. Undefined when the model didn't say.
   */
  from?: string | null;
}

/** Advice returned by the model */
export interface Advice {
  summary: string;
  steps: AdviceStep[];
  clarifications: string[];
  /** Refine rounds only: what the added context changed */
  changes: string | null;
}

/** One analysis round: the first has no supplement, every later one adds one */
export interface Round {
  supplement: string | null;
  result: Advice;
}

/** All rounds of advice for one issue */
export interface AnalysisSession {
  snapshot: IssueSnapshot;
  rounds: Round[];
  model: string;
  lang: Lang;
  /** When the session was last saved (ms since epoch) */
  updatedAt?: number;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  /** Send response_format: json_object */
  jsonMode: boolean;
}

export interface Settings extends LlmConfig {
  githubToken: string;
}

/** Stable id of step `index` in round `round` (both 0-based), used to match steps across rounds */
export function stepId(round: number, index: number): string {
  return `v${round + 1}.${index + 1}`;
}
