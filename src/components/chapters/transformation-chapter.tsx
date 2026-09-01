'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useScrollStore } from '@/stores/scroll-store';
import { useAppStore } from '@/stores/app-store';
import { useInputStore } from '@/stores/input-store';
import { usePersonalizationStore } from '@/stores/personalization-store';
import { focusPullIn, presenceWindow, typographyParallax, TYPO_DEPTH_CHAPTER } from '@/lib/reveal';
import { lerp } from '@/lib/math';
import { narrative, transformationCopyForGoal } from '@/content/narrative';
import { AudiencesPanel, AUDIENCES_HEADING_ID } from '@/components/longform/audiences-panel';
import { PricingPanel, PRICING_HEADING_ID } from '@/components/longform/pricing-panel';

/**
 * TransformationChapter (Ch3 — "Transformation"; roadmap §M3 "core mechanic";
 * architecture §5/§6 the shader dissolve; Awwwards review #74/#91/#92; M7 long-form).
 *
 * The DOM layer that rides ABOVE the film across the Transformation range. The
 * chapter's SIGNATURE canvas mechanic — two PhotoLayers (client before → after)
 * cross-dissolved by a scroll-driven shader — is a later CANVAS/asset chunk (needs
 * the real before/after pair; placeholder until assets land), exactly as Ch2's
 * scroll-scrubbed training video was deferred from its DOM chunk. This layer
 * carries the chapter's MEANING so the beat lands even before that shader exists:
 * that the visitor's OWN effort is what pulls the result into the light (the
 * review's singular concept — "the site is a training session; effort earns it").
 *
 * Two KINDS of beat share one timeline (M7 Hybrid Spine — long-form business
 * content is distributed as beats WITHIN the five existing chapters, never as new
 * Director chapters):
 *
 *   NARRATIVE title cards (the cinematic soul, from `content/narrative.ts`),
 *   second person throughout (the visitor is the hero):
 *     1. THE TURN   — names the mechanic: "You are the one pulling this into the
 *                     light… the change moves exactly as far as you carry it."
 *     3. THE EFFORT — a live, kinetic prompt ("Keep going —") that holds while the
 *                     visitor scrolls; the scroll IS the effort. Biggest, warmest
 *                     line; it hands off to the payoff at resolution.
 *     5. THE PAYOFF — the earned, GOAL-CONDITIONED moment: "You built that." over
 *                     the read-back of the path the visitor chose. The visitor is
 *                     the subject; there is no client signature (no real client
 *                     proof exists, and none is fabricated).
 *
 *   INFORMATIONAL panels (the real practice content, from `content.longForm`),
 *   placed so the mechanic is answered by concrete terms:
 *     2. WHO IT'S FOR — the four audience segments + the deliberate-roster note.
 *     4. TWO WAYS TO WORK TOGETHER — the real pricing tiers (Core / FSOP), whose
 *                     CTAs open the ONE existing conversion surface.
 *
 * The interleave reads: you carry the change → here is who does that work → keep
 * going → here is exactly what that costs → you built it. The panels render
 * readable, crisp markup (no blur / scale gimmicks — "info must remain readable");
 * only the NARRATIVE cards take the focus-pull. Every beat shares the one
 * presence-window + parallax treatment on its wrapping <section>.
 *
 * Conventions matched (HeroType / ScrollCue / DisciplineChapter):
 *  - One rAF loop reads the scroll context + app flags via getState() and writes
 *    styles straight to refs — never React state per frame. The ONLY thing that
 *    re-renders this component is a discrete change of the selected goal (a rare
 *    user action, the same pattern ChapterProgress uses for the active chapter),
 *    which swaps the goal-conditioned payoff copy; the animation stays on refs.
 *  - Fixed, pointer-transparent band at z 15; the pricing CTAs and any overflow
 *    live inside the panel's own capped, `pointer-events:auto` scroll region and
 *    reach the shared conversion store — never a second modal or scroll system.
 *  - Self-gates on `introComplete`, and only animates while Transformation is the
 *    active chapter — so it stays dark everywhere else.
 *  - Honors reduced motion: `focusPullIn` collapses to a plain scroll-tied fade;
 *    the presence envelope is an opacity-only cross-fade (the calm variant).
 *
 * Timing is authored in chapter-LOCAL 0..1 space and driven by the store's
 * `chapterLocalProgress`, so it is inherently drift-proof: the Director maps the
 * global playhead onto the Transformation range, and this reads that mapping —
 * re-pacing the range never desyncs these beats.
 */

/** Common window fields, chapter-LOCAL 0..1 (driven by chapterLocalProgress). */
interface BeatCommon {
  readonly id: string;
  /** Envelope rise window [in0,in1] and fall window [out0,out1], local 0..1. */
  readonly rise: readonly [number, number];
  readonly fall: readonly [number, number];
}

/** A cinematic narrative title card (the focus-pull idiom). */
interface NarrativeBeatConfig extends BeatCommon {
  readonly kind: 'narrative';
  /** Small tracked label above the statement (omitted for the effort prompt). */
  readonly eyebrow?: string;
  /** The statement that lands (second person). */
  readonly headline: string;
  /** Supporting line beneath it (omitted for the effort prompt; goal-fed on payoff). */
  readonly body?: string;
  /** Payoff beat: pull the body (caption) from the chosen goal at render. */
  readonly goalConditioned?: boolean;
  /** The effort prompt reads as the largest, warmest line. */
  readonly emphatic?: boolean;
  /** Focus-pull peak blur (px) + entry scale. */
  readonly maxBlur: number;
  readonly fromScale: number;
  /** Tone → restrained accents from the LOCKED palette (no new colors). */
  readonly eyebrowColor?: string;
  readonly headlineColor: string;
  readonly bodyColor?: string;
}

/** An informational long-form panel (readable markup; section-fade only). */
interface PanelBeatConfig extends BeatCommon {
  readonly kind: 'panel';
  /** The panel's own headline id, for the section's `aria-labelledby`. */
  readonly labelledBy: string;
  /** Renders the panel component (pure presentation from `content.longForm`). */
  readonly render: () => ReactNode;
}

type BeatConfig = NarrativeBeatConfig | PanelBeatConfig;

const T = narrative.transformation;

const BEAT_CONFIG: readonly BeatConfig[] = [
  {
    // THE TURN — names the effort-earns-result mechanic in words. Warming (gold).
    kind: 'narrative',
    id: 'transformation-turn',
    eyebrow: T.beat.eyebrow,
    headline: T.beat.headline,
    body: T.beat.body,
    rise: [0.02, 0.06],
    fall: [0.1, 0.13],
    maxBlur: 14,
    fromScale: 1.04,
    eyebrowColor: 'var(--color-gold)',
    headlineColor: 'var(--color-ink)',
    bodyColor: 'var(--color-ink-silver)',
  },
  {
    // WHO IT'S FOR — the four real audience segments (evidence for "who carries it").
    kind: 'panel',
    id: 'transformation-audiences',
    rise: [0.16, 0.21],
    fall: [0.28, 0.32],
    labelledBy: AUDIENCES_HEADING_ID,
    render: () => <AudiencesPanel />,
  },
  {
    // THE EFFORT — the live urging; the visitor's scroll is the work. Biggest,
    // warmest line; the widest narrative hold, so it stays while you push through.
    kind: 'narrative',
    id: 'transformation-effort',
    headline: T.effort.urging,
    emphatic: true,
    rise: [0.35, 0.4],
    fall: [0.5, 0.53],
    maxBlur: 12,
    fromScale: 1.03,
    headlineColor: 'var(--color-gold-bright)',
  },
  {
    // TWO WAYS TO WORK TOGETHER — the real tiers; CTAs open the shared conversion
    // surface (Core → 'consult', FSOP → 'apply'). The concrete cost of the effort.
    kind: 'panel',
    id: 'transformation-pricing',
    rise: [0.56, 0.61],
    fall: [0.72, 0.76],
    labelledBy: PRICING_HEADING_ID,
    render: () => <PricingPanel />,
  },
  {
    // THE PAYOFF — earned + goal-conditioned. "You built that." over the chosen
    // path's read-back (second person; the visitor is the subject — no client
    // signature, since no real client proof exists to sign it).
    kind: 'narrative',
    id: 'transformation-payoff',
    headline: T.effort.resolved,
    goalConditioned: true,
    rise: [0.8, 0.85],
    fall: [0.95, 1.0],
    maxBlur: 16,
    fromScale: 1.05,
    headlineColor: 'var(--color-ink)',
    bodyColor: 'var(--color-ink-silver)',
  },
];

/** Beat windows precomputed in LOCAL space (done once, at module load). */
type ResolvedBeat = BeatConfig & {
  /** Headline focus window (= the rise). */
  readonly hin0: number;
  readonly hin1: number;
  /** Body trails the headline into focus (narrative only; harmless otherwise). */
  readonly bin0: number;
  readonly bin1: number;
};

const BEATS: readonly ResolvedBeat[] = BEAT_CONFIG.map((c) => {
  const [r0, r1] = c.rise;
  const f0 = c.fall[0];
  return {
    ...c,
    hin0: r0,
    hin1: r1,
    bin0: lerp(r0, r1, 0.35),
    bin1: lerp(r1, f0, 0.18),
  };
});

export function TransformationChapter() {
  // Discrete: re-renders only when the visitor changes goal (a rare user action),
  // never per frame. This swaps the payoff's goal-conditioned copy; the per-frame
  // animation below never touches React state.
  const goal = usePersonalizationStore((s) => s.goal);
  const goalCopy = transformationCopyForGoal(goal);

  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const headlineRefs = useRef<(HTMLHeadingElement | null)[]>([]);
  const bodyRefs = useRef<(HTMLParagraphElement | null)[]>([]);

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const { activeChapter, chapterLocalProgress } = useScrollStore.getState();
      const { introComplete, reducedMotion } = useAppStore.getState();

      // Only alive while Transformation is the active chapter and the intro is done.
      const active = introComplete && activeChapter === 'transformation';
      const lp = chapterLocalProgress;
      // One shallow parallax offset shared by the whole title band (moves as a plane).
      const look = useInputStore.getState().look;
      const par = typographyParallax(look, TYPO_DEPTH_CHAPTER, { reducedMotion });
      const bandTransform = `translate3d(${par.x.toFixed(2)}px, ${par.y.toFixed(2)}px, 0)`;

      for (let i = 0; i < BEATS.length; i++) {
        const w = BEATS[i]!;
        const section = sectionRefs.current[i];

        if (!active) {
          if (section) {
            section.style.opacity = '0';
            section.style.visibility = 'hidden';
          }
          continue;
        }

        if (section) {
          // The master fade for the whole beat: rises in, holds, recedes out.
          const envelope = presenceWindow(lp, w.rise[0], w.rise[1], w.fall[0], w.fall[1]);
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
          const r = focusPullIn(lp, w.hin0, w.hin1, {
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
          const r = focusPullIn(lp, w.bin0, w.bin1, {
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
      aria-label="Chapter — Transformation"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 15,
        pointerEvents: 'none',
      }}
    >
      {BEATS.map((b, i) => {
        if (b.kind === 'panel') {
          return (
            <section
              key={b.id}
              ref={(el) => {
                sectionRefs.current[i] = el;
              }}
              aria-labelledby={b.labelledBy}
              style={sectionStyle}
            >
              {b.render()}
            </section>
          );
        }

        const bodyText = b.goalConditioned ? goalCopy.caption : b.body;
        return (
          <section
            key={b.id}
            ref={(el) => {
              sectionRefs.current[i] = el;
            }}
            aria-labelledby={`${b.id}-headline`}
            style={sectionStyle}
          >
            <div style={{ maxWidth: 'min(64rem, 92vw)' }}>
              {b.eyebrow ? (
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
                  {b.eyebrow}
                </span>
              ) : null}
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
                  fontSize: b.emphatic
                    ? 'clamp(2.6rem, 7vw, 5.6rem)'
                    : 'clamp(2rem, 5.5vw, 4.6rem)',
                  color: b.headlineColor,
                  textShadow: '0 2px 40px rgba(0,0,0,0.55)',
                  willChange: 'filter, transform, letter-spacing',
                }}
              >
                {b.headline}
              </h2>
              {bodyText ? (
                <p
                  ref={(el) => {
                    bodyRefs.current[i] = el;
                  }}
                  style={{
                    margin: '1.5rem auto 0',
                    maxWidth: '46ch',
                    fontFamily: 'var(--font-sans)',
                    fontSize: 'clamp(0.95rem, 1.7vw, 1.2rem)',
                    lineHeight: 1.55,
                    color: b.bodyColor,
                    textShadow: '0 1px 24px rgba(0,0,0,0.5)',
                    willChange: 'filter, transform',
                  }}
                >
                  {bodyText}
                </p>
              ) : null}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** Shared per-beat section frame (matches DisciplineChapter / LegacyChapter). */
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
