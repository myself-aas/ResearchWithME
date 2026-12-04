import { describe, expect, it } from 'vitest';
import {
  applyDocumentTheme,
  normalizeThemePreference,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
} from '@/lib/theme';
import { CSP_RUNTIME_HASHES } from '@/lib/security/csp-manifest.generated';
import type { ThemePreference } from '@/lib/theme';

/**
 * The pre-paint boot script is a string literal so its bytes (and therefore
 * its CSP hash) are identical on every bundler target. These tests execute
 * the real script against a fake DOM and compare every observable outcome
 * with the pure functions the hydrated controls use — the two cannot drift
 * silently.
 */

interface FakeToggle {
  name: string;
  force: boolean;
}

function createFakeDom(stored: string | null, options: { matchMedia?: boolean; throwsOnGet?: boolean } = {}) {
  const toggles: FakeToggle[] = [];
  const classState: Record<string, boolean> = {};
  const doc = {
    documentElement: {
      dataset: {} as Record<string, string>,
      classList: {
        toggle(name: string, force?: boolean) {
          const effective = !!force;
          classState[name] = effective;
          toggles.push({ name, force: effective });
          return effective;
        },
        contains: (name: string) => !!classState[name],
      },
    },
  };
  const listeners: Record<string, ((event: unknown) => void)[]> = {};
  const win = {
    localStorage: {
      getItem(key: string) {
        if (options.throwsOnGet) throw new Error('storage blocked');
        return key === THEME_STORAGE_KEY ? stored : null;
      },
    },
    matchMedia: options.matchMedia === undefined
      ? undefined
      : () => ({ matches: options.matchMedia, addEventListener: () => {} }),
    addEventListener(name: string, handler: (event: unknown) => void) {
      (listeners[name] ??= []).push(handler);
    },
  };
  return { doc, win, toggles, classState, listeners };
}

function runBootScript(fake: ReturnType<typeof createFakeDom>) {
  // The script references bare `window`/`document`; inject them as parameters.
  new Function('window', 'document', THEME_INIT_SCRIPT)(fake.win, fake.doc);
  return fake;
}

function runApply(preference: ThemePreference, prefersDark: boolean) {
  const fake = createFakeDom(null, { matchMedia: prefersDark });
  // applyDocumentTheme reads the real `document` global; point it at the fake.
  const previous = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = fake.doc;
  try {
    applyDocumentTheme(preference, prefersDark);
  } finally {
    if (previous === undefined) delete (globalThis as { document?: unknown }).document;
    else (globalThis as { document?: unknown }).document = previous;
  }
  return fake;
}

const preferences: [ThemePreference, boolean][] = [
  ['light', false],
  ['light', true],
  ['dark', false],
  ['dark', true],
  ['system', false],
  ['system', true],
];

describe('theme boot script ↔ pure functions equivalence', () => {
  it.each(preferences)('matches applyDocumentTheme(%s, prefersDark=%s)', (preference, prefersDark) => {
    const stored = preference === 'system' ? null : preference;
    const boot = runBootScript(createFakeDom(stored, { matchMedia: prefersDark }));
    const applied = runApply(preference, prefersDark);
    // The boot script additionally flags `js=true` for the boot-script tests;
    // that flag is its own contract and is asserted separately below.
    expect({ ...boot.doc.documentElement.dataset, js: undefined })
      .toEqual({ ...applied.doc.documentElement.dataset, js: undefined });
    expect(boot.toggles).toEqual(applied.toggles);
    expect(boot.doc.documentElement.dataset.js).toBe('true');
  });

  it('falls back to system when localStorage throws (private mode, blocked storage)', () => {
    const boot = runBootScript(createFakeDom('dark', { throwsOnGet: true, matchMedia: true }));
    const applied = runApply('system', true);
    expect(boot.doc.documentElement.dataset.theme).toBe('reme-dark');
    expect(boot.toggles).toEqual(applied.toggles);
  });

  it('treats an invalid stored preference as system', () => {
    const boot = runBootScript(createFakeDom('banana', { matchMedia: false }));
    const applied = runApply('system', false);
    expect(boot.doc.documentElement.dataset.theme).toBe('reme-light');
    expect(boot.toggles).toEqual(applied.toggles);
    expect(normalizeThemePreference('banana')).toBe('system');
  });

  it('updates on rwm-theme-change exactly like the pure functions', () => {
    const boot = runBootScript(createFakeDom(null, { matchMedia: false }));
    const change = boot.listeners['rwm-theme-change']?.[0];
    expect(change).toBeTypeOf('function');
    change?.({ detail: 'dark' });
    expect(boot.doc.documentElement.dataset.theme).toBe('reme-dark');
    const applied = runApply('dark', false);
    // The boot script toggled once at first paint (system/light) plus twice
    // per update; compare the toggle sequence of the update itself.
    expect(boot.toggles.slice(-applied.toggles.length)).toEqual(applied.toggles);
    // A garbage event detail must normalize back to system (light here),
    // re-applying with fresh toggle calls.
    change?.({ detail: 'garbage' });
    expect(boot.doc.documentElement.dataset.theme).toBe('reme-light');
    // After the garbage event the boot script sits on the system preference
    // (light here) — exactly the state applyDocumentTheme('system', false)
    // produces, class toggles included.
    const garbageApplied = runApply('system', false);
    expect(boot.toggles.slice(-garbageApplied.toggles.length)).toEqual(garbageApplied.toggles);
  });

  it('updates on storage events for the theme key and for cleared storage', () => {
    const boot = runBootScript(createFakeDom(null, { matchMedia: true }));
    const storage = boot.listeners['storage']?.[0];
    expect(storage).toBeTypeOf('function');
    storage?.({ key: THEME_STORAGE_KEY, newValue: 'light' });
    expect(boot.doc.documentElement.dataset.theme).toBe('reme-light');
    storage?.({ key: 'other-key', newValue: 'dark' });
    expect(boot.doc.documentElement.dataset.theme).toBe('reme-light');
    storage?.({ key: null, newValue: null });
    expect(boot.doc.documentElement.dataset.theme).toBe('reme-dark');
  });

  it('works without matchMedia (legacy engines)', () => {
    const boot = runBootScript(createFakeDom('dark', {}));
    expect(boot.doc.documentElement.dataset.theme).toBe('reme-dark');
    const systemBoot = runBootScript(createFakeDom(null, {}));
    expect(systemBoot.doc.documentElement.dataset.theme).toBe('reme-light');
  });

  it('is a stable literal whose digest is in the committed runtime table', async () => {
    // No function serialization: the script must not depend on how a bundler
    // transpiles code, or its CSP hash would differ per runtime target. The
    // CSP uses the committed CSP_RUNTIME_HASHES table (generated from the
    // emitted HTML), never a request-time re-derivation.
    expect(THEME_INIT_SCRIPT).not.toContain('function normalizeThemePreference');
    expect(THEME_INIT_SCRIPT).toContain(`"${THEME_STORAGE_KEY}"`);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(THEME_INIT_SCRIPT));
    const expected = btoa(String.fromCharCode(...new Uint8Array(digest)));
    // When a bundler preserves the literal (the standalone target), the
    // source digest and the committed table agree. If a target ever
    // re-serializes the script, `csp:check` fails against the served page —
    // which is the assertion that matters, not this one.
    expect(CSP_RUNTIME_HASHES.inline).toContain(expected);
  });
});
