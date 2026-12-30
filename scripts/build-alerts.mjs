/**
 * Packs server/alerts.ts, and the page reader it shares with the app, into the
 * one file that Supabase runs.
 *
 *   npm run build:alerts            write the file
 *   npm run build:alerts -- --check only say whether it's up to date
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'supabase/functions/alerts/index.ts');

const { outputFiles } = await build({
  absWorkingDir: root,
  entryPoints: ['server/alerts.ts'],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'neutral',
  mainFields: ['module', 'main'],
  target: 'es2022',
  minifySyntax: true,
  minifyWhitespace: true,
  charset: 'utf8',
  legalComments: 'none',
  banner: { js: '// @ts-nocheck\n// Made by `npm run build:alerts` from server/alerts.ts. Change that file, not this one.' },
});
const code = outputFiles[0].text;

if (process.argv.includes('--check')) {
  if (code !== await readFile(out, 'utf8').catch(() => '')) {
    console.error('supabase/functions/alerts/index.ts is out of date. Run: npm run build:alerts');
    process.exit(1);
  }
} else {
  await writeFile(out, code);
  console.log(`Wrote ${path.relative(root, out)}, ${Math.round(code.length / 1024)} KB`);
}
