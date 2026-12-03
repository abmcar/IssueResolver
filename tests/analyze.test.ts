import { describe, expect, it, vi } from 'vitest';
import { analyzeIssue, refineAnalysis } from '../src/core/analyze';
import { createSession } from '../src/core/session';
import { advice1, cfg, chatResponse, snapshot } from './helpers';

describe('analyzeIssue / refineAnalysis', () => {
  it('starts a session, then appends rounds with the full history', async () => {
    const advice2 = { summary: 'Only crashes on ARM', steps: [{ title: 'Check the ARM build', detail: '', from: null }], clarifications: [], changes: 'ARM only' };
    const advice3 = { ...advice2, changes: 'Added Windows' };
    const f = vi
      .fn()
      .mockResolvedValueOnce(chatResponse(JSON.stringify({ ...advice1, changes: 'not in round 1', steps: advice1.steps.map((s) => ({ ...s, from: 'v0' })) })))
      .mockResolvedValueOnce(chatResponse(JSON.stringify(advice2)))
      .mockResolvedValueOnce(chatResponse('```json\n' + JSON.stringify(advice3) + '\n```'));

    let s = await analyzeIssue(cfg, snapshot, 'en', f);
    expect(s.rounds).toHaveLength(1);
    expect(s.rounds[0].result.changes).toBeNull();
    expect(s.rounds[0].result.steps.every((st) => st.from === undefined)).toBe(true);
    expect(s.lang).toBe('en');

    s = await refineAnalysis(cfg, s, ' Only on ARM ', 'zh-CN', f);
    s = await refineAnalysis(cfg, s, 'Users are on Windows', 'zh-CN', f);
    expect(s.rounds.map((r) => r.supplement)).toEqual([null, 'Only on ARM', 'Users are on Windows']);
    expect(s.rounds[2].result.changes).toBe('Added Windows');
    expect(s.lang).toBe('zh-CN');

    const lastMessages = JSON.parse(f.mock.calls[2][1].body).messages;
    expect(lastMessages).toHaveLength(6);
    expect(lastMessages[0].content).toContain('Simplified Chinese');
    expect(lastMessages[3].content).toContain('Only on ARM');
  });

  it('rejects empty context without calling the model', async () => {
    const f = vi.fn();
    await expect(refineAnalysis(cfg, createSession(snapshot, advice1, 'm', 'en'), '  ', 'en', f)).rejects.toMatchObject({ code: 'error.emptyContext' });
    expect(f).not.toHaveBeenCalled();
  });
});
