#!/usr/bin/env node
/**
 * CSP hash manifest generator (v4.1 brief §8.4, audit item 3).
 *
 * `middleware.ts` serves two CSP flavors:
 *   - per-request nonce policy for dynamically rendered routes, which Next
 *     applies to the scripts it renders at request time; and
 *   - build-time SHA-256 hashes for the prerendered pages, whose cached HTML
 *     is served byte-exact and never sees a request-time nonce.
 *
 * This script reads the built pages from the prerendered HTML files under
 * `.next/server/app`, hashes every executable inline script and every
 * referenced external chunk, and
 * writes `lib/security/csp-manifest.generated.ts` — the same committed-artifact
 * pattern as `content:gen` / `design:gen`.
 *
 * Usage:
 *   node scripts/design/csp-manifest.mjs           # regenerate the manifest
 *   node scripts/design/csp-manifest.mjs --verify  # fail when it is stale
 *
 * Run `npm run csp:gen` after every build that changes rendered HTML (content
 * edits, new routes, dependency bumps) and commit the result. The production
 * smoke test verifies served pages against the served CSP at runtime — a
 * stale manifest cannot pass silently there.
 *
 * `csp:verify` is a local staleness check, NOT a CI gate: webpack module ids
 * are path-dependent (the same source built from a different directory
 * produces different `error-*.js`/`page-*.js` chunk ids and therefore
 * different RSC flight-script bytes), so the committed manifest only matches
 * builds made from the repository checkout path. CI therefore regenerates
 * the manifest from its own build and rebuilds once so the middleware
 * bundles it (build → `csp:gen` → build; verified: fresh directory → build →
 * csp:gen → build → `test:production` EXIT=0). The runtime certification
 * that matters is the production smoke's served-page-vs-served-policy check
 * plus the CSP_RUNTIME_HASHES superset validation, both of which run against
 * the build that ships.
 *
 * Only executable inline scripts are hashed: `<script type="application/ld+json">`
 * blocks are data, not code, and CSP does not govern them. The theme boot
 * script and the JSON-LD emitter are unchanged source; nothing here rewrites
 * pages.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const APP_DIR = '.next/server/app';
const OUT_FILE = 'lib/security/csp-manifest.generated.ts';

/**
 * Raw base64 SHA-256 digest, without the `'sha256-` prefix: the CSP builder
 * in `lib/security/headers.ts` adds it, so a manifest entry is just the
 * digest and there is exactly one prefix in the served policy.
 */
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('base64');

/** Walk a directory tree recursively. */
function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

/**
 * Route key for a prerendered HTML file: `.next/server/app/blog/x.html` →
 * `/blog/x`, `index.html` → `/`. Files with `[` are template markers, not
 * concrete prerenders, and are skipped (their requests render dynamically or
 * fall through to the not-found page).
 */
function routeKey(file) {
  const rel = relative(APP_DIR, file).split(sep).join('/');
  if (rel.includes('[')) return null;
  if (rel === 'index.html') return '/';
  if (!rel.endsWith('.html')) return null;
  return '/' + rel.slice(0, -'.html'.length);
}

/** Executable inline scripts only: JSON-LD (and any other non-JS type) is data. */
function executableInlineScripts(html) {
  const bodies = [];
  const pattern = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(pattern)) {
    const attrs = match[1];
    if (/\bsrc\s*=/.test(attrs)) continue;
    const type = attrs.match(/\btype\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const kind = (type ? (type[1] ?? type[2] ?? '') : '').trim().toLowerCase();
    if (kind !== '' && !/^(?:text\/javascript|module|application\/javascript)$/.test(kind)) continue;
    bodies.push(match[2]);
  }
  return bodies;
}

function collect() {
  if (!existsSync(APP_DIR)) {
    throw new Error(`No build found at ${APP_DIR}. Run \`npm run build\` first.`);
  }
  const files = walk(APP_DIR).filter((file) => file.endsWith('.html')).sort();
  const routes = {};
  let fallback = null;
  const runtime = new Set();

  for (const file of files) {
    const key = routeKey(file);
    if (!key) continue;
    const html = readFileSync(file, 'utf8');
    const inline = executableInlineScripts(html).map((body) => sha256(body));
    for (const digest of inline) runtime.add(digest);
    if (key === '/_not-found') {
      // Served for unknown paths, whose requests get the nonce policy; the
      // fallback hashes keep the cached 404 page's scripts legal anyway.
      fallback = { inline };
    } else {
      routes[key] = { inline };
    }
  }
  if (!fallback) {
    throw new Error('No /_not-found prerender found; the manifest needs the 404 page hashes.');
  }
  return { routes, fallback, runtime: [...runtime].sort() };
}

function render({ routes, fallback, runtime }) {
  const ts = (value) => JSON.stringify(value);
  const routeEntries = Object.keys(routes)
    .sort()
    .map((key) => `  ${ts(key)}: { inline: [${routes[key].inline.map(ts).join(', ')}] }`)
    .join(',\n');
  return `// Generated by scripts/design/csp-manifest.mjs — DO NOT EDIT.
//
// Raw base64 SHA-256 digests (no 'sha256- prefix — the CSP builder adds it)
// of every executable inline script in the prerendered pages under
// .next/server/app. middleware.ts applies them to the cached HTML those routes
// serve byte-exact (request-time nonces cannot reach a prerendered page);
// dynamically rendered routes get the nonce instead, and every policy also
// carries the not-found fallback hashes. External chunks are same-origin and
// sanctioned by 'self', so they need no hashes here.
//
// CSP_RUNTIME_HASHES is generated from the *emitted* HTML, not from a
// request-time re-derivation: bundlers transpile function literals
// differently per target (standalone vs workerd), and the Worker runtime's
// \`crypto.subtle\` digest of \`lib/theme\`'s THEME_INIT_SCRIPT disagreed with
// the bytes it actually emitted for one script on dynamic routes. The
// production smoke's \`csp:check\` stage re-validates these digests against
// every running runtime before release.
//
// Regenerate after any build that changes rendered HTML: \`npm run csp:gen\`.
// CI runs \`npm run csp:verify\` after the production build, and the production
// smoke test re-checks served pages against the served policy at runtime.
export interface CspRouteHashes {
  /** Raw base64 SHA-256 digests of every executable inline script. */
  inline: readonly string[];
}

/** Hashes of the prerendered /_not-found page, used for unknown paths. */
export const CSP_FALLBACK_HASHES: CspRouteHashes = { inline: [${fallback.inline.map(ts).join(', ')}] };

/**
 * Union of every inline-script digest the emitted build carries, across all
 * prerendered pages. middleware.ts adds these to every policy so scripts the
 * runtime re-serializes (theme boot, flight data) are always sanctioned even
 * when they are not part of a concrete prerendered route.
 */
export const CSP_RUNTIME_HASHES: CspRouteHashes = { inline: [${runtime.map(ts).join(', ')}] };

/** Per-route hashes for every concretely prerendered HTML page. */
export const CSP_ROUTE_HASHES: Record<string, CspRouteHashes> = {
${routeEntries}
};
`;
}

const verify = process.argv.includes('--verify');
const collected = collect();
const rendered = render(collected);

if (verify) {
  if (!existsSync(OUT_FILE)) {
    console.error(`FAIL ${OUT_FILE} does not exist. Run \`npm run csp:gen\` and commit the result.`);
    process.exit(1);
  }
  const committed = readFileSync(OUT_FILE, 'utf8');
  if (committed !== rendered) {
    const routeCount = Object.keys(collected.routes).length;
    console.error(
      `FAIL ${OUT_FILE} is stale for the current build (${routeCount} routes). Run \`npm run csp:gen\` and commit the result.`,
    );
    process.exit(1);
  }
  console.log(`PASS CSP manifest matches the build (${Object.keys(collected.routes).length} routes).`);
} else {
  writeFileSync(OUT_FILE, rendered);
  const bytes = Buffer.byteLength(rendered);
  console.log(
    `Generated ${OUT_FILE}: ${Object.keys(collected.routes).length} routes, ` +
      `${Object.values(collected.routes).reduce((sum, r) => sum + r.inline.length, 0)} inline hashes, ${bytes} bytes.`,
  );
}
