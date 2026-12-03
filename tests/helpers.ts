import type { Advice, IssueSnapshot, LlmConfig, Round } from '../src/core/types';

export const snapshot: IssueSnapshot = {
  owner: 'acme',
  repo: 'widget',
  number: 42,
  key: 'acme/widget#42',
  url: 'https://github.com/acme/widget/issues/42',
  title: 'Crash on start',
  body: 'After upgrading to 2.0 the app crashes on start with SIGILL.',
  source: 'dom',
};

export const cfg: LlmConfig = {
  baseUrl: 'https://llm.example.com/v1/',
  apiKey: 'test-key',
  model: 'test-model',
  jsonMode: true,
};

export const advice1: Advice = {
  summary: 'Crashes on start after upgrading',
  steps: [
    { title: 'Reproduce', detail: 'Install 2.0 on x64' },
    { title: 'Check CPU instructions', detail: 'Look for AVX2 use' },
  ],
  clarifications: ['Which OS and CPU architecture?'],
  changes: null,
};

export function round(result: Advice, supplement: string | null = null): Round {
  return { supplement, result };
}

export function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

export function chatResponse(content: string, finish_reason = 'stop'): Response {
  return jsonResponse({ choices: [{ finish_reason, message: { role: 'assistant', content } }] });
}
