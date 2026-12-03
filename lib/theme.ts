export type ThemePreference = 'light' | 'dark' | 'system';
export const THEME_STORAGE_KEY = 'rwm-theme';

// Keep these pure and closure-free: the hydrated controls and the pre-paint
// boot script must not drift. The drift guard is behavioral — see
// test/theme-boot-script.test.ts, which executes the real boot script against
// a fake DOM and compares every outcome with these functions.
export function normalizeThemePreference(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

function resolveEffectiveTheme(pref: ThemePreference, prefersDark: boolean): 'light' | 'dark' {
  return pref === 'system' ? (prefersDark ? 'dark' : 'light') : pref;
}

export function applyDocumentTheme(preference: ThemePreference, prefersDark: boolean): 'light' | 'dark' {
  const effective = resolveEffectiveTheme(preference, prefersDark);
  document.documentElement.dataset.theme = effective === 'dark' ? 'reme-dark' : 'reme-light';
  document.documentElement.classList.toggle('dark', effective === 'dark');
  document.documentElement.classList.toggle('light', preference === 'light');
  return effective;
}

/**
 * The pre-paint theme boot script.
 *
 * Deliberately a plain string literal, NOT a serialization of the functions
 * above (`fn.toString()`): bundlers transpile function sources differently
 * per target — the standalone bundle kept this literal intact while the
 * workerd bundle re-serialized it through `Function.prototype.toString` —
 * and the strict CSP hashes these exact bytes (`middleware.ts` +
 * `scripts/design/csp-manifest.mjs`). A literal is transpilation-proof, so
 * one digest is correct on every runtime. The behavioral equivalence test
 * keeps it honest against the functions it mirrors; the only interpolated
 * value is the storage key constant.
 *
 * Its CSP hash is NOT derived here: request-time re-derivation disagreed
 * with the emitted bytes on the Worker runtime, and webpack module ids are
 * nondeterministic across clean checkouts, so even a deterministic
 * re-derivation would stale the committed manifest on every rebuild. The
 * committed `CSP_RUNTIME_HASHES` table (generated from the *emitted* HTML by
 * `npm run csp:gen`) is the single source of truth, re-validated against
 * every running runtime by the production smoke's `csp:check` stage.
 */
export const THEME_INIT_SCRIPT = `(function(){` +
  `document.documentElement.dataset.js='true';` +
  `var normalize=function(v){return v==='light'||v==='dark'?v:'system';};` +
  `var resolve=function(pref,dark){return pref==='system'?(dark?'dark':'light'):pref;};` +
  `var p='system';` +
  `try{p=normalize(window.localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}));}catch(e){}` +
  `var q=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)');` +
  `function update(){` +
    `var e=resolve(p,!!(q&&q.matches));` +
    `document.documentElement.dataset.theme=e==='dark'?'reme-dark':'reme-light';` +
    `document.documentElement.classList.toggle('dark',e==='dark');` +
    `document.documentElement.classList.toggle('light',p==='light');` +
  `}` +
  `update();` +
  `if(q&&q.addEventListener)q.addEventListener('change',update);` +
  `window.addEventListener('rwm-theme-change',function(e){p=normalize(e.detail);update();});` +
  `window.addEventListener('storage',function(e){if(e.key===${JSON.stringify(THEME_STORAGE_KEY)}||e.key===null){p=normalize(e.newValue);update();}});` +
  `})();`;
