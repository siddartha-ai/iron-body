'use client';

import { useRef } from 'react';
import { content } from '@/content';
import {
  lfEyebrowStyle,
  lfHeadlineStyle,
  lfLedeStyle,
  lfScrollRegionStyle,
  lfHeaderBlockStyle,
  useOverflowScroll,
} from './long-form-shared';

/**
 * PillarsPanel — "The fifteen pillars: One protocol. Every lever." (M7; Hybrid
 * Spine → Chapter 2 DISCIPLINE). Renders all FIFTEEN pillars from
 * `content.longForm.pillars` as a responsive grid of numbered cards — the full
 * list, never truncated to shorten the section.
 *
 * Pillar 15 ("Personality Optimization") is flagged `unverified` in the content
 * layer: the pillar-grid source was cropped at 14, so its wording is a documented
 * reconstruction from corroborating on-site references, not captured text. That
 * honesty is surfaced VISIBLY — a small "Reconstructed" marker on the card and a
 * footnote — never hidden. No pillar description is invented here; the panel only
 * renders what the content layer already holds.
 *
 * Dense enough to exceed a phone viewport, so it scrolls its own overflow via the
 * sanctioned `useOverflowScroll` opt-out (native inner scroll on small screens,
 * wheel-through-to-Lenis on desktop where the grid fits).
 */

export const PILLARS_HEADING_ID = 'lf-pillars-heading';

const pillars = content.longForm.pillars;
const hasUnverified = pillars.items.some((p) => p.unverified);

export function PillarsPanel() {
  const scrollRef = useRef<HTMLDivElement>(null);
  useOverflowScroll(scrollRef);

  return (
    <div ref={scrollRef} style={lfScrollRegionStyle}>
      <div style={lfHeaderBlockStyle}>
        <span style={lfEyebrowStyle}>{pillars.eyebrow}</span>
        <h2 id={PILLARS_HEADING_ID} style={lfHeadlineStyle}>
          {pillars.headline}
        </h2>
        <p style={lfLedeStyle}>{pillars.lede}</p>
      </div>

      <ol
        style={{
          listStyle: 'none',
          margin: 'clamp(1.8rem, 4vw, 2.8rem) 0 0',
          padding: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 19rem), 1fr))',
          gap: 'clamp(1rem, 2.2vw, 1.75rem)',
        }}
      >
        {pillars.items.map((p) => (
          <li
            key={p.number}
            style={{
              paddingTop: '1rem',
              borderTop: '1px solid rgba(201,162,75,0.34)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: '0.7rem',
                marginBottom: '0.55rem',
              }}
            >
              <span
                aria-hidden
                style={{
                  fontFamily: 'var(--font-sans)',
                  fontSize: '0.72rem',
                  letterSpacing: '0.22em',
                  color: 'var(--color-gold)',
                }}
              >
                {p.number}
              </span>
              {p.unverified ? (
                <span
                  title="Reconstructed from corroborating on-site references — not captured verbatim."
                  style={{
                    fontFamily: 'var(--font-sans)',
                    fontSize: '0.56rem',
                    letterSpacing: '0.18em',
                    textTransform: 'uppercase',
                    color: 'var(--color-ink-muted)',
                    border: '1px solid rgba(138,141,146,0.4)',
                    borderRadius: '999px',
                    padding: '0.12rem 0.5rem',
                  }}
                >
                  Reconstructed
                </span>
              ) : null}
            </div>
            <h3
              style={{
                margin: 0,
                fontFamily: 'var(--font-display)',
                fontWeight: 400,
                lineHeight: 1.18,
                fontSize: 'clamp(1.1rem, 1.7vw, 1.4rem)',
                color: 'var(--color-ink)',
                textShadow: '0 1px 20px rgba(0,0,0,0.5)',
              }}
            >
              {p.title}
            </h3>
            <p
              style={{
                margin: '0.6rem 0 0',
                fontFamily: 'var(--font-sans)',
                fontSize: 'clamp(0.86rem, 1.2vw, 0.96rem)',
                lineHeight: 1.55,
                color: 'var(--color-ink-silver)',
                textShadow: '0 1px 18px rgba(0,0,0,0.5)',
              }}
            >
              {p.description}
            </p>
          </li>
        ))}
      </ol>

      {hasUnverified ? (
        <p
          style={{
            margin: 'clamp(1.5rem, 3vw, 2.2rem) 0 0',
            fontFamily: 'var(--font-sans)',
            fontSize: '0.74rem',
            lineHeight: 1.5,
            color: 'var(--color-ink-muted)',
            fontStyle: 'italic',
          }}
        >
          Pillar 15’s exact card wording wasn’t captured at the source; its title and short
          description are reconstructed from corroborating on-site references (marked
          “Reconstructed” above), never presented as verbatim text.
        </p>
      ) : null}
    </div>
  );
}
