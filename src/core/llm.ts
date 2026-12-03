import { AppError } from './errors';
import { isLlmConfigured } from './settings';
import type { ChatMessage, LlmConfig } from './types';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Long enough for slow reasoning models, short enough that a stuck server doesn't spin forever */
export const LLM_TIMEOUT_MS = 180_000;

/** Endpoints that rejected response_format during this worker's lifetime */
const jsonModeRejected = new Set<string>();

/** baseUrl can stop at /v1 or include /chat/completions */
export function chatCompletionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  return /\/chat\/completions$/.test(trimmed) ? trimmed : `${trimmed}/chat/completions`;
}

export function buildChatRequest(cfg: LlmConfig, messages: ChatMessage[]) {
  const body: Record<string, unknown> = { model: cfg.model, messages };
  if (cfg.jsonMode) {
    body.response_format = { type: 'json_object' };
    // Some providers (DeepSeek, OpenAI) require the word "json" in the prompt for JSON mode
    if (!messages.some((m) => /json/i.test(m.content))) {
      body.messages = [...messages, { role: 'system', content: 'Respond with a json object.' }];
    }
  }
  return {
    url: chatCompletionsUrl(cfg.baseUrl),
    init: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify(body),
    } satisfies RequestInit,
  };
}

function errorText(data: unknown, raw: string): string {
  const err = (data as { error?: unknown; message?: unknown } | null)?.error ?? (data as { message?: unknown } | null)?.message;
  if (typeof err === 'string') return err;
  const msg = (err as { message?: unknown } | undefined)?.message;
  return typeof msg === 'string' ? msg : raw.slice(0, 300);
}

function rejectsJsonMode(data: unknown, text: string): boolean {
  const param = (data as { error?: { param?: unknown } } | null)?.error?.param;
  return param === 'response_format' || /response_format/i.test(text);
}

/** Call an OpenAI-compatible chat/completions endpoint and return the assistant text */
export async function chat(cfg: LlmConfig, messages: ChatMessage[], fetchImpl: FetchLike = fetch): Promise<string> {
  if (!isLlmConfigured(cfg)) throw new AppError('error.notConfigured');
  const endpoint = `${chatCompletionsUrl(cfg.baseUrl)}|${cfg.model}`;
  const effective = { ...cfg, jsonMode: cfg.jsonMode && !jsonModeRejected.has(endpoint) };
  const { url, init } = buildChatRequest(effective, messages);

  let res: Response;
  try {
    res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(LLM_TIMEOUT_MS) });
  } catch (e) {
    const name = (e as Error).name;
    if (name === 'TimeoutError' || name === 'AbortError') throw new AppError('error.llmTimeout');
    throw new AppError('error.llmNetwork', { url });
  }

  const raw = await res.text().catch(() => '');
  let data: unknown = null;
  try {
    data = JSON.parse(raw);
  } catch {
    // non-JSON body
  }

  if (!res.ok) {
    const detail = errorText(data, raw);
    if (effective.jsonMode && (res.status === 400 || res.status === 422) && rejectsJsonMode(data, detail)) {
      jsonModeRejected.add(endpoint);
      return chat(cfg, messages, fetchImpl);
    }
    throw new AppError('error.llmHttp', { status: res.status, detail });
  }

  const d = data as { error?: unknown; choices?: { finish_reason?: string; message?: { content?: unknown } }[] } | null;
  if (d?.error) throw new AppError('error.llmHttp', { status: res.status, detail: errorText(d, raw) });
  const choice = d?.choices?.[0];
  if (choice?.finish_reason === 'length') throw new AppError('error.llmTruncated');
  const content = choice?.message?.content;
  if (typeof content !== 'string' || !content.trim()) throw new AppError('error.llmEmpty');
  return content;
}

/** Test hook: forget endpoints that rejected JSON mode */
export function resetJsonModeMemory(): void {
  jsonModeRejected.clear();
}
