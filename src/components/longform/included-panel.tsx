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
 * IncludedPanel — "What's included: Everything the work requires." (M7; Hybrid
 * Spine → Chapter 2 DISCIPLINE, closing informational beat). Renders ALL SIXTEEN
 * source-supported inclusions from `content.longForm.included` as a checklist —
 * the full list, never truncated to make the section shorter.
 *
 * Scrolls its own overflow (sixteen lines exceed a phone viewport) via the
 * sanctioned `useOverflowScroll` opt-out; a plain <ul> so screen readers announce
 * the item count.
 */

export const INCLUDED_HEADING_ID = 'lf-included-heading';

const included = content.longForm.included;

export function IncludedPanel() {
  const scrollRef = useRef<HTMLDivElement>(null);
  useOverflowScroll(scrollRef);

  return (
    <div ref={scrollRef} style={lfScrollRegionStyle}>
      <div style={lfHeaderBlockStyle}>
        <span style={lfEyebrowStyle}>{included.eyebrow}</span>
        <h2 id={INCLUDED_HEADING_ID} style={lfHeadlineStyle}>
          {included.headline}
        </h2>
        <p style={lfLedeStyle}>{included.lede}</p>
      </div>

      <ul
        style={{
          listStyle: 'none',
          margin: 'clamp(1.8rem, 4vw, 2.8rem) 0 0',
          padding: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 24rem), 1fr))',
          gap: 'clamp(0.75rem, 1.8vw, 1.15rem)',
        }}
      >
        {included.items.map((item) => (
          <li
            key={item.id}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.7rem',
              paddingBottom: '0.75rem',
              borderBottom: '1px solid rgba(255,255,255,0.06)',
            }}
          >
            <span
              aria-hidden
              style={{
                flex: '0 0 auto',
                marginTop: '0.15rem',
                fontSize: '0.85rem',
                lineHeight: 1,
                color: 'var(--color-gold)',
              }}
            >
              ✓
            </span>
            <span
              style={{
                fontFamily: 'var(--font-sans)',
                fontSize: 'clamp(0.88rem, 1.25vw, 1rem)',
                lineHeight: 1.5,
                color: 'var(--color-ink-silver)',
                textShadow: '0 1px 18px rgba(0,0,0,0.5)',
              }}
            >
              {item.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
