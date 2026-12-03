import { stepId, type Advice } from './types';

export type StepChange = 'kept' | 'modified' | 'new';

export interface AdviceDiff {
  /** One entry per step of the newer advice */
  changes: StepChange[];
  /** Titles of earlier steps that no longer appear */
  removed: string[];
  /** 'ids': the model said which earlier step each one continues; 'titles': matched by title */
  source: 'ids' | 'titles';
}

function norm(s: string): string {
  return s.replace(/[\s，。,.;；:：、!！?？"'“”‘’`]/g, '').toLowerCase();
}

/**
 * Compare two versions of advice. When every new step says which earlier step it
 * continues (`from`), that link decides identity and the content decides kept vs
 * modified. Otherwise steps are matched by title. Either way a step is never both
 * listed and removed.
 */
export function diffAdvice(prev: Advice, next: Advice, prevRound: number): AdviceDiff {
  const prevIds = prev.steps.map((_, i) => stepId(prevRound, i));
  const linked = next.steps.length > 0 && next.steps.every((s) => s.from !== undefined);

  const matchedIndex = (s: Advice['steps'][number]): number => {
    if (linked) return s.from ? prevIds.indexOf(s.from) : -1;
    return prev.steps.findIndex((p) => norm(p.title) === norm(s.title));
  };

  const used = new Set<number>();
  const changes = next.steps.map((s): StepChange => {
    const i = matchedIndex(s);
    if (i === -1 || used.has(i)) return 'new';
    used.add(i);
    const p = prev.steps[i];
    return norm(p.title) === norm(s.title) && norm(p.detail) === norm(s.detail) ? 'kept' : 'modified';
  });
  const removed = prev.steps.filter((_, i) => !used.has(i)).map((s) => s.title);
  return { changes, removed, source: linked ? 'ids' : 'titles' };
}
