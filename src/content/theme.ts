import { toCssCubicBezier } from '@/story/easing';

/**
 * Brand theme tokens (architecture §10 — "single source of truth for palette").
 *
 * This is the canonical home of the LOCKED visual language. Handing over brand
 * colors re-skins the entire site from here. The Tailwind config mirrors these
 * values for authoring-time utility classes; if the two ever diverge, THIS file
 * wins. Colors are authored as hex for handoff clarity; the 3D systems convert
 * to linear space at the boundary.
 */

export const theme = {
  color: {
    // Base — near-black, NOT pure #000 (preserve shadow depth).
    baseBg: '#050505',
    baseRaised: '#0a0a0b',
    baseSunken: '#020202',
    // Material mid-tones (brushed metal / graphite / dark chrome).
    gunmetal: '#1c2024',
    graphite: '#2a2d31',
    chrome: '#3a3f45',
    // Typography.
    inkPrimary: '#f5f5f4',
    inkSilver: '#c7c9cc',
    inkMuted: '#8a8d92',
    // Accents — warm gold (luxury/achievement) + surgical crimson (intensity).
    gold: '#c9a24b',
    goldBright: '#e4c06a',
    goldDeep: '#9a7a32',
    crimson: '#8f2d2d',
    crimsonBright: '#b23a3a',
  },
  font: {
    // Wired to next/font CSS variables declared in the root layout.
    display: 'var(--font-display)',
    sans: 'var(--font-sans)',
  },
  easing: {
    // Derived from the ONE easing registry (M5 Ch3) — the control points live in
    // src/story/easing.ts and nowhere else. These strings are byte-identical to
    // the `--ease-*` custom properties mirrored in globals.css (pinned by smoke).
    inOut: toCssCubicBezier('atlasInOut'),
    out: toCssCubicBezier('atlasOut'),
    settle: toCssCubicBezier('atlasSettle'),
  },
} as const;

export type Theme = typeof theme;
