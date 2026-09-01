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
import { lerp } from '@/lib/math';
import { narrative } from '@/content/narrative';
import { content } from '@/content';
import { EbooksPanel, EBOOKS_HEADING_ID } from '@/components/longform/ebooks-panel';

/**
 * LegacyChapter (Ch4 — "Legacy"; roadmap §M3 — "client stories as load-bearing
 * content, not montage"; architecture §6 — "Ch4 legacy | DOM/UI over a light 3D
 * backdrop | mostly content"; Awwwards review #38/#41/#56/#77; M7 long-form).
 *
 * The DOM content that rides ABOVE the film across the Legacy range. Unlike Ch2
 * and Ch3 — whose signature CANVAS mechanics (scroll-scrubbed video, before/after
 * shader dissolve) are deferred to later asset chunks — Ch4 is by design a
 * content beat: its meaning IS the words and the person, over a light 3D backdrop.
 * So this component carries the whole chapter, not just its typography.
 *
 * Four beats, sequenced across the chapter and read from the content layer, each
 * with a DELIBERATELY DIFFERENT shape so the journey doesn't fatigue into four
 * identical centered title cards (review #56):
 *   1. THE STANDARD — the coach's philosophy in his own FIRST PERSON (review #77,
 *      "give the coach a mind"): one large, still statement. The only place the
 *      site speaks as "I", framed by the 'The Standard' eyebrow.
 *   2. THE METHOD   — how he works, as a three-column triad (title + detail) with
 *      a staggered focus-pull; legible thinking, structurally distinct.
 *   3. YOUR COACH   — the guide, finally named, in real first-hand facts from the
 *      content layer (`content.longForm.coach`): name + location, role line, and a
 *      short bio, with `content.credentials` beneath as a quiet SUPPORT row. This
 *      beat DELIBERATELY stands in for the earlier fabricated client testimonial:
 *      no genuine, consented client story exists, so the chapter shows the real
 *      coach rather than invented proof (the visitor already met their own future
 *      self in Ch3's second-person payoff).
 *   4. THE BOOKS    — the two real ebooks (M7 long-form; `content.longForm.ebooks`)
 *      as a low-commitment way to start today, shown informationally (no invented
 *      checkout — the same placeholder-seam honesty as the M4 forms).
 *
 * Conventions matched (HeroType / DisciplineChapter / TransformationChapter):
 *  - One rAF loop reads the scroll context + app flags via getState() and writes
 *    styles straight to refs — never React state per frame. This component holds
 *    no reactive state, so after mount it never re-renders; all animation is on
 *    refs.
 *  - Fixed, pointer-transparent band at z 15; the ebooks panel scrolls its own
 *    overflow inside a capped, `pointer-events:auto` region via the sanctioned
 *    `data-lenis-prevent` opt-out — never a second scroll system.
 *  - Self-gates on `introComplete`, and only animates while Legacy is the active
 *    chapter — so it stays dark everywhere else.
 *  - Honors reduced motion: `focusPullIn` collapses to a plain scroll-tied fade
 *    (no blur/scale/tracking); the presence envelope is an opacity-only crossfade.
 *
 * Timing is authored in chapter-LOCAL 0..1 space and driven by the store's
 * `chapterLocalProgress` + `activeChapter === 'legacy'` (the pattern the user
 * confirmed on Ch3), so it is inherently drift-proof: the Director maps the
 * global playhead onto the Legacy range and this reads that mapping — re-pacing
 * the range never desyncs these beats. Beats stay faded at lp≈0 and lp≈1 for
 * clean seam handoffs with Transformation (below) and Decision (above).
 */

const L = narrative.legacy;

/** Per-beat presence envelopes, chapter-LOCAL 0..1 (0 standard, 1 method, 2 coach, 3 books). */
const STANDARD = { rise: [0.02, 0.08] as const, fall: [0.16, 0.2] as const };
const METHOD = { rise: [0.25, 0.3] as const, fall: [0.4, 0.44] as const };
const COACH = { rise: [0.49, 0.54] as const, fall: [0.66, 0.7] as const };
const BOOKS = { rise: [0.75, 0.8] as const, fall: [0.955, 1.0] as const };
const SECTIONS = [STANDARD, METHOD, COACH, BOOKS] as const;

/** THE STANDARD statement resolves by focus-pull across the beat's rise. */
const STANDARD_IN = STANDARD.rise;

/**
 * THE METHOD points sharpen in a stagger within the method beat, each fully
 * resolved before the hold, so the triad reads as a left-to-right cascade rather
 * than three things snapping in at once. Windows are derived from the METHOD
 * envelope (not hard-coded), so re-windowing the beat can never push a point's
 * resolution past the fall: the cascade band ends safely before `fall[0]`.
 */
const METHOD_POINT_WINDOWS: readonly (readonly [number, number])[] = L.method.map((_m, k) => {
  const n = L.method.length;
  const bandStart = METHOD.rise[0];
  const bandEnd = lerp(METHOD.rise[1], METHOD.fall[0], 0.5); // safely before the fall
  const step = n > 1 ? (bandEnd - bandStart) / n : 0;
  const start = bandStart + step * k;
  return [start, start + step] as const;
});

/** YOUR COACH cascades name → role → bio → credentials, all before the fall. */
const C0 = COACH.rise[0];
const C1 = COACH.rise[1];
const CF0 = COACH.fall[0];
const COACH_NAME_IN = [C0, C1] as const;
const COACH_ROLE_IN = [lerp(C0, C1, 0.28), lerp(C1, CF0, 0.25)] as const;
const COACH_BIO_IN = [lerp(C0, C1, 0.5), lerp(C1, CF0, 0.5)] as const;
const COACH_CRED_IN = [lerp(C0, C1, 0.7), lerp(C1, CF0, 0.6)] as const;

/**
 * Apply a focus-pull result straight to an element's style. `baseTracking`
 * undefined → don't touch letter-spacing (prose blocks); a number → tracked
 * lines settle from `base + extra` to `base`.
 */
function reveal(el: HTMLElement | null | undefined, r: RevealParams, baseTracking?: number): void {
  if (!el) return;
  el.style.filter = r.blurPx > 0.01 ? `blur(${r.blurPx.toFixed(2)}px)` : 'none';
  el.style.transform = `scale(${r.scale.toFixed(4)})`;
  if (baseTracking !== undefined) {
    el.style.letterSpacing = `${(baseTracking + r.letterSpacingEm).toFixed(4)}em`;
  }
}

export function LegacyChapter() {
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const standardRef = useRef<HTMLHeadingElement | null>(null);
  const methodRefs = useRef<(HTMLDivElement | null)[]>([]);
  const coachNameRef = useRef<HTMLHeadingElement | null>(null);
  const coachRoleRef = useRef<HTMLDivElement | null>(null);
  const coachBioRef = useRef<HTMLDivElement | null>(null);
  const credRef = useRef<HTMLDivElement | null>(null);

  const coach = content.longForm.coach;

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const { activeChapter, chapterLocalProgress } = useScrollStore.getState();
      const { introComplete, reducedMotion } = useAppStore.getState();

      // Only alive while Legacy is the active chapter and the intro is done.
      const active = introComplete && activeChapter === 'legacy';
      const lp = chapterLocalProgress;
      // One shallow parallax offset shared by the whole title band (moves as a plane).
      const look = useInputStore.getState().look;
      const par = typographyParallax(look, TYPO_DEPTH_CHAPTER, { reducedMotion });
      const bandTransform = `translate3d(${par.x.toFixed(2)}px, ${par.y.toFixed(2)}px, 0)`;

      // Master fade per beat (rises in, holds, recedes out).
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

      // 1. THE STANDARD — the statement pulls into focus.
      reveal(
        standardRef.current,
        focusPullIn(lp, STANDARD_IN[0], STANDARD_IN[1], {
          maxBlur: 16,
          maxTracking: 0.2,
          fromScale: 1.05,
          reducedMotion,
        }),
        0,
      );

      // 2. THE METHOD — each point sharpens on its staggered window (blur+scale
      //    only; tracking on a mixed title+detail column would read oddly).
      for (let k = 0; k < methodRefs.current.length; k++) {
        const win = METHOD_POINT_WINDOWS[k];
        if (!win) continue;
        reveal(
          methodRefs.current[k],
          focusPullIn(lp, win[0], win[1], {
            maxBlur: 10,
            maxTracking: 0.14,
            fromScale: 1.03,
            reducedMotion,
          }),
        );
      }

      // 3. YOUR COACH — name → role → bio → credentials cascade. Real, approved
      //    coach content (no client "proof": none genuine exists). The visitor
      //    finally meets the guide, in plain first-hand facts.
      reveal(
        coachNameRef.current,
        focusPullIn(lp, COACH_NAME_IN[0], COACH_NAME_IN[1], {
          maxBlur: 12,
          maxTracking: 0.16,
          fromScale: 1.04,
          reducedMotion,
        }),
        0,
      );
      reveal(
        coachRoleRef.current,
        focusPullIn(lp, COACH_ROLE_IN[0], COACH_ROLE_IN[1], {
          maxBlur: 8,
          maxTracking: 0.14,
          fromScale: 1.01,
          reducedMotion,
        }),
        0.22,
      );
      reveal(
        coachBioRef.current,
        focusPullIn(lp, COACH_BIO_IN[0], COACH_BIO_IN[1], {
          maxBlur: 9,
          maxTracking: 0.06,
          fromScale: 1.02,
          reducedMotion,
        }),
      );
      reveal(
        credRef.current,
        focusPullIn(lp, COACH_CRED_IN[0], COACH_CRED_IN[1], {
          maxBlur: 6,
          maxTracking: 0.2,
          fromScale: 1.0,
          reducedMotion,
        }),
        0.26,
      );

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      aria-label="Chapter — Legacy"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 15,
        pointerEvents: 'none',
      }}
    >
      {/* 1. THE STANDARD — the coach's first-person philosophy, one still statement. */}
      <section
        ref={(el) => {
          sectionRefs.current[0] = el;
        }}
        aria-labelledby="legacy-standard-statement"
        style={sectionStyle}
      >
        <div style={{ maxWidth: 'min(58rem, 92vw)' }}>
          <span style={{ ...eyebrowStyle, color: 'var(--color-gold)' }}>{L.eyebrow}</span>
          <h2
            id="legacy-standard-statement"
            ref={standardRef}
            style={{
              margin: 0,
              fontFamily: 'var(--font-display)',
              fontWeight: 400,
              lineHeight: 1.2,
              fontSize: 'clamp(1.7rem, 3.9vw, 3.2rem)',
              color: 'var(--color-ink)',
              textShadow: '0 2px 40px rgba(0,0,0,0.55)',
              willChange: 'filter, transform, letter-spacing',
            }}
          >
            {L.philosophy}
          </h2>
        </div>
      </section>

      {/* 2. THE METHOD — how he coaches, as a three-column triad (structural variety). */}
      <section
        ref={(el) => {
          sectionRefs.current[1] = el;
        }}
        aria-labelledby="legacy-method-eyebrow"
        style={sectionStyle}
      >
        <div style={{ maxWidth: 'min(72rem, 94vw)', width: '100%' }}>
          <h2
            id="legacy-method-eyebrow"
            style={{ ...eyebrowStyle, color: 'var(--color-gold)', marginBottom: '2.4rem' }}
          >
            {L.methodEyebrow}
          </h2>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 'clamp(1.5rem, 3vw, 2.75rem)',
            }}
          >
            {L.method.map((m, k) => (
              <div
                key={m.title}
                ref={(el) => {
                  methodRefs.current[k] = el;
                }}
                style={{
                  flex: '1 1 15rem',
                  maxWidth: '20rem',
                  textAlign: 'left',
                  paddingTop: '1.1rem',
                  borderTop: '1px solid rgba(201, 162, 75, 0.42)',
                  willChange: 'filter, transform',
                }}
              >
                <span
                  style={{
                    display: 'block',
                    marginBottom: '0.9rem',
                    fontFamily: 'var(--font-sans)',
                    fontSize: '0.72rem',
                    letterSpacing: '0.26em',
                    color: 'var(--color-gold)',
                  }}
                >
                  {String(k + 1).padStart(2, '0')}
                </span>
                <h3
                  style={{
                    margin: 0,
                    fontFamily: 'var(--font-display)',
                    fontWeight: 400,
                    lineHeight: 1.15,
                    fontSize: 'clamp(1.15rem, 1.9vw, 1.55rem)',
                    color: 'var(--color-ink)',
                    textShadow: '0 1px 24px rgba(0,0,0,0.5)',
                  }}
                >
                  {m.title}
                </h3>
                <p
                  style={{
                    margin: '0.8rem 0 0',
                    fontFamily: 'var(--font-sans)',
                    fontSize: 'clamp(0.9rem, 1.4vw, 1.02rem)',
                    lineHeight: 1.55,
                    color: 'var(--color-ink-silver)',
                    textShadow: '0 1px 20px rgba(0,0,0,0.5)',
                  }}
                >
                  {m.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. YOUR COACH — the real, approved bio (first-hand facts). This beat
          stands in for the earlier fabricated client "proof": no genuine client
          stories exist, so the visitor meets the guide instead of borrowed
          evidence. `content.credentials` sit beneath as honest support. */}
      <section
        ref={(el) => {
          sectionRefs.current[2] = el;
        }}
        aria-labelledby="legacy-coach-name"
        style={sectionStyle}
      >
        <div style={{ maxWidth: 'min(54rem, 92vw)' }}>
          <span style={{ ...eyebrowStyle, color: 'var(--color-gold)' }}>{coach.eyebrow}</span>
          <h2
            id="legacy-coach-name"
            ref={coachNameRef}
            style={{
              margin: 0,
              fontFamily: 'var(--font-display)',
              fontWeight: 400,
              lineHeight: 1.1,
              fontSize: 'clamp(2rem, 5vw, 3.6rem)',
              color: 'var(--color-ink)',
              textShadow: '0 2px 40px rgba(0,0,0,0.55)',
              willChange: 'filter, transform, letter-spacing',
            }}
          >
            {coach.bio.name}
            <span style={{ color: 'var(--color-ink-muted)', fontSize: '0.5em' }}>
              {`  ·  ${coach.bio.location}`}
            </span>
          </h2>
          <div
            ref={coachRoleRef}
            style={{
              marginTop: '1rem',
              fontFamily: 'var(--font-sans)',
              fontSize: 'clamp(0.62rem, 1vw, 0.74rem)',
              letterSpacing: '0.24em',
              textTransform: 'uppercase',
              color: 'var(--color-gold)',
              textShadow: '0 1px 20px rgba(0,0,0,0.5)',
              willChange: 'filter, transform, letter-spacing',
            }}
          >
            {coach.bio.roleLine}
          </div>
          <div
            ref={coachBioRef}
            style={{
              margin: '1.8rem auto 0',
              maxWidth: '48ch',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              willChange: 'filter, transform',
            }}
          >
            {coach.bio.paragraphs.map((p) => (
              <p
                key={p.slice(0, 16)}
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-sans)',
                  fontSize: 'clamp(0.95rem, 1.5vw, 1.1rem)',
                  lineHeight: 1.6,
                  color: 'var(--color-ink-silver)',
                  textShadow: '0 1px 22px rgba(0,0,0,0.5)',
                }}
              >
                {p}
              </p>
            ))}
          </div>
          {content.credentials.length > 0 ? (
            <div
              ref={credRef}
              aria-label="Credentials"
              style={{
                marginTop: '2.6rem',
                fontFamily: 'var(--font-sans)',
                fontSize: 'clamp(0.58rem, 0.9vw, 0.68rem)',
                letterSpacing: '0.26em',
                textTransform: 'uppercase',
                color: 'var(--color-ink-muted)',
                opacity: 0.85,
                textShadow: '0 1px 16px rgba(0,0,0,0.5)',
                willChange: 'filter, transform, letter-spacing',
              }}
            >
              {content.credentials.map((c) => c.label).join('   ·   ')}
            </div>
          ) : null}
        </div>
      </section>

      {/* 4. THE BOOKS — the two real ebooks as a low-commitment start (M7 long-form).
          The section owns the fade/parallax; the panel owns its own readable markup
          and capped self-scroll. Informational only (no invented checkout). */}
      <section
        ref={(el) => {
          sectionRefs.current[3] = el;
        }}
        aria-labelledby={EBOOKS_HEADING_ID}
        style={sectionStyle}
      >
        <EbooksPanel />
      </section>
    </div>
  );
}

/** Shared per-beat section frame (matches DisciplineChapter / TransformationChapter). */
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
