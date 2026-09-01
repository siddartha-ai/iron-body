import type { Config } from 'tailwindcss';

/**
 * PROJECT ATLAS — Tailwind theme.
 *
 * This encodes the LOCKED visual language (design-system source of truth):
 * dark luxury, warm-dark (never cold), #050505 near-black base, gunmetal /
 * graphite / dark-chrome material mid-tones, pure-white + soft-silver type,
 * warm gold (luxury/achievement) + surgically-used crimson (intensity).
 *
 * These tokens mirror the CSS custom properties defined in globals.css and the
 * canonical theme tokens in src/content/theme.ts — that file remains the single
 * source of truth for brand colors; the values here are kept in sync so utility
 * classes are available at authoring time.
 */
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Base — near-black, NOT pure #000 (preserve shadow depth).
        base: {
          DEFAULT: '#050505',
          raised: '#0a0a0b',
          sunken: '#020202',
        },
        // Material mid-tones (brushed metal / graphite / dark chrome).
        gunmetal: '#1c2024',
        graphite: '#2a2d31',
        chrome: '#3a3f45',
        // Typography.
        ink: {
          DEFAULT: '#f5f5f4', // pure-white-ish primary
          silver: '#c7c9cc', // soft silver secondary
          muted: '#8a8d92', // tertiary / captions
        },
        // Accents — warm gold + surgical crimson.
        gold: {
          DEFAULT: '#c9a24b',
          bright: '#e4c06a',
          deep: '#9a7a32',
        },
        crimson: {
          DEFAULT: '#8f2d2d',
          bright: '#b23a3a',
        },
      },
      fontFamily: {
        // Wired to next/font CSS variables (declared in the root layout later).
        display: ['var(--font-display)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      // Bespoke, heavy, weighted easing (vault/car-door feel). Referenced by
      // both CSS transitions and mirrored in the JS easing registry.
      transitionTimingFunction: {
        'atlas-in-out': 'cubic-bezier(0.76, 0, 0.24, 1)',
        'atlas-out': 'cubic-bezier(0.16, 1, 0.3, 1)',
        'atlas-settle': 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      transitionDuration: {
        cinematic: '1200ms',
      },
    },
  },
  plugins: [],
};

export default config;
