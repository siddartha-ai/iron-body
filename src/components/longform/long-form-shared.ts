import { useEffect, type CSSProperties, type RefObject } from 'react';

/**
 * Long-form presentation primitives (M7 — "the complete long-form experience").
 *
 * The M7 business content (the fifteen pillars, what's included, who it's for,
 * the two pricing tiers, the ebooks) is dense, structured prose — far more text
 * than the cinematic title cards the chapters were built around. Rather than
 * bolt a second layout system onto the film, these primitives let each block
 * render as a self-contained, on-brand PANEL that drops into an existing chapter
 * beat: the chapter's own rAF loop still owns timing (opacity / presence window /
 * parallax on the wrapping <section>), and the panel owns only its static markup.
 *
 * Two things live here so every panel shares them exactly:
 *
 *  1. `useOverflowScroll` — the ONLY new mechanism M7 introduces, and it is not a
 *     new scroll system. Dense panels can exceed a short viewport (fifteen pillars
 *     on a phone), so they need to scroll their own overflow. The codebase's
 *     sanctioned way to do that WITHOUT a second scroll engine is the Lenis
 *     `data-lenis-prevent` opt-out (already wired in globals.css:105 —
 *     `.lenis.lenis-smooth [data-lenis-prevent] { overscroll-behavior: contain }`),
 *     exactly as `conversion-surface.tsx` scrolls its own dialog overflow. But
 *     applying that attribute unconditionally would TRAP the desktop wheel over a
 *     panel whose content already fits (Lenis would ignore the wheel and the page
 *     couldn't advance). So this hook toggles the attribute based on ACTUAL
 *     overflow: present only when `scrollHeight > clientHeight` (mobile / short
 *     viewports → native inner scroll, overscroll contained), absent otherwise
 *     (desktop → the wheel falls straight through to Lenis and the film scrolls,
 *     the cinematic default). `visibility:hidden` ancestors still report layout,
 *     so the measurement is valid even while the beat is faded out.
 *
 *  2. Shared token styles — eyebrow / headline / lede / the capped scroll region —
 *     so panels stay in the LOCKED visual language (near-black film, gold hairline
 *     accents, editorial serif headline, silver body) and never re-invent spacing
 *     or type. No new palette, no new font, no new component chrome.
 */

/**
 * Toggle `data-lenis-prevent` on `ref` based on whether it actually overflows, so
 * a dense panel scrolls its own content on small viewports while never eating the
 * desktop wheel when it fits. Re-measures on mount, on element resize, and on
 * window resize. Pure enhancement: removes/adds only that one attribute.
 */
export function useOverflowScroll<T extends HTMLElement>(ref: RefObject<T | null>): void {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const sync = () => {
      // +1 guards sub-pixel rounding so a perfectly-fitting panel never latches on.
      const overflowing = el.scrollHeight > el.clientHeight + 1;
      if (overflowing) el.setAttribute('data-lenis-prevent', '');
      else el.removeAttribute('data-lenis-prevent');
    };

    sync();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    window.addEventListener('resize', sync, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, [ref]);
}

/* ----------------------------------------------------------------------------- *
 * Shared token styles (LOCKED palette + type; mirror the chapter idiom).
 * ----------------------------------------------------------------------------- */

/** Tracked-caps gold eyebrow above a panel headline (matches the chapters' eyebrow). */
export const lfEyebrowStyle: CSSProperties = {
  display: 'block',
  margin: 0,
  fontFamily: 'var(--font-sans)',
  fontSize: 'clamp(0.66rem, 1.1vw, 0.76rem)',
  letterSpacing: '0.32em',
  textTransform: 'uppercase',
  color: 'var(--color-gold)',
  textShadow: '0 1px 18px rgba(0,0,0,0.5)',
};

/** Editorial serif panel headline (a touch smaller than a hero title card). */
export const lfHeadlineStyle: CSSProperties = {
  margin: '0.9rem 0 0',
  fontFamily: 'var(--font-display)',
  fontWeight: 400,
  lineHeight: 1.12,
  fontSize: 'clamp(1.7rem, 4vw, 3rem)',
  color: 'var(--color-ink)',
  textShadow: '0 2px 40px rgba(0,0,0,0.55)',
};

/** Supporting lede beneath a panel headline. */
export const lfLedeStyle: CSSProperties = {
  margin: '1.1rem auto 0',
  maxWidth: '54ch',
  fontFamily: 'var(--font-sans)',
  fontSize: 'clamp(0.95rem, 1.5vw, 1.12rem)',
  lineHeight: 1.6,
  color: 'var(--color-ink-silver)',
  textShadow: '0 1px 22px rgba(0,0,0,0.5)',
};

/**
 * The capped, self-scrolling region used by the DENSE panels (pillars, included,
 * pricing, ebooks). Height is capped below the viewport so the wrapping section
 * always keeps top/bottom page-scroll bands (≈13vh each) — a visitor can advance
 * the film from those bands even when the panel is scrolling its own overflow.
 * `pointerEvents:auto` lets it receive touch/scroll and lets pricing CTAs be
 * clicked; it does NOT block the wheel from reaching Lenis (only `data-lenis-prevent`
 * does, and that is added by `useOverflowScroll` solely when the panel overflows).
 */
export const lfScrollRegionStyle: CSSProperties = {
  width: '100%',
  maxWidth: 'min(72rem, 94vw)',
  maxHeight: 'min(74vh, 58rem)',
  overflowY: 'auto',
  overflowX: 'hidden',
  overscrollBehavior: 'contain',
  pointerEvents: 'auto',
  WebkitOverflowScrolling: 'touch',
  scrollbarWidth: 'thin',
  scrollbarColor: 'rgba(201,162,75,0.4) transparent',
  paddingInline: 'clamp(0.25rem, 1vw, 1rem)',
  paddingBlock: '0.5rem',
  textAlign: 'left',
};

/** Centered header block (eyebrow + headline + lede) shared by every panel. */
export const lfHeaderBlockStyle: CSSProperties = {
  textAlign: 'center',
  maxWidth: '60ch',
  marginInline: 'auto',
};
