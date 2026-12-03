import { describe, expect, it } from 'vitest';
import { diffAdvice } from '../src/core/diff';
import type { Advice } from '../src/core/types';
import { advice1 } from './helpers';

const prev: Advice = {
  ...advice1,
  steps: [
    { title: 'Reproduce', detail: 'x64' },
    { title: 'Check CPU instructions', detail: 'AVX2' },
    { title: 'Roll back', detail: '' },
  ],
};

describe('diffAdvice with model-linked ids', () => {
  it('uses links for identity and content for kept vs modified', () => {
    const next: Advice = {
      ...prev,
      steps: [
        { title: 'Reproduce on ARM devices', detail: 'ARM', from: 'v1.1' },
        { title: 'Roll back', detail: '', from: 'v1.3' },
        { title: 'Check the ARM build', detail: '', from: null },
      ],
    };
    expect(diffAdvice(prev, next, 0)).toEqual({ changes: ['modified', 'kept', 'new'], removed: ['Check CPU instructions'], source: 'ids' });
  });

  it('never shows a step as both listed and removed', () => {
    const next: Advice = { ...prev, steps: [{ title: 'Renamed', detail: 'x64', from: 'v1.1' }] };
    const d = diffAdvice(prev, next, 0);
    expect(d.removed).not.toContain('Reproduce');
    expect(d.removed).toEqual(['Check CPU instructions', 'Roll back']);
  });

  it('treats unknown or repeated links as new steps', () => {
    const next: Advice = {
      ...prev,
      steps: [
        { title: 'A', detail: '', from: 'v9.9' },
        { title: 'Reproduce', detail: 'x64', from: 'v1.1' },
        { title: 'Reproduce again', detail: '', from: 'v1.1' },
      ],
    };
    expect(diffAdvice(prev, next, 0).changes).toEqual(['new', 'kept', 'new']);
  });

  it('matches ids against the right round', () => {
    const next: Advice = { ...prev, steps: [{ title: 'Reproduce', detail: 'x64', from: 'v3.1' }] };
    expect(diffAdvice(prev, next, 2).changes).toEqual(['kept']);
    expect(diffAdvice(prev, next, 0).changes).toEqual(['new']);
  });
});

describe('diffAdvice by title', () => {
  it('falls back to titles when any step lacks a link', () => {
    const next: Advice = {
      ...prev,
      steps: [
        { title: 'Reproduce.', detail: 'ARM', from: 'v1.1' },
        { title: 'Roll back', detail: '' },
        { title: 'Check the ARM build', detail: '' },
      ],
    };
    expect(diffAdvice(prev, next, 0)).toEqual({ changes: ['modified', 'kept', 'new'], removed: ['Check CPU instructions'], source: 'titles' });
  });
});
