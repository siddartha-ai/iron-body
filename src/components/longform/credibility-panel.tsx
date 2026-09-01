'use client';

import { content } from '@/content';
import {
  lfEyebrowStyle,
  lfHeadlineStyle,
  lfLedeStyle,
  lfHeaderBlockStyle,
} from './long-form-shared';

/**
 * CredibilityPanel — "Ten years, distilled" (M7; Hybrid Spine → Chapter 2
 * DISCIPLINE, first informational beat). The credibility strip that opens the
 * chapter's business content: the coach's headline promise plus four hard stats
 * (10+ years, 15 pillars, 1:1, 3-month minimum), read verbatim from
 * `content.longForm.credibility` — no figure is invented or rounded here.
 *
 * Short by design (a headline, a lede, four figures), so it renders as a plain
 * centered block — no self-scroll region, pointer-transparent — and the chapter
 * section owns its fade/parallax like any other beat.
 */

export const CREDIBILITY_HEADING_ID = 'lf-credibility-heading';

const credibility = content.longForm.credibility;

export function CredibilityPanel() {
  return (
    <div style={{ width: '100%', maxWidth: 'min(66rem, 92vw)', marginInline: 'auto' }}>
      <div style={lfHeaderBlockStyle}>
        <span style={lfEyebrowStyle}>{credibility.eyebrow}</span>
        <h2 id={CREDIBILITY_HEADING_ID} style={lfHeadlineStyle}>
          {credibility.headline}
        </h2>
        <p style={lfLedeStyle}>{credibility.lede}</p>
      </div>

      <dl
        style={{
          margin: 'clamp(2rem, 4vw, 3.2rem) 0 0',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(8.5rem, 1fr))',
          gap: 'clamp(1.25rem, 3vw, 2.5rem)',
          textAlign: 'center',
        }}
      >
        {credibility.stats.map((s) => (
          <div key={s.id}>
            <dt
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 400,
                lineHeight: 1,
                fontSize: 'clamp(2.4rem, 5.5vw, 3.6rem)',
                color: 'var(--color-gold-bright)',
                textShadow: '0 2px 30px rgba(0,0,0,0.5)',
              }}
            >
              {s.value}
            </dt>
            <dd
              style={{
                margin: '0.75rem 0 0',
                fontFamily: 'var(--font-sans)',
                fontSize: 'clamp(0.62rem, 1vw, 0.72rem)',
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                color: 'var(--color-ink-muted)',
                textShadow: '0 1px 16px rgba(0,0,0,0.5)',
              }}
            >
              {s.label}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
