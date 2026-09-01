'use client';

import { useId, type CSSProperties } from 'react';
import { conversion } from '@/content/conversion';
import { content } from '@/content';

/**
 * ConversionInfoPanel (roadmap §M4 — "Rational-brain content: clear program breakdown,
 * process ('what happens after you apply'), and pricing/positioning — accessible
 * without the full journey"; acceptance — "program/pricing/process are findable";
 * Awwwards review §3.3/§4.2/§6.5). Chunk 6.
 *
 * The rational-brain surface, rendered INSIDE the existing ConversionSurface body
 * region for the `info` intent — not a new modal, overlay, or scroll system. The
 * surface still owns the frame, dismissal, focus trap, motion, and z-index, and it
 * still renders the header via `headerForIntent('info')` (chunk 2, UNCHANGED) — which
 * resolves to `investment` (eyebrow "The Investment", the "coaching, not a
 * subscription" positioning). This component owns only the body below that header.
 *
 * SOURCE OF TRUTH — it INVENTS NO FACTS and duplicates none. It renders exactly the
 * three spec-named sections, each from the slot that already owns it:
 *   • process         → `conversion.process`  (the 4 "after you apply" steps, chunk 1)
 *   • program breakdown → `content.programs`  (the 3 programs, M3 — reused, not copied)
 *   • pricing/positioning → the header already carries the positioning; the honest
 *     placeholder-first figure note is `conversion.investment.note`, shown as the close.
 * The only strings this reads from the chunk-6 `conversion.info` slot are the two
 * section HEADINGS (`processTitle`, `programsTitle`). No invented sections, no guarantee
 * block, nothing beyond what the roadmap names.
 *
 * ACCESSIBILITY (architecture §12): the surface provides the dialog role + the `<h2>`
 * title; this panel continues the heading hierarchy with `<h3>` section headings, each
 * naming a labelled `<section>` region, and renders the ordered "after you apply" steps
 * as a real `<ol>` so the sequence is conveyed structurally (the visible numerals are
 * decorative / `aria-hidden`). It is read-only content — no form controls — so it adds
 * nothing to the surface's focus trap beyond the existing Close button; the trap and
 * the panel's own `overflow` scroll (owned by the surface) handle a tall body.
 *
 * STYLING: structural styles are inline `CSSProperties`, matching the repo idiom, using
 * only the locked ATLAS tokens (near-black panel, faint gold hairlines, editorial serif
 * headings, silver body). It is static content with no interactive pseudo-states, so —
 * unlike the forms — it needs no scoped `<style>` block; motion is inherited from the
 * surface's reduced-motion-gated open/close, so the panel animates nothing of its own.
 */

const info = conversion.info;
const process = conversion.process;
const programs = content.programs;
const investment = conversion.investment;

export function ConversionInfoPanel() {
  const rootId = useId();
  const processHeadingId = `${rootId}-process`;
  const programsHeadingId = `${rootId}-programs`;

  return (
    <div style={panelStyle}>
      {/* "What happens after you apply" — the ordered process (de-risks the ask). */}
      <section aria-labelledby={processHeadingId} style={sectionStyle}>
        <h3 id={processHeadingId} style={sectionHeadingStyle}>
          {info.processTitle}
        </h3>
        <ol style={processListStyle}>
          {process.map((stepItem) => (
            <li key={stepItem.step} style={processItemStyle}>
              <span aria-hidden style={stepNumberStyle}>
                {String(stepItem.step).padStart(2, '0')}
              </span>
              <span style={stepBodyStyle}>
                <span style={stepTitleStyle}>{stepItem.title}</span>
                <span style={stepDetailStyle}>{stepItem.detail}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* Program breakdown — reuses the M3 `content.programs`, not duplicated here. */}
      <section aria-labelledby={programsHeadingId} style={sectionStyle}>
        <h3 id={programsHeadingId} style={sectionHeadingStyle}>
          {info.programsTitle}
        </h3>
        <ul style={programListStyle}>
          {programs.map((program) => (
            <li key={program.id} style={programItemStyle}>
              <span aria-hidden style={programMarkerStyle} />
              <span style={programBodyStyle}>
                <span style={programNameStyle}>{program.name}</span>
                <span style={programSummaryStyle}>{program.summary}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Pricing/positioning close — the header carries the positioning; this is the
          honest placeholder-first figure note (why no number is shown yet). */}
      <p style={noteStyle}>{investment.note}</p>
    </div>
  );
}

// --- Structural styles (inline, matching the repo idiom; locked tokens only) ---
const panelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 'clamp(1.9rem, 4.5vw, 2.6rem)',
};

const sectionStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '1.1rem',
};

// Echoes the surface eyebrow's letter-spaced gold caps, a step down in size so the
// surface's own eyebrow/title stays the lead — these are sub-headings within the body.
const sectionHeadingStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '0.72rem',
  letterSpacing: '0.24em',
  textTransform: 'uppercase',
  color: 'var(--color-gold)',
  margin: 0,
};

const processListStyle: CSSProperties = {
  listStyle: 'none',
  display: 'flex',
  flexDirection: 'column',
  gap: '1.15rem',
  margin: 0,
  padding: 0,
};

const processItemStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: '1rem',
};

const stepNumberStyle: CSSProperties = {
  flex: '0 0 auto',
  fontFamily: 'var(--font-display)',
  fontSize: '0.95rem',
  lineHeight: 1.5,
  color: 'var(--color-gold)',
  opacity: 0.75,
  minWidth: '1.6rem',
};

const stepBodyStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.3rem',
};

const stepTitleStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '0.95rem',
  letterSpacing: '0.02em',
  color: 'var(--color-ink)',
};

const stepDetailStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '0.92rem',
  lineHeight: 1.6,
  color: 'var(--color-ink-silver)',
};

const programListStyle: CSSProperties = {
  listStyle: 'none',
  display: 'flex',
  flexDirection: 'column',
  gap: '1.1rem',
  margin: 0,
  padding: 0,
};

const programItemStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: '0.9rem',
};

// A thin gold marker rule, echoing the lead form's offer marker.
const programMarkerStyle: CSSProperties = {
  flex: '0 0 auto',
  alignSelf: 'stretch',
  width: '2px',
  borderRadius: '2px',
  background: 'linear-gradient(180deg, rgba(228,192,106,0.9), rgba(201,162,75,0.2))',
};

const programBodyStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.3rem',
};

const programNameStyle: CSSProperties = {
  fontFamily: 'var(--font-display)',
  fontSize: '1.15rem',
  lineHeight: 1.2,
  color: 'var(--color-ink)',
};

const programSummaryStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '0.92rem',
  lineHeight: 1.6,
  color: 'var(--color-ink-silver)',
};

// The closing note sits above a faint hairline, quiet and muted — the honest
// "the figure comes in the consultation" disclosure, echoing the forms' privacy line.
const noteStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '0.82rem',
  lineHeight: 1.6,
  color: 'var(--color-ink-muted)',
  margin: 0,
  paddingTop: 'clamp(1.4rem, 3.5vw, 1.9rem)',
  borderTop: '1px solid rgba(201,162,75,0.16)',
};
