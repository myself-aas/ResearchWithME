#!/usr/bin/env node
/**
 * Runs `next build` in local development, GitHub Actions (`Quality`), and inner
 * OpenNext builds, while delegating top-level Cloudflare Workers Builds
 * (`WORKERS_CI=1`) `npm run build` invocations to `opennextjs-cloudflare build`
 * so `.open-next/worker.js` and `.open-next/assets` exist before `wrangler preview`
 * or `wrangler versions upload` runs on non-production branches.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();

// Run each CLI's JS entry with the current Node instead of the
// node_modules/.bin shim. On Windows the shim is a `.cmd` file, and since the
// CVE-2024-27980 fix Node refuses to spawn `.cmd` without a shell (EINVAL), so
// `npm run build` / `opennextjs-cloudflare build` failed on every Windows machine.
const cliEntry = (...segments) => join(root, 'node_modules', ...segments);
const runCli = (entry, cliArgs, options) =>
  execFileSync(process.execPath, [entry, ...cliArgs], options);

/**
 * The committed CSP manifest is path- and build-shape-dependent: webpack module
 * ids move with the checkout path, and the OpenNext inner build emits HTML that
 * differs from a plain `next build` (the shape the committed table was cut
 * from). A deploy that bundles a stale table ships pages whose inline boot
 * scripts no longer match the policy header — the runtime blocks them and the
 * error boundary then covers the whole site (the 2026-12-04 production outage).
 * CI dodges this by rebuilding twice; the Cloudflare dashboard cannot, so the
 * Worker build heals itself here: generate the manifest from THIS build's
 * emitted HTML and, when it changed, rebuild once so the middleware bundles
 * the table that matches what it will actually serve.
 */
const runOpenNext = () =>
  runCli(cliEntry('@opennextjs', 'cloudflare', 'dist', 'cli', 'index.js'), ['build'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, RWM_SKIP_WORKER_WRAPPER: '1', RWM_ENV_GUARD_DONE: '1' },
  });
const MANIFEST = join(root, 'lib', 'security', 'csp-manifest.generated.ts');
const readManifest = () => (existsSync(MANIFEST) ? readFileSync(MANIFEST, 'utf8') : null);
function buildOpenNextSelfHealing() {
  runOpenNext();
  const before = readManifest();
  runCli(join(root, 'scripts', 'design', 'csp-manifest.mjs'), [], { cwd: root, stdio: 'inherit' });
  if (before !== readManifest()) {
    console.log(
      '[build] CSP manifest changed for this build shape — rebuilding once so the worker middleware bundles the matching table.',
    );
    runOpenNext();
  }
}
const isWorkersCI =
  process.env.WORKERS_CI === '1' || process.env.WORKERS_CI === 'true';
const isInnerBuild =
  process.env.NEXT_PRIVATE_STANDALONE === 'true' ||
  process.env.RWM_SKIP_WORKER_WRAPPER === '1';

const args = process.argv.slice(2);

// Workers Builds may run `npm run build` (outer wrapper) or
// `npx @opennextjs/cloudflare build`, which calls `npm run build` as an inner
// build. Guard on both entry points, before any build starts. The outer wrapper
// sets RWM_ENV_GUARD_DONE for its OpenNext child so the guard runs once per build.
if (isWorkersCI && process.env.RWM_ENV_GUARD_DONE !== '1') {
  execFileSync(process.execPath, [join(root, 'scripts', 'check-production-env.mjs')], {
    cwd: root,
    stdio: 'inherit',
  });
}

const workerOnly = args.includes('--worker');

if (workerOnly) {
  console.log('[build] --worker — OpenNext build with CSP manifest self-heal.');
  buildOpenNextSelfHealing();
} else if (isWorkersCI && !isInnerBuild) {
  console.log(
    '[build] WORKERS_CI detected — running opennextjs-cloudflare build so .open-next/ is ready for preview/deploy.',
  );
  buildOpenNextSelfHealing();
} else {
  runCli(cliEntry('next', 'dist', 'bin', 'next'), ['build', ...args], {
    cwd: root,
    stdio: 'inherit',
  });
}
