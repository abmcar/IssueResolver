// 用 esbuild 把 smoke.ts 及其依赖的 src/core 打包成一个临时 ESM 文件后运行
import * as esbuild from 'esbuild';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const out = 'node_modules/.cache/issue-resolver/smoke.mjs';
mkdirSync('node_modules/.cache/issue-resolver', { recursive: true });
await esbuild.build({
  entryPoints: ['scripts/smoke.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: out,
  logLevel: 'warning',
});
const { main } = await import(pathToFileURL(out).href);
await main(process.argv.slice(2), process.env);
