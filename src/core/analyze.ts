import { AppError } from './errors';
import type { Lang } from './i18n';
import { chat, type FetchLike } from './llm';
import { parseAdvice } from './parse';
import { buildMessages, clipSnapshot } from './prompt';
import { appendRound, createSession } from './session';
import type { AnalysisSession, IssueSnapshot, LlmConfig } from './types';

/** First round: issue → new session */
export async function analyzeIssue(
  cfg: LlmConfig,
  snapshot: IssueSnapshot,
  lang: Lang,
  fetchImpl?: FetchLike,
): Promise<AnalysisSession> {
  const text = await chat(cfg, buildMessages(snapshot, [], lang), fetchImpl);
  return createSession(clipSnapshot(snapshot), parseAdvice(text, 'initial'), cfg.model, lang);
}

/** Refine round: replay the whole session plus the new context */
export async function refineAnalysis(
  cfg: LlmConfig,
  session: AnalysisSession,
  supplement: string,
  lang: Lang,
  fetchImpl?: FetchLike,
): Promise<AnalysisSession> {
  const s = supplement.trim();
  if (!s) throw new AppError('error.emptyContext');
  const text = await chat(cfg, buildMessages(session.snapshot, session.rounds, lang, s), fetchImpl);
  return { ...appendRound(session, s, parseAdvice(text, 'refine')), lang };
}
