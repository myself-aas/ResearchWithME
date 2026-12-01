/** Reme v4 palette — brand tomato on ink and paper.
 *  Color literals for the system belong only here. The palette is the
 *  brand tomato family set (yellow is retired — no role may carry it):
 *    #C93D0C brand tomato (the favicon's deep tomato) · #FF3B30 tomato ·
 *    #FF9F0A orange · #1C1C1E ink · #F2F2F7 paper
 *  Every role maps onto one of these families in each mode; nothing else in
 *  the codebase carries a hex literal (enforced by scripts/design/lint.ts I5). */
export const color = {
  roles: {
    'bg-canvas': { light: '#F2F2F7', dark: '#1C1C1E' },
    'bg-surface': { light: '#F2F2F7', dark: '#1C1C1E' },
    // Primary action: the favicon's deep tomato fill in both modes, hosting
    // the paper label at 4.5:1 (WCAG AA). Hover/active lighten toward the
    // paper label; those are transient state fills gated at the 3:1 UI
    // threshold (scripts/design/system.ts), the base pair carries the AA
    // text gate. Ink/white fills and the retired yellow fill are gone.
    'bg-brand': { light: '#C93D0C', dark: '#C93D0C' },
    'text-ink': { light: '#1C1C1E', dark: '#F2F2F7' },
    'text-ink-secondary': { light: '#1C1C1E', dark: '#F2F2F7' },
    'text-disabled': { light: '#1C1C1E', dark: '#FF3B30' },
    // Highlight mark: orange hosts ink at 8.3:1 in light; in dark the mark
    // is the ink surface itself (paper ink on it is 15.3:1) — no warm fill
    // can clear the 7:1 ink-on-mark gate against the ink canvas.
    'bg-mark': { light: '#FF9F0A', dark: '#1C1C1E' },
    'text-on-primary': { light: '#F2F2F7', dark: '#F2F2F7' },
    'border-line': { light: '#1C1C1E', dark: '#F2F2F7' },
    'border-strong': { light: '#1C1C1E', dark: '#F2F2F7' },
    // Focus ring: ink in light (clears every state fill); tomato in dark —
    // the only family that clears 3:1 on both the ink canvas and the tomato
    // primary hover/active mixes.
    'focus-ring': { light: '#1C1C1E', dark: '#FF3B30' },
    // Status roles are icon accents on the chrome; the label text itself
    // stays on text-ink/text-on-primary (≥7:1). In light every accent that
    // clears even the 3:1 UI threshold on paper is ink or tomato, so the
    // status set is ink; dark carries the warm tomato family (yellow retired).
    'status-ok': { light: '#1C1C1E', dark: '#C93D0C' },
    'status-warn': { light: '#1C1C1E', dark: '#FF9F0A' },
    'status-error': { light: '#1C1C1E', dark: '#FF3B30' },
    'status-info': { light: '#1C1C1E', dark: '#F2F2F7' },
    // Chart series: light can only field tomato (3.2:1 on paper); dark
    // fields the warm tomato family (yellow retired).
    'series-1': { light: '#FF3B30', dark: '#FF3B30' },
    'series-2': { light: '#FF3B30', dark: '#FF9F0A' },
    'series-3': { light: '#FF3B30', dark: '#C93D0C' },
    'series-4': { light: '#FF3B30', dark: '#F2F2F7' },
  },
  states: { surfaceHover: 0.05, surfaceActive: 0.10, primaryHover: 0.14, primaryActive: 0.22, selected: 0.08 },
  pairs: [
    ...['text-ink', 'text-ink-secondary'].map(fg => ({ fg, bg: ['bg-canvas', 'bg-surface'], min: 7, kind: 'text' as const })),
    // The favicon's deep tomato hosts the paper label at 4.5:1 — WCAG AA,
    // the same gate the legacy tomato palette (docs/design/reme-v3-legacy.md)
    // and tokens/scripts/check-contrast.mjs apply to on-primary text.
    { fg: 'text-on-primary', bg: ['bg-brand'], min: 4.5, kind: 'text' as const },
    // Status colors are accent fills/icons, not body text — the 3:1 UI
    // threshold applies to the accent itself; label text rides on ink.
    ...['status-ok', 'status-warn', 'status-error', 'status-info'].map(fg => ({ fg, bg: ['bg-canvas', 'bg-surface'], min: 3, kind: 'ui' as const })),
    ...['border-strong', 'focus-ring', 'series-1', 'series-2', 'series-3', 'series-4'].map(fg => ({ fg, bg: ['bg-canvas', 'bg-surface'], min: 3, kind: 'ui' as const })),
  ],
  status: {
    verified: { token: 'status-ok', icon: 'check', labelKey: 'status.verified' },
    pending: { token: 'status-warn', icon: 'clock', labelKey: 'status.pending' },
    localLive: { token: 'status-info', icon: 'shield-check', labelKey: 'status.localLive' },
    unavailable: { token: 'status-error', icon: 'minus', labelKey: 'status.unavailable' },
  },
} as const;
