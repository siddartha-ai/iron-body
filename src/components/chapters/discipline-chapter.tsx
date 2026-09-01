'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useScrollStore } from '@/stores/scroll-store';
import { useAppStore } from '@/stores/app-store';
import { useInputStore } from '@/stores/input-store';
import { focusPullIn, presenceWindow, typographyParallax, TYPO_DEPTH_CHAPTER } from '@/lib/reveal';
import { lerp } from '@/lib/math';
import { CHAPTER_SEQUENCE } from '@/story/compose';
import { narrative, type NarrativeBeat } from '@/content/narrative';
import { CredibilityPanel, CREDIBILITY_HEADING_ID } from '@/components/longform/credibility-panel';
import { PillarsPanel, PILLARS_HEADING_ID } from '@/components/longform/pillars-panel';
import { IncludedPanel, INCLUDED_HEADING_ID } from '@/components/longform/included-panel';

/**
 * DisciplineChapter (Ch2 — "Discipline"; architecture §6 "Ch2 training =
 * scroll-scrubbed video", §11 `components/chapters/`; roadmap §M3; M7 long-form).
 *
 * The DOM layer that rides ABOVE the film across the Discipline range. The canvas
 * renders the work itself (a real-time 2.5D plate + scroll-scrubbed training
 * video); this layer sequences the chapter's beats as cinematic cross-fades, in
 * the SAME focus-pull-in idiom as the hero type — nothing flies in.
 *
 * Two KINDS of beat share one timeline (M7 Hybrid Spine — long-form business
 * content is distributed as beats WITHIN the five existing chapters, never as new
 * Director chapters):
 *
 *   NARRATIVE title cards (the cinematic soul, from `content/narrative.ts`):
 *     1. THE WORK — the unglamorous ten-thousand-reps truth behind the physique.
 *     3. THE REST — a held breath between sets (so the chapter isn't monotone).
 *     5. THE COST — the emotional-range near-quit beat, colder, riding the seam.
 *
 *   INFORMATIONAL panels (the real practice content, from `content.longForm`),
 *   interleaved so each statement is answered by evidence:
 *     2. CREDIBILITY — "Ten years, distilled" + the four headline stats.
 *     4. FIFTEEN PILLARS — the full "One protocol. Every lever." grid.
 *     6. WHAT'S INCLUDED — every one of the sixteen inclusions.
 *
 * The interleave reads as statement → evidence → statement → evidence: the work
 * is backed by ten years; the patient system is the fifteen pillars; the cost is
 * repaid by everything included. Panels render readable, crisp markup (no blur /
 * scale gimmicks — "info must remain readable"); only the NARRATIVE cards take the
 * focus-pull. Every beat shares the one presence-window + parallax treatment on
 * its wrapping <section>, so nothing changes about how the chapter animates.
 *
 * Conventions matched (HeroType / ScrollCue / ChapterProgress):
 *  - One rAF loop reads the damped playhead + app flags via getState() and writes
 *    styles straight to refs — never React state per frame; the component never
 *    re-renders after mount.
 *  - Fixed, pointer-transparent band at z 15; dense panels opt a capped inner
 *    scroll region into `pointer-events:auto` for their own overflow (mobile) via
 *    the sanctioned `data-lenis-prevent` path — never a second scroll system.
 *  - Self-gates on `introComplete` (stays dark through the arrival ceremony).
 *  - Honors reduced motion via `focusPullIn` / `typographyParallax`.
 *
 * The Discipline global range is derived from the composed timeline, so this can
 * never drift if the pacing is ever re-authored (matches ChapterProgress).
 */

const DISCIPLINE_META = CHAPTER_SEQUENCE.find((c) => c.id === 'discipline');
/** [start,end] of Discipline on the global timeline (fallback mirrors compose.ts). */
const DISCIPLINE_RANGE: readonly [number, number] = DISCIPLINE_META
  ? DISCIPLINE_META.range
  : [0.2, 0.42];

/** Map a chapter-local 0..1 position onto the global playhead range. */
function toGlobal(localT: number): number {
  return lerp(DISCIPLINE_RANGE[0], DISCIPLINE_RANGE[1], localT);
}

/** Common window fields, in chapter-LOCAL 0..1 space (mapped to global below). */
interface BeatWindows {
  readonly id: string;
  /** Envelope rise window [in0,in1] and fall window [out0,out1], local 0..1. */
  readonly rise: readonly [number, number];
  readonly fall: readonly [number, number];
}

/** A cinematic narrative title card (the focus-pull idiom). */
interface NarrativeBeatConfig extends BeatWindows {
  readonly kind: 'narrative';
  readonly beat: NarrativeBeat;
  /** Focus-pull peak blur (px) + entry scale — heavier for the harder beats. */
  readonly maxBlur: number;
  readonly fromScale: number;
  /** Tone → restrained accent from the locked palette (no new colors). */
  readonly eyebrowColor: string;
  readonly headlineColor: string;
  readonly bodyColor: string;
}

/** An informational long-form panel (readable markup; section-fade only). */
interface PanelBeatConfig extends BeatWindows {
  readonly kind: 'panel';
  /** The panel's own headline id, for the section's `aria-labelledby`. */
  readonly labelledBy: string;
  /** Renders the panel component (pure presentation from `content.longForm`). */
  readonly render: () => ReactNode;
}

type BeatConfig = NarrativeBeatConfig | PanelBeatConfig;

const BEAT_CONFIG: readonly BeatConfig[] = [
  {
    kind: 'narrative',
    beat: narrative.discipline.beat,
    id: 'discipline-work',
    rise: [0.02, 0.07],
    fall: [0.11, 0.15],
    maxBlur: 14,
    fromScale: 1.04,
    eyebrowColor: 'var(--color-gold)',
    headlineColor: 'var(--color-ink)',
    bodyColor: 'var(--color-ink-silver)',
  },
  {
    kind: 'panel',
    id: 'discipline-credibility',
    rise: [0.16, 0.21],
    fall: [0.28, 0.32],
    labelledBy: CREDIBILITY_HEADING_ID,
    render: () => <CredibilityPanel />,
  },
  {
    kind: 'narrative',
    beat: narrative.discipline.rest,
    id: 'discipline-rest',
    rise: [0.35, 0.4],
    fall: [0.45, 0.48],
    maxBlur: 10,
    fromScale: 1.02,
    eyebrowColor: 'var(--color-ink-muted)',
    headlineColor: 'var(--color-ink)',
    bodyColor: 'var(--color-ink-silver)',
  },
  {
    kind: 'panel',
    id: 'discipline-pillars',
    rise: [0.51, 0.56],
    fall: [0.66, 0.7],
    labelledBy: PILLARS_HEADING_ID,
    render: () => <PillarsPanel />,
  },
  {
    // The emotional-range beat: colder and heavier, riding toward the seam.
    kind: 'narrative',
    beat: narrative.struggle,
    id: 'discipline-cost',
    rise: [0.71, 0.76],
    fall: [0.81, 0.84],
    maxBlur: 18,
    fromScale: 1.06,
    eyebrowColor: 'var(--color-crimson)',
    headlineColor: 'var(--color-ink-silver)',
    bodyColor: 'var(--color-ink-muted)',
  },
  {
    kind: 'panel',
    id: 'discipline-included',
    rise: [0.86, 0.905],
    fall: [0.965, 1.0],
    labelledBy: INCLUDED_HEADING_ID,
    render: () => <IncludedPanel />,
  },
];

/** Beat windows precomputed in GLOBAL playhead space (done once, at module load). */
type ResolvedBeat = BeatConfig & {
  readonly gin0: number;
  readonly gin1: number;
  readonly gout0: number;
  readonly gout1: number;
  /** Body trails the headline slightly (narrative cards only; harmless otherwise). */
  readonly bin0: number;
  readonly bin1: number;
};

const BEATS: readonly ResolvedBeat[] = BEAT_CONFIG.map((c) => {
  const gin0 = toGlobal(c.rise[0]);
  const gin1 = toGlobal(c.rise[1]);
  const gout0 = toGlobal(c.fall[0]);
  const gout1 = toGlobal(c.fall[1]);
  return {
    ...c,
    gin0,
    gin1,
    gout0,
    gout1,
    bin0: lerp(gin0, gin1, 0.35),
    bin1: lerp(gin1, gout0, 0.18),
  };
});

export function DisciplineChapter() {
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const headlineRefs = useRef<(HTMLHeadingElement | null)[]>([]);
  const bodyRefs = useRef<(HTMLParagraphElement | null)[]>([]);

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const { progress } = useScrollStore.getState();
      const { introComplete, reducedMotion } = useAppStore.getState();
      // The whole title band shares ONE shallow parallax offset (moves as a single
      // plane over the film); per-beat focus-pull scale composes on the children.
      const look = useInputStore.getState().look;
      const par = typographyParallax(look, TYPO_DEPTH_CHAPTER, { reducedMotion });
      const bandTransform = `translate3d(${par.x.toFixed(2)}px, ${par.y.toFixed(2)}px, 0)`;

      for (let i = 0; i < BEATS.length; i++) {
        const w = BEATS[i]!;

        const section = sectionRefs.current[i];
        if (section) {
          // The master fade for the whole beat: rises in, holds, recedes out.
          const envelope = introComplete
            ? presenceWindow(progress, w.gin0, w.gin1, w.gout0, w.gout1)
            : 0;
          section.style.opacity = envelope.toFixed(3);
          // Keep an invisible beat out of the a11y/hit path entirely.
          section.style.visibility = envelope < 0.001 ? 'hidden' : 'visible';
          section.style.transform = bandTransform;
        }

        // Only NARRATIVE cards take the focus-pull; panels render crisp + readable.
        if (w.kind !== 'narrative') continue;

        // Headline resolves by focus-pull across the beat's rise window.
        const headline = headlineRefs.current[i];
        if (headline) {
          const r = focusPullIn(progress, w.gin0, w.gin1, {
            maxBlur: w.maxBlur,
            maxTracking: 0.24,
            fromScale: w.fromScale,
            reducedMotion,
          });
          headline.style.filter = r.blurPx > 0.01 ? `blur(${r.blurPx.toFixed(2)}px)` : 'none';
          headline.style.letterSpacing = `${r.letterSpacingEm.toFixed(4)}em`;
          headline.style.transform = `scale(${r.scale.toFixed(4)})`;
        }

        // Body trails the headline into focus, softer.
        const body = bodyRefs.current[i];
        if (body) {
          const r = focusPullIn(progress, w.bin0, w.bin1, {
            maxBlur: Math.min(9, w.maxBlur),
            maxTracking: 0.12,
            fromScale: 1.02,
            reducedMotion,
          });
          body.style.filter = r.blurPx > 0.01 ? `blur(${r.blurPx.toFixed(2)}px)` : 'none';
          body.style.transform = `scale(${r.scale.toFixed(4)})`;
        }
      }

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      aria-label="Chapter — Discipline"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 15,
        pointerEvents: 'none',
      }}
    >
      {BEATS.map((b, i) => (
        <section
          key={b.id}
          ref={(el) => {
            sectionRefs.current[i] = el;
          }}
          aria-labelledby={b.kind === 'narrative' ? `${b.id}-headline` : b.labelledBy}
          style={{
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
          }}
        >
          {b.kind === 'narrative' ? (
            <div style={{ maxWidth: 'min(62rem, 92vw)' }}>
              <span
                style={{
                  display: 'block',
                  marginBottom: '1.1rem',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 'clamp(0.66rem, 1.1vw, 0.78rem)',
                  letterSpacing: '0.34em',
                  textTransform: 'uppercase',
                  color: b.eyebrowColor,
                }}
              >
                {b.beat.eyebrow}
              </span>
              <h2
                id={`${b.id}-headline`}
                ref={(el) => {
                  headlineRefs.current[i] = el;
                }}
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-display)',
                  fontWeight: 400,
                  lineHeight: 1.05,
                  fontSize: 'clamp(2rem, 5.5vw, 4.6rem)',
                  color: b.headlineColor,
                  textShadow: '0 2px 40px rgba(0,0,0,0.55)',
                  willChange: 'filter, transform, letter-spacing',
                }}
              >
                {b.beat.headline}
              </h2>
              <p
                ref={(el) => {
                  bodyRefs.current[i] = el;
                }}
                style={{
                  margin: '1.5rem auto 0',
                  maxWidth: '44ch',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 'clamp(0.95rem, 1.7vw, 1.2rem)',
                  lineHeight: 1.55,
                  color: b.bodyColor,
                  textShadow: '0 1px 24px rgba(0,0,0,0.5)',
                  willChange: 'filter, transform',
                }}
              >
                {b.beat.body}
              </p>
            </div>
          ) : (
            b.render()
          )}
        </section>
      ))}
    </div>
  );
}
