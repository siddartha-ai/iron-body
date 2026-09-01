'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { useScrollStore } from '@/stores/scroll-store';
import { useAppStore } from '@/stores/app-store';
import { useInputStore } from '@/stores/input-store';
import {
  focusPullIn,
  presenceWindow,
  typographyParallax,
  TYPO_DEPTH_CHAPTER,
  type RevealParams,
} from '@/lib/reveal';
import { narrative } from '@/content/narrative';

/**
 * DecisionChapter (Ch5 — "Decision"; roadmap §M3 — "direct-gaze close, calm,
 * single confident CTA; bookend the Ch1 motifs"; architecture §6 — "Ch5 decision |
 * real-time 2.5D | direct-gaze"; the storyboard's DECISION_REST held final frame).
 *
 * The address, and the close. The whole film narrows to one quiet, direct moment
 * and comes to rest on a single ask. This is the DOM content that rides ABOVE the
 * settling film across the Decision range — the last thing the visitor reads.
 *
 * Three beats, sequenced across the chapter and read from the M3 content layer
 * (`narrative.decision`), each a deliberately different shape so the close doesn't
 * fatigue into a fourth identical title card:
 *   1. THE TURN     — the gaze turns to the visitor: eyebrow + the direct-address
 *      line. Bookends the Arrival, where the COACH emerged from the dark; now it
 *      is the visitor who is asked to step forward. Second person.
 *   2. THE RECKONING — one still line that names back the journey just travelled
 *      (the work = Discipline, the cost = the struggle beat, the result =
 *      Transformation) and lands the single missing piece: "you".
 *   3. THE ASK       — the one confident conversion ask, presented as the WORD
 *      (`decision.cta`), with a quiet reassurance beneath (`decision.reassure` —
 *      scarcity as standard, not pressure).
 *
 * THE ASK and the persistent CTA primitive (roadmap §M3 note; storyboard doc —
 * "bookends the persistent CTA primitive; the conversion FLOW itself is M4"):
 * this chapter presents the ask as TYPE inside the pointer-transparent narrative
 * band, so it ELEVATES the ever-present `ConversionCTA` ("Begin") primitive at the
 * emotional climax WITHOUT competing with it as a second, rival control. The word
 * is M3; wiring an application/booking flow is explicitly M4, so nothing here is
 * interactive and the locked primitive is untouched.
 *
 * Conventions matched (HeroType / DisciplineChapter / TransformationChapter /
 * LegacyChapter):
 *  - One rAF loop reads the scroll context + app flags via getState() and writes
 *    styles straight to refs — never React state per frame. This chapter has no
 *    goal-conditioning (the ask is universal), so it never re-renders at all.
 *  - Fixed, pointer-transparent, layered by z-index over the canvas (narrative
 *    band, z 15 — the same band the hero/other-chapter type occupies; none coexist
 *    since their chapter ranges never overlap). The persistent CTA primitive sits
 *    above it (z 25) and remains the only actionable affordance.
 *  - Self-gates on `introComplete`, and only animates while Decision is the active
 *    chapter — so it stays dark everywhere else.
 *  - Honors reduced motion: `focusPullIn` collapses to a plain scroll-tied fade
 *    (no blur/scale/tracking); the presence envelope is an opacity-only crossfade.
 *
 * Timing is authored in chapter-LOCAL 0..1 space and driven by the store's
 * `chapterLocalProgress` + `activeChapter === 'decision'` (the pattern the user
 * confirmed on Ch3/Ch4), so it is inherently drift-proof. THE KEY STRUCTURAL
 * DIFFERENCE from every earlier chapter: Decision is the FINAL chapter — there is
 * nothing above it and `resolveChapter` reports localProgress = 1 at the very end
 * of the timeline — so THE ASK rises and then HOLDS to lp = 1 (no fall window)
 * rather than fading out for a seam handoff. It is the resting frame of the film.
 * THE TURN still stays faded at lp ≈ 0 for a clean seam FROM Legacy.
 */

const D = narrative.decision;

/**
 * Per-beat presence envelopes, chapter-LOCAL 0..1 (0 turn, 1 reckoning, 2 ask).
 * THE ASK's fall is [1, 1] → `presenceWindow` keeps it fully present through the
 * hold (outStart ≥ 1 zeroes the fall term), so it lands and STAYS on the final
 * frame. Every earlier beat clears before the next rises (fall[end] < nextrise).
 */
const TURN = { rise: [0.06, 0.2] as const, fall: [0.34, 0.46] as const };
const RECKONING = { rise: [0.44, 0.56] as const, fall: [0.66, 0.76] as const };
const ASK = { rise: [0.78, 0.9] as const, fall: [1, 1] as const };
const SECTIONS = [TURN, RECKONING, ASK] as const;

/** Focus-pull windows within each beat (all resolve before lp = 1, then hold). */
const TURN_IN = TURN.rise; // [0.06, 0.2]
const RECKONING_IN = RECKONING.rise; // [0.44, 0.56]
const ASK_CTA_IN = [0.79, 0.9] as const;
const ASK_REASSURE_IN = [0.86, 0.97] as const;

/**
 * Apply a focus-pull result straight to an element's style. `baseTracking`
 * undefined → don't touch letter-spacing (prose blocks); a number → tracked lines
 * settle from `base + extra` to `base`. (Same helper shape as LegacyChapter.)
 */
function reveal(el: HTMLElement | null | undefined, r: RevealParams, baseTracking?: number): void {
  if (!el) return;
  el.style.filter = r.blurPx > 0.01 ? `blur(${r.blurPx.toFixed(2)}px)` : 'none';
  el.style.transform = `scale(${r.scale.toFixed(4)})`;
  if (baseTracking !== undefined) {
    el.style.letterSpacing = `${(baseTracking + r.letterSpacingEm).toFixed(4)}em`;
  }
}

export function DecisionChapter() {
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const turnRef = useRef<HTMLHeadingElement | null>(null);
  const reckoningRef = useRef<HTMLParagraphElement | null>(null);
  const ctaRef = useRef<HTMLParagraphElement | null>(null);
  const reassureRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const { activeChapter, chapterLocalProgress } = useScrollStore.getState();
      const { introComplete, reducedMotion } = useAppStore.getState();

      // Only alive while Decision is the active chapter and the intro is done.
      const active = introComplete && activeChapter === 'decision';
      const lp = chapterLocalProgress;
      // One shallow parallax offset shared by the whole title band (moves as a plane).
      // On the held final frame this is the only life left in the type — a breath of
      // depth behind the ask, never a fly-in; zeroed under reduced motion.
      const look = useInputStore.getState().look;
      const par = typographyParallax(look, TYPO_DEPTH_CHAPTER, { reducedMotion });
      const bandTransform = `translate3d(${par.x.toFixed(2)}px, ${par.y.toFixed(2)}px, 0)`;

      // Master fade per beat (rises in, holds; THE ASK holds all the way to 1).
      for (let i = 0; i < SECTIONS.length; i++) {
        const section = sectionRefs.current[i];
        if (!section) continue;
        if (!active) {
          section.style.opacity = '0';
          section.style.visibility = 'hidden';
          continue;
        }
        const w = SECTIONS[i]!;
        const envelope = presenceWindow(lp, w.rise[0], w.rise[1], w.fall[0], w.fall[1]);
        section.style.opacity = envelope.toFixed(3);
        // Keep an invisible beat out of the a11y/hit path entirely.
        section.style.visibility = envelope < 0.001 ? 'hidden' : 'visible';
        section.style.transform = bandTransform;
      }

      if (!active) {
        raf = requestAnimationFrame(render);
        return;
      }

      // 1. THE TURN — the address turns to the visitor.
      reveal(
        turnRef.current,
        focusPullIn(lp, TURN_IN[0], TURN_IN[1], {
          maxBlur: 16,
          maxTracking: 0.2,
          fromScale: 1.05,
          reducedMotion,
        }),
        0,
      );

      // 2. THE RECKONING — the journey named back, and the one thing missing.
      reveal(
        reckoningRef.current,
        focusPullIn(lp, RECKONING_IN[0], RECKONING_IN[1], {
          maxBlur: 12,
          maxTracking: 0.14,
          fromScale: 1.03,
          reducedMotion,
        }),
        0,
      );

      // 3. THE ASK — the confident word, then the quiet reassurance; both resolve
      //    before lp = 1 and HOLD on the film's final frame.
      reveal(
        ctaRef.current,
        focusPullIn(lp, ASK_CTA_IN[0], ASK_CTA_IN[1], {
          maxBlur: 14,
          maxTracking: 0.16,
          fromScale: 1.04,
          reducedMotion,
        }),
        0.02,
      );
      reveal(
        reassureRef.current,
        focusPullIn(lp, ASK_REASSURE_IN[0], ASK_REASSURE_IN[1], {
          maxBlur: 6,
          maxTracking: 0.2,
          fromScale: 1.0,
          reducedMotion,
        }),
        0.24,
      );

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      aria-label="Chapter — Decision"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 15,
        pointerEvents: 'none',
      }}
    >
      {/* 1. THE TURN — the gaze turns to the visitor; bookends the Arrival. */}
      <section
        ref={(el) => {
          sectionRefs.current[0] = el;
        }}
        aria-labelledby="decision-turn"
        style={sectionStyle}
      >
        <div style={{ maxWidth: 'min(52rem, 92vw)' }}>
          <span style={{ ...eyebrowStyle, color: 'var(--color-gold)' }}>{D.eyebrow}</span>
          <h2
            id="decision-turn"
            ref={turnRef}
            style={{
              margin: 0,
              fontFamily: 'var(--font-display)',
              fontWeight: 400,
              lineHeight: 1.15,
              fontSize: 'clamp(2.1rem, 5.2vw, 4rem)',
              color: 'var(--color-ink)',
              textShadow: '0 2px 44px rgba(0,0,0,0.6)',
              willChange: 'filter, transform, letter-spacing',
            }}
          >
            {D.headline}
          </h2>
        </div>
      </section>

      {/* 2. THE RECKONING — one still line naming the journey and the missing piece. */}
      <section
        ref={(el) => {
          sectionRefs.current[1] = el;
        }}
        style={sectionStyle}
      >
        <p
          ref={reckoningRef}
          style={{
            margin: 0,
            maxWidth: 'min(46rem, 90vw)',
            fontFamily: 'var(--font-display)',
            fontWeight: 400,
            lineHeight: 1.4,
            fontSize: 'clamp(1.25rem, 2.6vw, 2rem)',
            color: 'var(--color-ink-silver)',
            textShadow: '0 1px 30px rgba(0,0,0,0.55)',
            willChange: 'filter, transform',
          }}
        >
          {D.body}
        </p>
      </section>

      {/* 3. THE ASK — the single confident word + quiet reassurance, HELD on the
          final frame. Presented as type in the pointer-transparent band so it
          elevates the persistent CTA primitive rather than competing with it; the
          conversion flow itself is M4. */}
      <section
        ref={(el) => {
          sectionRefs.current[2] = el;
        }}
        aria-labelledby="decision-ask"
        style={sectionStyle}
      >
        <div
          style={{
            maxWidth: 'min(48rem, 92vw)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '1.6rem',
          }}
        >
          <p
            id="decision-ask"
            ref={ctaRef}
            style={{
              margin: 0,
              fontFamily: 'var(--font-display)',
              fontWeight: 400,
              lineHeight: 1.12,
              fontSize: 'clamp(1.8rem, 4.4vw, 3.2rem)',
              color: 'var(--color-gold-bright)',
              textShadow: '0 2px 40px rgba(0,0,0,0.6)',
              willChange: 'filter, transform, letter-spacing',
            }}
          >
            {D.cta}
          </p>
          {/* Gold keyline — echoes/elevates the persistent primitive's accent,
              without being a control. Inherits the section's presence opacity. */}
          <span
            aria-hidden
            style={{
              display: 'block',
              width: 'clamp(6rem, 22vw, 11rem)',
              height: '1px',
              background:
                'linear-gradient(90deg, rgba(201,162,75,0) 0%, rgba(201,162,75,0.7) 50%, rgba(201,162,75,0) 100%)',
            }}
          />
          <p
            ref={reassureRef}
            style={{
              margin: 0,
              fontFamily: 'var(--font-sans)',
              fontSize: 'clamp(0.66rem, 1vw, 0.8rem)',
              letterSpacing: '0.24em',
              textTransform: 'uppercase',
              color: 'var(--color-ink-muted)',
              textShadow: '0 1px 18px rgba(0,0,0,0.5)',
              willChange: 'filter, transform, letter-spacing',
            }}
          >
            {D.reassure}
          </p>
        </div>
      </section>
    </div>
  );
}

/** Shared per-beat section frame (matches the other chapter overlays). */
const sectionStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  alignItems: 'center',
  textAlign: 'center',
  paddingInline: 'clamp(1.5rem, 6vw, 6rem)',
  opacity: 0,
  visibility: 'hidden',
  willChange: 'opacity, transform',
};

/** Shared tracked-caps eyebrow (matches the other chapters' eyebrow label). */
const eyebrowStyle: CSSProperties = {
  display: 'block',
  marginBottom: '1.1rem',
  fontFamily: 'var(--font-sans)',
  fontSize: 'clamp(0.66rem, 1.1vw, 0.78rem)',
  letterSpacing: '0.34em',
  textTransform: 'uppercase',
};
