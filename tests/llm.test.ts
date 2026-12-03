import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../src/core/errors';
import { buildChatRequest, chat, chatCompletionsUrl, resetJsonModeMemory } from '../src/core/llm';
import { cfg, chatResponse, jsonResponse } from './helpers';

const msgs = [{ role: 'user' as const, content: 'Return a json object' }];
const code = (p: Promise<unknown>) => p.then(() => null, (e: AppError) => e.code);

afterEach(() => resetJsonModeMemory());

describe('chatCompletionsUrl', () => {
  it('appends or keeps chat/completions', () => {
    expect(chatCompletionsUrl('https://a.com/v1/')).toBe('https://a.com/v1/chat/completions');
    expect(chatCompletionsUrl('https://a.com/v1/chat/completions')).toBe('https://a.com/v1/chat/completions');
  });
});

describe('buildChatRequest', () => {
  it('sends auth, model and JSON mode', () => {
    const { url, init } = buildChatRequest(cfg, msgs);
    expect(url).toBe('https://llm.example.com/v1/chat/completions');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer test-key');
    const body = JSON.parse(init.body as string);
    expect(body.model).toBe('test-model');
    expect(body.response_format).toEqual({ type: 'json_object' });
    expect(body.messages).toEqual(msgs);
  });

  it('adds the word json when JSON mode is on and the prompt lacks it', () => {
    const body = JSON.parse(buildChatRequest(cfg, [{ role: 'user', content: 'hi' }]).init.body as string);
    expect(body.messages.some((m: { content: string }) => /json/i.test(m.content))).toBe(true);
  });

  it('omits response_format when JSON mode is off', () => {
    const body = JSON.parse(buildChatRequest({ ...cfg, jsonMode: false }, msgs).init.body as string);
    expect(body.response_format).toBeUndefined();
  });
});

describe('chat', () => {
  it('returns the assistant text and sets a timeout signal', async () => {
    const f = vi.fn().mockResolvedValue(chatResponse('{"summary":"ok"}'));
    expect(await chat(cfg, msgs, f)).toBe('{"summary":"ok"}');
    expect(f.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it('retries without JSON mode only when response_format is rejected, and remembers it', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: { message: 'Unsupported', param: 'response_format' } }, 400))
      .mockResolvedValueOnce(chatResponse('ok'))
      .mockResolvedValueOnce(chatResponse('ok again'));
    expect(await chat(cfg, msgs, f)).toBe('ok');
    expect(JSON.parse(f.mock.calls[1][1].body).response_format).toBeUndefined();
    expect(await chat(cfg, msgs, f)).toBe('ok again');
    expect(f).toHaveBeenCalledTimes(3);
  });

  it("doesn't retry other 400s", async () => {
    const f = vi.fn().mockResolvedValue(jsonResponse({ error: { message: 'Invalid JSON body' } }, 400));
    await expect(chat(cfg, msgs, f)).rejects.toMatchObject({ code: 'error.llmHttp', params: { status: 400, detail: 'Invalid JSON body' } });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('maps truncation, error bodies, empty replies, timeouts and network failures', async () => {
    expect(await code(chat(cfg, msgs, vi.fn().mockResolvedValue(chatResponse('{"summ', 'length'))))).toBe('error.llmTruncated');
    expect(await code(chat(cfg, msgs, vi.fn().mockResolvedValue(jsonResponse({ error: { message: 'quota' } }))))).toBe('error.llmHttp');
    expect(await code(chat(cfg, msgs, vi.fn().mockResolvedValue(jsonResponse({ choices: [{ message: { content: null } }] }))))).toBe('error.llmEmpty');
    const timeout = Object.assign(new Error('t'), { name: 'TimeoutError' });
    expect(await code(chat(cfg, msgs, vi.fn().mockRejectedValue(timeout)))).toBe('error.llmTimeout');
    expect(await code(chat(cfg, msgs, vi.fn().mockRejectedValue(new TypeError('fetch failed'))))).toBe('error.llmNetwork');
  });

  it("fails fast when the model isn't configured", async () => {
    const f = vi.fn();
    expect(await code(chat({ ...cfg, apiKey: ' ' }, msgs, f))).toBe('error.notConfigured');
    expect(f).not.toHaveBeenCalled();
  });
});
