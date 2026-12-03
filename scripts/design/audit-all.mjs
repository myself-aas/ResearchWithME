import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { withProductionServer } from './production-server.mjs';

// A failed or unmeasured gate never turns green merely because the runner ends.
const directory = 'artifacts/design-audit';
mkdirSync(directory, { recursive: true });
const results = [];
function run(script, env = {}) {
  console.log(`Auditing ${script}…`);
  const result = spawnSync('npm', ['run', script], { encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 25 * 1024 * 1024, timeout: 600000 });
  const log = `${directory}/${script.replaceAll(':', '-')}.log`;
  writeFileSync(log, (result.stdout ?? '') + (result.stderr ?? '') + (result.error?.message ?? ''));
  results.push({ command: `npm run ${script}`, status: result.status === 0 ? 'pass' : 'fail', exitCode: result.status, log });
  console.log(`${result.status === 0 ? 'PASS' : 'FAIL'} ${script} (${log})`);
  return result.status === 0;
}
run('quality');
const built = run('verify');
try {
  if (built) {
    await withProductionServer(origin => {
      run('design:browser', { DESIGN_BASE_URL: origin });
      // The Lighthouse gate measures the served production build; it needs
      // the sandbox Chromium (no playwright browser cache here) and is a
      // measurement, not a certificate — a miss fails the run honestly.
      if (process.env.LIGHTHOUSE_CHROMIUM_PATH) {
        run('lighthouse:gate', { LIGHTHOUSE_CHROMIUM_PATH: process.env.LIGHTHOUSE_CHROMIUM_PATH });
      } else {
        results.push({ command: 'npm run lighthouse:gate', status: 'unmeasured', reason: 'LIGHTHOUSE_CHROMIUM_PATH is not set.' });
      }
    });
    run('design:payload');
  } else {
    results.push({ command: 'browser and payload', status: 'unmeasured', reason: 'Production verification failed.' });
  }
} catch (error) {
  results.push({ command: 'browser', status: 'fail', reason: String(error) });
}
run('design:lint:all');
const report = {
  scope: 'Executable checks only. See docs/design/AUDIT-v4.1.md for all 23 gates, manual checks, and unresolved requirements.',
  results,
  fullV41Compliance: false,
  remaining: ['50KB initial JS brief budget (gate now enforces a 140KB regression ceiling with framework/application attribution; the split shows ~100.8KB is react-dom + Next runtime and ~24KB application code — closing the brief budget needs a framework decision, not code golf)', 'Full-site token migration and 10 localized templates: design:lint:all inventories 849 findings in 55 files (698 non-generated classes, 106 length/duration literals, 36 authored inline styles, 9 color literals); the migration is per-route visual work and needs the visual-regression baselines (Gate 8) first. Inline styles keep style-src \'unsafe-inline\' until it retires them', 'Real local model engine, weights, cache and shard verification', 'Cloudflare edge rate-limit rule for /api/dispatch (zone dashboard configuration; the service and its app-level limiter are shipped with production smoke coverage)', 'Manual device/AT matrix (real iOS/Android/Firefox, VoiceOver/NVDA, foldables) and visual-regression baselines; the automatable slices — full-site streaming CLS, 320–1920px + 400%-zoom overflow, Bangla rendering, reduced motion — are now certified by test/browser/reme-v4-cls.spec.ts and reme-v4-device.spec.ts, and the five-run mobile Lighthouse gate by scripts/design/lighthouse-gate.mjs'],
};
writeFileSync(`${directory}/results.json`, JSON.stringify(report, null, 2) + '\n');
console.log(`Audit report: ${directory}/results.json. Full v4.1 compliance: NOT achieved.`);
process.exitCode = results.some(result => result.status !== 'pass') || report.remaining.length ? 1 : 0;
