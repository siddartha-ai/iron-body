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
 * EbooksPanel — "Instant download — start today." (M7; Hybrid Spine → Chapter 4
 * LEGACY, supporting beat). The low-commitment offer alongside the coaching: the
 * two real ebooks from `content.longForm.ebooks` — "Get Shredded" and "The Lean
 * Bulk Blueprint", both $30 / ฿999 — with their subtitles and bullet points,
 * exactly as stated.
 *
 * Presented INFORMATIONALLY. The source sells these one-click, but no payment
 * backend exists in this build (the same reason the M4 forms use placeholder
 * submit seams), so the panel faithfully shows each product and its price WITHOUT
 * fabricating a checkout that doesn't work — no dead "buy" control, no invented
 * flow. The price is shown as stated; wiring a real store is a later backend step.
 *
 * Scrolls its own overflow on short viewports via the sanctioned `useOverflowScroll`
 * opt-out; no interactive controls, so it stays out of the tab order.
 */

export const EBOOKS_HEADING_ID = 'lf-ebooks-heading';

const ebooks = content.longForm.ebooks;

export function EbooksPanel() {
  const scrollRef = useRef<HTMLDivElement>(null);
  useOverflowScroll(scrollRef);

  return (
    <div ref={scrollRef} style={lfScrollRegionStyle}>
      <div style={lfHeaderBlockStyle}>
        <span style={lfEyebrowStyle}>{ebooks.eyebrow}</span>
        <h2 id={EBOOKS_HEADING_ID} style={lfHeadlineStyle}>
          {ebooks.headline}
        </h2>
        <p style={lfLedeStyle}>{ebooks.lede}</p>
      </div>

      <div
        style={{
          margin: 'clamp(1.9rem, 4vw, 2.8rem) 0 0',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 20rem), 1fr))',
          gap: 'clamp(1.1rem, 2.4vw, 1.9rem)',
        }}
      >
        {ebooks.items.map((book) => (
          <article
            key={book.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              padding: 'clamp(1.4rem, 3vw, 2rem)',
              borderRadius: '14px',
              border: '1px solid rgba(255,255,255,0.1)',
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.02) 0%, rgba(2,2,3,0.5) 100%)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: '0.75rem',
              }}
            >
              <h3
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-display)',
                  fontWeight: 400,
                  lineHeight: 1.15,
                  fontSize: 'clamp(1.25rem, 2.1vw, 1.6rem)',
                  color: 'var(--color-ink)',
                }}
              >
                {book.title}
              </h3>
              <span
                style={{
                  flex: '0 0 auto',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 'clamp(0.82rem, 1.15vw, 0.95rem)',
                  letterSpacing: '0.02em',
                  color: 'var(--color-gold-bright)',
                }}
              >
                {book.priceUsd} / {book.priceThb}
              </span>
            </div>

            <p
              style={{
                margin: '0.5rem 0 0',
                fontFamily: 'var(--font-sans)',
                fontSize: '0.74rem',
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: 'var(--color-ink-muted)',
              }}
            >
              {book.subtitle}
            </p>

            <ul
              style={{
                listStyle: 'none',
                margin: '1.15rem 0 0',
                padding: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem',
              }}
            >
              {book.points.map((pt) => (
                <li
                  key={pt}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.6rem',
                    fontFamily: 'var(--font-sans)',
                    fontSize: 'clamp(0.84rem, 1.15vw, 0.94rem)',
                    lineHeight: 1.5,
                    color: 'var(--color-ink-silver)',
                  }}
                >
                  <span aria-hidden style={{ flex: '0 0 auto', color: 'var(--color-gold)' }}>
                    ·
                  </span>
                  {pt}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
}
