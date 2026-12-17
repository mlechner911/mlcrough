import * as esbuild from 'esbuild';
import { rolldown } from 'rolldown';
import { dts } from 'rolldown-plugin-dts';
import { readFileSync } from 'node:fs';

// VERSION is the single source; `task version:sync` carries it into package.json.
const version = readFileSync(new URL('./VERSION', import.meta.url), 'utf8').trim();

const baseConfig = {
  bundle: true,
  minify: true,
  sourcemap: true,
  target: 'es2017',
  logLevel: 'info',
};

const targets = [
  {
    ...baseConfig,
    entryPoints: ['src/mlcrough.ts'],
    format: 'esm',
    outfile: 'dist/mlcrough.js',
  },
  {
    // The CLI is a separate bundle: it is the only part of the package that
    // may touch Node built-ins, and keeping it out of the library entry point
    // is what lets mlcrough.js stay usable in a browser or a worker.
    ...baseConfig,
    entryPoints: ['src/cli.ts'],
    format: 'esm',
    platform: 'node',
    target: 'node18',
    outfile: 'dist/cli.js',
    banner: { js: '#!/usr/bin/env node' },
    define: { __MLCROUGH_VERSION__: JSON.stringify(version) },
  },
];

/**
 * Bundles the public typings into one file. Oxc can write them without a type
 * checker because tsconfig.json sets `isolatedDeclarations`, so this does not
 * depend on a particular TypeScript version. Only what src/mlcrough.ts exports
 * is exported here.
 */
async function buildTypes() {
  const bundle = await rolldown({
    input: 'src/mlcrough.ts',
    plugins: [dts({ generator: 'oxc', dtsOnly: true })],
  });
  await bundle.write({ dir: 'dist', format: 'esm' });
  await bundle.close();
}

async function build() {
  const watch = process.argv.includes('--watch');
  const contexts = await Promise.all(targets.map((target) => esbuild.context(target)));

  if (watch) {
    await Promise.all(contexts.map((context) => context.watch()));
    console.log('Watching for changes...');
    return;
  }

  for (const context of contexts) {
    await context.rebuild();
    await context.dispose();
  }
  await buildTypes();
  console.log('Build complete: dist/mlcrough.js, dist/mlcrough.d.ts, dist/cli.js');
}

build().catch((error) => {
  console.error(error);
  process.exit(1);
});
