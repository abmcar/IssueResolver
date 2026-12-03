import { describe, expect, it } from 'vitest';
import { AppError } from '../src/core/errors';
import { parseAdvice } from '../src/core/parse';

const obj = { summary: 's', steps: [{ title: 't1', detail: 'd1' }], clarifications: ['q1'], changes: null };

describe('parseAdvice', () => {
  it('parses plain JSON', () => {
    expect(parseAdvice(JSON.stringify(obj), 'initial')).toEqual(obj);
  });

  it('handles fences, prose and <think> blocks', () => {
    const text = '<think>plan {summary, steps}</think>Here you go:\n```json\n' + JSON.stringify(obj) + '\n```\nHope it helps';
    expect(parseAdvice(text, 'initial')).toEqual(obj);
  });

  it('handles code fences inside JSON strings', () => {
    const withFence = { ...obj, steps: [{ title: 'Run', detail: 'Run:\n```bash\nnpm ci\n```' }] };
    const text = 'Result:\n```json\n' + JSON.stringify(withFence) + '\n```';
    expect(parseAdvice(text, 'initial').steps[0].detail).toContain('npm ci');
  });

  it('handles braces in surrounding prose', () => {
    expect(parseAdvice(JSON.stringify(obj) + '\nReplace {owner}/{repo} as needed.', 'initial').summary).toBe('s');
  });

  it('turns structured fields into readable text', () => {
    const r = parseAdvice(
      JSON.stringify({
        summary: { what: 'crash', cause: 'AVX2' },
        steps: ['Only a title', { description: 'Only a description' }],
        clarifications: [{ question: 'Which OS?' }],
      }),
      'initial',
    );
    expect(r.summary).toBe('what: crash\ncause: AVX2');
    expect(r.steps).toEqual([
      { title: 'Only a title', detail: '' },
      { title: 'Only a description', detail: '' },
    ]);
    expect(r.clarifications).toEqual(['Which OS?']);
  });

  it('reads step links and changes only in refine rounds', () => {
    const text = JSON.stringify({ ...obj, changes: 'c', steps: [{ title: 'a', detail: '', from: 'v1.2' }, { title: 'b', detail: '', from: null }] });
    expect(parseAdvice(text, 'refine').steps.map((s) => s.from)).toEqual(['v1.2', null]);
    expect(parseAdvice(text, 'refine').changes).toBe('c');
    const initial = parseAdvice(text, 'initial');
    expect(initial.steps.every((s) => !('from' in s))).toBe(true);
    expect(initial.changes).toBeNull();
  });

  it('throws a parse error for unusable replies', () => {
    for (const text of ['no JSON here', '{"foo": 1}', '{bad json}']) {
      expect(() => parseAdvice(text, 'initial')).toThrow(AppError);
    }
  });
});
