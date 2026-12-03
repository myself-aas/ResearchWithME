#!/usr/bin/env node
/**
 * Five-run mobile Lighthouse gate (v4.1 brief Gate 2 / audit item 6).
 *
 * Runs Lighthouse five times against the built site with mobile emulation and
 * the default mobile 4G throttling profile (Slow 4: 1.6 Mbps, 150 ms RTT,
 * 4× CPU slowdown), then enforces the brief's pass criteria on the MEDIAN of
 * the five runs:
 *
 *   Performance >= 95; Accessibility, Best Practices, SEO = 100.
 *
 * The runner never fabricates a score: when a median misses, the run fails
 * with the actual numbers and the per-run spread, and the audit's remaining
 * list keeps the item until the criteria are genuinely met. Scores depend on
 * the host (CPU, network, cold caches), so this gate is a measurement, not a
 * certificate — but the method is fixed and reproducible: same Lighthouse
 * version, same throttling, same five runs, same URL.
 *
 * Usage:
 *   node scripts/design/lighthouse-gate.mjs [--url http://127.0.0.1:3105]
 *
 * Environment:
 *   LIGHTHOUSE_CHROMIUM_PATH  Chromium executable (required here; the
 *                             sandbox has no playwright browser cache).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';

const args = process.argv.slice(2);
const urlIndex = args.indexOf('--url');
const url = urlIndex !== -1 && args[urlIndex + 1] ? args[urlIndex + 1] : 'http://127.0.0.1:3105';
const chromiumPath = process.env.LIGHTHOUSE_CHROMIUM_PATH;
if (!chromiumPath) {
  console.error('FAIL LIGHTHOUSE_CHROMIUM_PATH is not set. Point it at a Chromium executable.');
  process.exit(1);
}

const RUNS = 5;
const CRITERIA = { performance: 95, accessibility: 100, 'best-practices': 100, seo: 100 };
const OUT_DIR = 'artifacts/design-audit';

const chrome = await launch({
  chromePath: chromiumPath,
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});

const results = [];
try {
  for (let run = 1; run <= RUNS; run += 1) {
    const result = await lighthouse(url, {
      port: chrome.port,
      outputMode: 'json',
      logLevel: 'error',
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      formFactor: 'mobile',
      screenEmulation: { mobile: true, width: 393, height: 851, deviceScaleFactor: 1.75, disabled: false },
      throttlingMethod: 'simulate',
      throttling: {
        rttMs: 150,
        throughputKbps: 1600,
        cpuSlowdownMultiplier: 4,
        requestLatencyMs: 533.25,
        downloadThroughputKbps: 1600 * 1024 / 8 / 1.6,
        uploadThroughputKbps: 750 * 1024 / 8 / 1.6,
      },
    });
    if (!result?.lhr) throw new Error(`Lighthouse run ${run} returned no result.`);
    const scores = Object.fromEntries(
      Object.entries(result.lhr.categories).map(([key, category]) => [key, Math.round((category.score ?? 0) * 100)]),
    );
    results.push(scores);
    console.log(`run ${run}/${RUNS}:`, JSON.stringify(scores));
  }
} finally {
  await chrome.kill();
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};

const medians = Object.fromEntries(
  Object.keys(CRITERIA).map((key) => [key, median(results.map((r) => r[key]))]),
);
const spread = Object.fromEntries(
  Object.keys(CRITERIA).map((key) => {
    const values = results.map((r) => r[key]);
    return [key, { min: Math.min(...values), max: Math.max(...values) }];
  }),
);

const failures = Object.entries(CRITERIA).filter(([key, target]) => medians[key] < target);
const pass = failures.length === 0;

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(
  join(OUT_DIR, 'lighthouse.json'),
  JSON.stringify({ url, runs: results, medians, spread, criteria: CRITERIA, pass }, null, 2) + '\n',
);

for (const [key, target] of Object.entries(CRITERIA)) {
  const status = medians[key] >= target ? 'PASS' : 'FAIL';
  console.log(`${status} ${key}: median ${medians[key]} (target ${target}, spread ${spread[key].min}–${spread[key].max})`);
}
console.log(pass
  ? `PASS lighthouse gate: median of ${RUNS} mobile 4G runs meets every criterion.`
  : `FAIL lighthouse gate: ${failures.length} criterion/criteria missed — see ${OUT_DIR}/lighthouse.json`);
process.exitCode = pass ? 0 : 1;
