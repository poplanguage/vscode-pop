import { build } from 'esbuild';

await build({
  entryPoints: ['src/extension.ts'],
  bundle: true,
  external: ['vscode'],
  format: 'cjs',
  minify: true,
  outfile: 'build/extension.js',
  platform: 'node',
  sourcemap: false,
  target: 'node20',
});
