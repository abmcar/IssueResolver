import type { MessageKey, MessageParams } from './i18n';

export type ErrorCode = Extract<MessageKey, `error.${string}`>;

/** Errors that can fix themselves in settings get an "Open settings" action in the panel. */
const SETTINGS_ERRORS = new Set<ErrorCode>([
  'error.notConfigured',
  'error.permission',
  'error.githubNotFound',
  'error.githubNoAccess',
  'error.githubBadToken',
  'error.githubRateLimited',
]);

/** A user-facing error: a message key plus parameters, translated where it's shown. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly params: MessageParams = {},
  ) {
    super(`${code} ${JSON.stringify(params)}`);
    this.name = 'AppError';
  }
}

export interface ErrorPayload {
  code: ErrorCode;
  params: MessageParams;
}

export function toErrorPayload(e: unknown): ErrorPayload {
  if (e instanceof AppError) return { code: e.code, params: e.params };
  return { code: 'error.unknown', params: { detail: e instanceof Error ? e.message : String(e) } };
}

export function errorAction(code: ErrorCode): 'settings' | 'retry' | null {
  if (SETTINGS_ERRORS.has(code)) return 'settings';
  if (code === 'error.reloaded' || code === 'error.emptyContext') return null;
  return 'retry';
}
