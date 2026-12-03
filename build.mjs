import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const watch = process.argv.includes('--watch');

const copyPublic = () => cpSync('public', 'dist', { recursive: true });

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
copyPublic();

/** Re-copy manifest, options page and locales on every rebuild in watch mode */
const copyOnRebuild = {
  name: 'copy-public',
  setup(build) {
    build.onEnd(copyPublic);
  },
};

const options = {
  entryPoints: {
    background: 'src/background.ts',
    content: 'src/content/index.ts',
    options: 'src/options/options.ts',
  },
  bundle: true,
  format: 'iife',
  target: 'chrome116',
  outdir: 'dist',
  minify: !watch,
  sourcemap: watch ? 'inline' : false,
  legalComments: 'none',
  logLevel: 'info',
  plugins: watch ? [copyOnRebuild] : [],
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
} else {
  await esbuild.build(options);
}
