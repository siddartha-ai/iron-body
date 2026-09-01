'use client';

import { content } from '@/content';
import {
  lfEyebrowStyle,
  lfHeadlineStyle,
  lfLedeStyle,
  lfHeaderBlockStyle,
} from './long-form-shared';

/**
 * AudiencesPanel — "Who it's for: Built for people who lead." (M7; Hybrid Spine →
 * Chapter 3 TRANSFORMATION, first informational beat). Renders the FOUR
 * source-supported audience segments from `content.longForm.audiences` plus the
 * "small, deliberate roster" investment note — no segment is invented or added.
 *
 * Four short segments, so it renders as a plain centered grid (no self-scroll,
 * pointer-transparent); the chapter section owns the fade/parallax.
 */

export const AUDIENCES_HEADING_ID = 'lf-audiences-heading';

const audiences = content.longForm.audiences;

export function AudiencesPanel() {
  return (
    <div style={{ width: '100%', maxWidth: 'min(68rem, 92vw)', marginInline: 'auto' }}>
      <div style={lfHeaderBlockStyle}>
        <span style={lfEyebrowStyle}>{audiences.eyebrow}</span>
        <h2 id={AUDIENCES_HEADING_ID} style={lfHeadlineStyle}>
          {audiences.headline}
        </h2>
        <p style={lfLedeStyle}>{audiences.lede}</p>
      </div>

      <ul
        style={{
          listStyle: 'none',
          margin: 'clamp(1.9rem, 4vw, 3rem) 0 0',
          padding: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 15.5rem), 1fr))',
          gap: 'clamp(1rem, 2.4vw, 1.9rem)',
          textAlign: 'left',
        }}
      >
        {audiences.items.map((seg) => (
          <li
            key={seg.id}
            style={{
              paddingTop: '1.05rem',
              borderTop: '1px solid rgba(201,162,75,0.34)',
            }}
          >
            <h3
              style={{
                margin: 0,
                fontFamily: 'var(--font-display)',
                fontWeight: 400,
                lineHeight: 1.2,
                fontSize: 'clamp(1.12rem, 1.7vw, 1.4rem)',
                color: 'var(--color-ink)',
                textShadow: '0 1px 20px rgba(0,0,0,0.5)',
              }}
            >
              {seg.title}
            </h3>
            <p
              style={{
                margin: '0.55rem 0 0',
                fontFamily: 'var(--font-sans)',
                fontSize: 'clamp(0.88rem, 1.3vw, 1rem)',
                lineHeight: 1.55,
                color: 'var(--color-ink-silver)',
                textShadow: '0 1px 18px rgba(0,0,0,0.5)',
              }}
            >
              {seg.detail}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
