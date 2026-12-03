import { AppError } from './errors';
import type { Advice, AdviceStep } from './types';

/** Yield every balanced {...} substring, skipping braces inside JSON strings */
function* balancedObjects(text: string): Generator<string> {
  for (let start = text.indexOf('{'); start !== -1; start = text.indexOf('{', start + 1)) {
    let depth = 0;
    let inString = false;
    for (let i = start; i < text.length; i++) {
      const c = text[i];
      if (inString) {
        if (c === '\\') i++;
        else if (c === '"') inString = false;
      } else if (c === '"') inString = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) {
        yield text.slice(start, i + 1);
        break;
      }
    }
  }
}

function isAdviceLike(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v) && ('summary' in v || 'steps' in v);
}

/**
 * Find the advice object in a model reply. Handles plain JSON, code fences,
 * surrounding prose, braces in prose, and <think> blocks from reasoning models.
 */
export function extractAdviceObject(text: string): Record<string, unknown> {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  try {
    const whole = JSON.parse(cleaned);
    if (isAdviceLike(whole)) return whole;
  } catch {
    // fall through to scanning
  }
  for (const candidate of balancedObjects(cleaned)) {
    try {
      const v = JSON.parse(candidate);
      if (isAdviceLike(v)) return v;
    } catch {
      // keep scanning
    }
  }
  throw new AppError('error.parse');
}

const TEXT_KEYS = ['text', 'question', 'title', 'content', 'description', 'detail'];

/** Turn whatever the model put in a text field into readable text */
function asText(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v.trim();
  if (Array.isArray(v)) return v.map(asText).filter(Boolean).join('\n');
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    for (const k of TEXT_KEYS) if (typeof o[k] === 'string') return (o[k] as string).trim();
    return Object.entries(o)
      .map(([k, val]) => `${k}: ${asText(val)}`)
      .join('\n');
  }
  return String(v).trim();
}

function normalizeStep(v: unknown, round: 'initial' | 'refine'): AdviceStep | null {
  if (typeof v === 'string') return v.trim() ? { title: v.trim(), detail: '' } : null;
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const title = asText(o.title ?? o.name ?? o.step);
  const detail = asText(o.detail ?? o.details ?? o.description);
  if (!title && !detail) return null;
  const step: AdviceStep = { title: title || detail, detail: title ? detail : '' };
  if (round === 'refine' && 'from' in o) {
    step.from = typeof o.from === 'string' && o.from.trim() ? o.from.trim() : null;
  }
  return step;
}

/** Parse and validate a model reply; missing fields get defaults */
export function parseAdvice(text: string, round: 'initial' | 'refine'): Advice {
  const o = extractAdviceObject(text);
  const steps = Array.isArray(o.steps)
    ? o.steps.map((s) => normalizeStep(s, round)).filter((s): s is AdviceStep => s !== null)
    : [];
  const summary = asText(o.summary);
  if (!summary && steps.length === 0) throw new AppError('error.parse');
  const clarifications = Array.isArray(o.clarifications)
    ? o.clarifications.map(asText).filter(Boolean)
    : asText(o.clarifications)
      ? [asText(o.clarifications)]
      : [];
  return {
    summary,
    steps,
    clarifications,
    changes: round === 'refine' ? asText(o.changes) || null : null,
  };
}
