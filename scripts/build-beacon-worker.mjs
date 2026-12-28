import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import ts from 'typescript';

const ROOT_DIR = process.cwd();
const WORKER_DIR = resolve(ROOT_DIR, 'workers/beacon');
const SRC_DIR = join(WORKER_DIR, 'src');
const OUT_V1_DIR = join(WORKER_DIR, '.cloudflare/output/v1');
const DEFAULT_WORKER_DIR = join(OUT_V1_DIR, 'workers/default');
const BUNDLE_DIR = join(DEFAULT_WORKER_DIR, 'bundle');

const SOURCE_FILES = ['index.ts', 'collector.ts'];

function transpileFile(filename) {
  const srcPath = join(SRC_DIR, filename);
  const source = readFileSync(srcPath, 'utf8');
  const result = ts.transpileModule(source, {
    fileName: srcPath,
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      rewriteRelativeImportExtensions: true,
      strict: true,
    },
  });

  if (result.diagnostics && result.diagnostics.length > 0) {
    const messages = result.diagnostics.map((d) =>
      ts.flattenDiagnosticMessageText(d.messageText, '\n'),
    );
    throw new Error(`TypeScript diagnostics in ${filename}:\n${messages.join('\n')}`);
  }

  return result.outputText;
}

function main() {
  rmSync(OUT_V1_DIR, { recursive: true, force: true });
  mkdirSync(BUNDLE_DIR, { recursive: true });

  for (const file of SOURCE_FILES) {
    const jsOutput = transpileFile(file);
    const outName = file.replace(/\.ts$/, '.js');
    writeFileSync(join(BUNDLE_DIR, outName), jsOutput, 'utf8');
  }

  const rootConfig = {
    producer: { name: 'build-beacon-worker', version: '1.0.0' },
    ...(process.env.CLOUDFLARE_ACCOUNT_ID
      ? { settings: { accountId: process.env.CLOUDFLARE_ACCOUNT_ID } }
      : {}),
    buildContext: { isPreview: false },
  };

  const workerConfig = {
    name: 'tothedata-beacon',
    compatibilityDate: '2026-12-27',
    triggers: [
      {
        type: 'fetch',
        pattern: 'tothedata.org/_v/e*',
        zone: 'tothedata.org',
      },
    ],
    env: {
      AE: {
        type: 'analytics-engine-dataset',
        name: 'tothedata_web_events',
      },
    },
    observability: {
      enabled: true,
      logs: { enabled: true, headSamplingRate: 0.1 },
      traces: { enabled: true, headSamplingRate: 0.1 },
      issues: { enabled: true },
    },
    manifest: {
      type: 'partial',
      mainModule: 'index.js',
      modules: {},
    },
  };

  writeFileSync(join(OUT_V1_DIR, 'config.json'), JSON.stringify(rootConfig), 'utf8');
  writeFileSync(
    join(DEFAULT_WORKER_DIR, 'worker.config.json'),
    JSON.stringify(workerConfig),
    'utf8',
  );

  console.log(
    `Built prebuilt Cloudflare Worker output in workers/beacon/.cloudflare/output/v1/ (${SOURCE_FILES.length} modules). Deploy with: cd workers/beacon && cf deploy --prebuilt`,
  );
}

main();
