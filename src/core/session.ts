import type { Lang } from './i18n';
import type { Advice, AnalysisSession, IssueSnapshot } from './types';

export function createSession(snapshot: IssueSnapshot, result: Advice, model: string, lang: Lang): AnalysisSession {
  return { snapshot, model, lang, rounds: [{ supplement: null, result }] };
}

export function appendRound(session: AnalysisSession, supplement: string, result: Advice): AnalysisSession {
  return { ...session, rounds: [...session.rounds, { supplement: supplement.trim(), result }] };
}

export function supplements(session: AnalysisSession): string[] {
  return session.rounds.map((r) => r.supplement).filter((s): s is string => !!s);
}
