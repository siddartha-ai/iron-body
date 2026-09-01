'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useConversionStore } from '@/stores/conversion-store';
import { useAppStore } from '@/stores/app-store';
import { headerForIntent } from '@/components/conversion/conversion-intent-copy';
import { ConversionApplyForm } from '@/components/conversion/conversion-apply-form';
import { ConversionLeadForm } from '@/components/conversion/conversion-lead-form';
import { ConversionInfoPanel } from '@/components/conversion/conversion-info-panel';

/**
 * ConversionSurface (roadmap §M4 — "Conversion System", chunk 2: the surface SHELL).
 *
 * The single, accessible, on-brand overlay that every conversion entry point opens
 * through `useConversionStore`. It is the frame the later M4 chunks fill: the
 * application form (chunk 3), the lead-capture email path (chunk 4), and the
 * rational-brain program/process/pricing surface (chunk 6) all mount into the body
 * region below the header. This chunk builds ONLY that frame — header + dismissible,
 * focus-managed dialog — and deliberately renders no form fields yet.
 *
 * It answers the Awwwards review §3 headline flaw (a single end-of-film CTA) by
 * giving intent a real place to land the instant it is expressed, and it is wired to
 * the M1 conversion primitive's existing seam: the "Begin" pill dispatches a `window`
 * `'atlas:begin'` event, which this surface listens for and routes to
 * `openConversion('apply')`. Nothing else about the primitive changes.
 *
 * Design constraints honoured:
 *  - VISUAL LANGUAGE: dark-luxury tokens only (raised near-black panel, faint gold
 *    hairline, editorial serif title, silver body), heavy custom easing — no new
 *    palette, no new type.
 *  - SCROLL: it never creates a second scroll system. The film keeps scrolling under
 *    Lenis; the surface simply exempts itself from Lenis via the engine's own
 *    `data-lenis-prevent` opt-out (already wired in globals.css) and scrolls its own
 *    overflow natively. No body-scroll-lock (that would fight Lenis), no engine edit.
 *  - MOTION: enter/exit fade+lift, but gated on `useAppStore.reducedMotion` (and the
 *    global reduced-motion media query zeroes it at the CSS layer too) so the calm
 *    variant is an instant, non-animated open/close.
 *  - ACCESSIBILITY: role="dialog" + aria-modal, labelled by the title and described
 *    by the intro, a self-contained focus trap (no such util exists in the repo),
 *    focus restore to the opener on close, Escape-to-close, and a labelled close
 *    control. It mounts only while open, so it adds nothing to the tab order at rest.
 */

// Enter/exit fade duration. Mirrors the token easing; skipped under reduced motion.
const FADE_MS = 420;

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ConversionSurface() {
  const open = useConversionStore((s) => s.open);
  const intent = useConversionStore((s) => s.intent);
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  // `mounted` keeps the node in the DOM through the exit fade; `shown` drives the
  // opacity/transform latch (flipped a frame after mount so the transition runs).
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  const close = () => useConversionStore.getState().closeConversion();

  // --- Conversion entry-point seams (window events → store intents). ------------
  // `atlas:begin` (the locked ConversionCTA "Begin" pill's existing placeholder
  // event) opens the high-intent application flow. `atlas:lead` is the parallel,
  // isolated seam for the low-commitment lead-capture path (chunk 4): it opens the
  // surface with the 'email' intent. It has NO visible trigger yet — the multi-moment
  // lead CTAs are chunk 5 — but wiring the seam now makes the lead flow openable and
  // testable (dispatch `atlas:lead`) and gives chunk 5 a documented attach point,
  // exactly mirroring how `atlas:begin` was introduced ahead of its callers.
  useEffect(() => {
    const onBegin = () => useConversionStore.getState().openConversion('apply');
    const onLead = () => useConversionStore.getState().openConversion('email');
    window.addEventListener('atlas:begin', onBegin);
    window.addEventListener('atlas:lead', onLead);
    return () => {
      window.removeEventListener('atlas:begin', onBegin);
      window.removeEventListener('atlas:lead', onLead);
    };
  }, []);

  // --- Mount + visibility latches, driven by the store's `open`. ----------------
  useEffect(() => {
    if (open) {
      setMounted(true);
      const raf = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(raf);
    }
    setShown(false);
    if (reducedMotion) {
      setMounted(false);
      return;
    }
    const t = window.setTimeout(() => setMounted(false), FADE_MS);
    return () => window.clearTimeout(t);
  }, [open, reducedMotion]);

  // --- Focus management + key handling, active only while open + mounted. -------
  useEffect(() => {
    if (!open || !mounted) return;

    // Remember the opener, then move focus into the dialog on the next frame.
    restoreFocusRef.current = (document.activeElement as HTMLElement | null) ?? null;
    const raf = requestAnimationFrame(() => panelRef.current?.focus());

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== 'Tab') return;

      const panel = panelRef.current;
      if (!panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null,
      );
      // With no focusable children yet (shell has only the close button, but guard
      // anyway), keep focus pinned to the panel so Tab can never escape to the film.
      if (items.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }

      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKeyDown, true);
      // Restore focus to whatever opened the surface (the CTA/express affordance).
      restoreFocusRef.current?.focus?.();
    };
  }, [open, mounted]);

  if (!mounted) return null;

  const header = headerForIntent(intent);
  // The high-intent application / consultation flow (chunk 3) fills the body for
  // apply/consult; the low-commitment lead-capture flow (chunk 4) fills it for the
  // 'email' intent; the rational-brain info surface (chunk 6) fills it for the 'info'
  // intent, rendering the existing process / programs / investment note. `fillsBody`
  // selects the wider body layout for any intent whose body is real content rather
  // than the shell's centred keyline placeholder.
  const isApplication = intent === 'apply' || intent === 'consult';
  const isLeadCapture = intent === 'email';
  const isInfo = intent === 'info';
  const fillsBody = isApplication || isLeadCapture || isInfo;
  const motion = reducedMotion
    ? 'none'
    : `opacity ${FADE_MS}ms var(--ease-out), transform ${FADE_MS}ms var(--ease-settle), backdrop-filter ${FADE_MS}ms var(--ease-out)`;

  return (
    <div
      data-lenis-prevent
      aria-hidden={!open}
      onClick={close}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'clamp(1rem, 4vw, 3rem)',
        background: 'radial-gradient(120% 120% at 50% 30%, rgba(20,10,4,0.55), rgba(2,2,3,0.86))',
        backdropFilter: shown ? 'blur(10px)' : 'blur(0px)',
        WebkitBackdropFilter: shown ? 'blur(10px)' : 'blur(0px)',
        opacity: shown ? 1 : 0,
        transition: motion,
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="conversion-surface-title"
        aria-describedby="conversion-surface-intro"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: 'min(38rem, 100%)',
          maxHeight: 'min(90vh, 46rem)',
          overflowY: 'auto',
          background:
            'linear-gradient(180deg, var(--color-base-raised) 0%, var(--color-base-sunken) 100%)',
          border: '1px solid rgba(201,162,75,0.28)',
          borderRadius: '14px',
          boxShadow: '0 40px 120px rgba(0,0,0,0.62), inset 0 1px 0 rgba(255,255,255,0.03)',
          padding: 'clamp(1.9rem, 4.5vw, 3.4rem)',
          transform: shown ? 'translateY(0) scale(1)' : 'translateY(14px) scale(0.985)',
          transition: motion,
          outline: 'none',
        }}
      >
        <button type="button" onClick={close} aria-label="Close" style={closeButtonStyle}>
          <span aria-hidden style={closeGlyphStyle(0)} />
          <span aria-hidden style={closeGlyphStyle(1)} />
        </button>

        <span style={eyebrowStyle}>{header.eyebrow}</span>
        <h2 id="conversion-surface-title" style={titleStyle}>
          {header.title}
        </h2>
        <p id="conversion-surface-intro" style={introStyle}>
          {header.intro}
        </p>

        {/* Body region — the mount point for the application form (chunk 3), the
            lead-capture email path (chunk 4), and the rational-brain info surface
            (chunk 6). The high-intent application / consultation flow renders for
            apply/consult; the low-commitment lead-capture form renders for the 'email'
            intent; the read-only info panel (process / programs / investment note)
            renders for the 'info' intent — each mounting only for its own intent(s),
            so the flows stay cleanly separate. The keyline placeholder remains only as
            the guarded fallback should no intent match. */}
        <div data-conversion-body style={fillsBody ? bodyFormStyle : bodyStyle}>
          {isApplication ? (
            <ConversionApplyForm />
          ) : isLeadCapture ? (
            <ConversionLeadForm />
          ) : isInfo ? (
            <ConversionInfoPanel />
          ) : (
            <span aria-hidden style={keylineStyle} />
          )}
        </div>
      </div>
    </div>
  );
}

const closeButtonStyle: CSSProperties = {
  position: 'absolute',
  top: '1.25rem',
  right: '1.25rem',
  width: '2.25rem',
  height: '2.25rem',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  appearance: 'none',
  background: 'transparent',
  border: '1px solid rgba(201,162,75,0.22)',
  borderRadius: '999px',
  cursor: 'pointer',
  color: 'var(--color-ink-silver)',
};

const closeGlyphStyle = (rotation: number): CSSProperties => ({
  position: 'absolute',
  width: '0.95rem',
  height: '1px',
  background: 'currentColor',
  transform: `rotate(${rotation === 0 ? 45 : -45}deg)`,
});

const eyebrowStyle: CSSProperties = {
  display: 'block',
  fontFamily: 'var(--font-sans)',
  fontSize: '0.72rem',
  letterSpacing: '0.28em',
  textTransform: 'uppercase',
  color: 'var(--color-gold)',
  marginBottom: '1rem',
};

const titleStyle: CSSProperties = {
  fontFamily: 'var(--font-display)',
  fontSize: 'clamp(1.7rem, 4.5vw, 2.5rem)',
  lineHeight: 1.1,
  fontWeight: 400,
  color: 'var(--color-ink)',
  margin: 0,
};

const introStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '1rem',
  lineHeight: 1.65,
  color: 'var(--color-ink-silver)',
  margin: '1.1rem 0 0',
  maxWidth: '34ch',
};

const bodyStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 'clamp(6rem, 18vh, 9rem)',
  marginTop: 'clamp(1.8rem, 4vw, 2.6rem)',
};

// A body form (application or lead capture) fills the width, so it drops the
// placeholder's centering and min-height and keeps only the shared top margin.
const bodyFormStyle: CSSProperties = {
  marginTop: 'clamp(1.8rem, 4vw, 2.6rem)',
};

const keylineStyle: CSSProperties = {
  display: 'block',
  width: '3.5rem',
  height: '1px',
  background: 'linear-gradient(90deg, transparent, rgba(201,162,75,0.65), transparent)',
};
