/**
 * End-to-end smoke test without a browser: real issue (GitHub API) → first round → added context → compare.
 * Usage: npm run smoke -- <issueUrl> "<one sentence of context>"
 * Reads LLM_BASE_URL, LLM_API_KEY, LLM_MODEL (and optional LLM_JSON_MODE=0, GITHUB_TOKEN, SMOKE_LANG=zh-CN) from env or .env.
 */
import { analyzeIssue, refineAnalysis } from '../src/core/analyze';
import { diffAdvice, type AdviceDiff } from '../src/core/diff';
import { AppError } from '../src/core/errors';
import { fetchIssueFromApi } from '../src/core/githubApi';
import { normalizeLang, t } from '../src/core/i18n';
import { parseIssueUrl } from '../src/core/issueUrl';
import type { Advice, LlmConfig } from '../src/core/types';

const TAG = { kept: '', modified: '[updated] ', new: '[new] ' } as const;

function printAdvice(label: string, a: Advice, d: AdviceDiff | null) {
  console.log(`\n===== ${label} =====`);
  if (a.changes) console.log(`[What changed] ${a.changes}\n`);
  console.log(`[Summary] ${a.summary}`);
  console.log('[Steps]');
  a.steps.forEach((s, i) => console.log(`  ${i + 1}. ${d ? TAG[d.changes[i]] : ''}${s.title}${s.detail ? ` — ${s.detail}` : ''}`));
  if (d?.removed.length) console.log(`  Removed: ${d.removed.join('; ')}`);
  console.log('[Open questions]');
  if (a.clarifications.length === 0) console.log('  (none)');
  a.clarifications.forEach((c) => console.log(`  - ${c}`));
}

export async function main(argv: string[], env: NodeJS.ProcessEnv) {
  const [url, supplement] = argv;
  const ref = url ? parseIssueUrl(url) : null;
  if (!ref || !supplement) {
    console.error('Usage: npm run smoke -- <https://github.com/o/r/issues/N> "<one sentence of context>"');
    process.exit(2);
  }
  const lang = normalizeLang(env.SMOKE_LANG);
  const cfg: LlmConfig = {
    baseUrl: env.LLM_BASE_URL ?? '',
    apiKey: env.LLM_API_KEY ?? '',
    model: env.LLM_MODEL ?? '',
    jsonMode: env.LLM_JSON_MODE !== '0',
  };

  try {
    const snapshot = await fetchIssueFromApi(ref, env.GITHUB_TOKEN ?? '');
    console.log(`Issue: ${snapshot.title}\nLink: ${snapshot.url} (body: ${snapshot.body.length} chars)`);

    let session = await analyzeIssue(cfg, snapshot, lang);
    const first = session.rounds[0].result;
    printAdvice('First round', first, null);

    session = await refineAnalysis(cfg, session, supplement, lang);
    const second = session.rounds[1].result;
    const d = diffAdvice(first, second, 0);
    printAdvice(`After "${supplement}"`, second, d);

    const changedSteps = d.changes.filter((c) => c !== 'kept').length;
    const answered = first.clarifications.filter((c) => !second.clarifications.includes(c)).length;
    const summaryChanged = first.summary !== second.summary;
    console.log(`\nStep matching: ${d.source === 'ids' ? 'model-linked ids' : 'titles (model gave no links)'}`);
    console.log(`Diff: ${changedSteps} new/updated, ${d.removed.length} removed, ${answered} questions resolved, summary ${summaryChanged ? 'changed' : 'unchanged'}`);
    if (changedSteps === 0 && d.removed.length === 0 && answered === 0 && !summaryChanged) {
      console.log('Nothing changed after adding context. Try context that rules out one of the steps.');
      process.exitCode = 1;
    }
  } catch (e) {
    console.error(e instanceof AppError ? t('en', e.code, e.params) : e);
    process.exitCode = 1;
  }
}
