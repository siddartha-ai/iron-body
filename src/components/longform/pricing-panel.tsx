'use client';

import { useRef } from 'react';
import { content } from '@/content';
import { useConversionStore } from '@/stores/conversion-store';
import {
  lfEyebrowStyle,
  lfHeadlineStyle,
  lfLedeStyle,
  lfScrollRegionStyle,
  lfHeaderBlockStyle,
  useOverflowScroll,
} from './long-form-shared';

/**
 * PricingPanel — "Two ways to work together." (M7; Hybrid Spine → Chapter 3
 * TRANSFORMATION, second informational beat). Renders the TWO real tiers from
 * `content.longForm.pricing` exactly as stated — Core Coaching ($200 / ฿6,900,
 * monthly · cancel anytime) and the Full Scope Optimization Protocol ($2,000 /
 * ฿69,000, 3-month minimum, application only) — with the "seats limited by design"
 * note. No price, cadence, commitment or inclusion is invented or rounded.
 *
 * CRITICAL: each tier's CTA opens the ONE existing conversion system via
 * `useConversionStore.getState().openConversion(tier.ctaIntent)` — Core → 'consult',
 * FSOP → 'apply'. This panel creates NO second modal, conversion state, or flow;
 * it is just another entry point into the surface every other CTA already uses.
 *
 * Scrolls its own overflow (two tiers with six inclusions each exceed a phone
 * viewport) via the sanctioned `useOverflowScroll` opt-out; the CTAs inherit the
 * region's `pointer-events:auto` and the global keyboard `:focus-visible` ring.
 */

export const PRICING_HEADING_ID = 'lf-pricing-heading';

const pricing = content.longForm.pricing;

/** Open the shared conversion surface with the tier's own intent (no new flow). */
function openTier(intent: (typeof pricing.tiers)[number]['ctaIntent']): void {
  useConversionStore.getState().openConversion(intent);
}

export function PricingPanel() {
  const scrollRef = useRef<HTMLDivElement>(null);
  useOverflowScroll(scrollRef);

  return (
    <div ref={scrollRef} style={lfScrollRegionStyle}>
      <div style={lfHeaderBlockStyle}>
        <span style={lfEyebrowStyle}>{pricing.eyebrow}</span>
        <h2 id={PRICING_HEADING_ID} style={lfHeadlineStyle}>
          {pricing.headline}
        </h2>
        <p style={lfLedeStyle}>{pricing.lede}</p>
      </div>

      <div
        style={{
          margin: 'clamp(1.9rem, 4vw, 2.8rem) 0 0',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 20rem), 1fr))',
          gap: 'clamp(1.1rem, 2.4vw, 1.9rem)',
          alignItems: 'stretch',
        }}
      >
        {pricing.tiers.map((tier) => {
          const featured = tier.featured === true;
          return (
            <section
              key={tier.id}
              aria-label={tier.name}
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: 'clamp(1.5rem, 3vw, 2.2rem)',
                borderRadius: '14px',
                border: featured
                  ? '1px solid rgba(201,162,75,0.55)'
                  : '1px solid rgba(255,255,255,0.1)',
                background: featured
                  ? 'linear-gradient(180deg, rgba(201,162,75,0.08) 0%, rgba(10,10,11,0.6) 100%)'
                  : 'linear-gradient(180deg, rgba(255,255,255,0.02) 0%, rgba(2,2,3,0.5) 100%)',
                boxShadow: featured ? 'inset 0 1px 0 rgba(228,192,106,0.15)' : 'none',
              }}
            >
              <div
                style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', flexWrap: 'wrap' }}
              >
                <h3
                  style={{
                    margin: 0,
                    fontFamily: 'var(--font-display)',
                    fontWeight: 400,
                    lineHeight: 1.15,
                    fontSize: 'clamp(1.3rem, 2.2vw, 1.7rem)',
                    color: 'var(--color-ink)',
                  }}
                >
                  {tier.name}
                </h3>
                {tier.tag ? (
                  <span
                    style={{
                      fontFamily: 'var(--font-sans)',
                      fontSize: '0.58rem',
                      letterSpacing: '0.18em',
                      textTransform: 'uppercase',
                      color: 'var(--color-gold)',
                      border: '1px solid rgba(201,162,75,0.5)',
                      borderRadius: '999px',
                      padding: '0.16rem 0.55rem',
                    }}
                  >
                    {tier.tag}
                  </span>
                ) : null}
              </div>

              <div
                style={{
                  margin: '1rem 0 0',
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: '0.5rem',
                }}
              >
                <span
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 400,
                    fontSize: 'clamp(2rem, 4.5vw, 2.8rem)',
                    lineHeight: 1,
                    color: 'var(--color-gold-bright)',
                  }}
                >
                  {tier.priceUsd}
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-sans)',
                    fontSize: 'clamp(0.82rem, 1.2vw, 0.95rem)',
                    color: 'var(--color-ink-muted)',
                  }}
                >
                  {tier.priceThb} · {tier.cadence}
                </span>
              </div>

              <p
                style={{
                  margin: '0.55rem 0 0',
                  fontFamily: 'var(--font-sans)',
                  fontSize: '0.78rem',
                  letterSpacing: '0.03em',
                  color: 'var(--color-ink-muted)',
                }}
              >
                {tier.commitment}
              </p>

              <p
                style={{
                  margin: '1.15rem 0 0',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 'clamp(0.9rem, 1.3vw, 1rem)',
                  lineHeight: 1.55,
                  color: 'var(--color-ink-silver)',
                }}
              >
                {tier.summary}
              </p>

              <ul
                style={{
                  listStyle: 'none',
                  margin: '1.25rem 0 0',
                  padding: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                }}
              >
                {tier.inclusions.map((inc) => (
                  <li
                    key={inc}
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
                      ✓
                    </span>
                    {inc}
                  </li>
                ))}
              </ul>

              <div style={{ marginTop: 'auto', paddingTop: '1.6rem' }}>
                <button
                  type="button"
                  onClick={() => openTier(tier.ctaIntent)}
                  style={{
                    appearance: 'none',
                    cursor: 'pointer',
                    width: '100%',
                    padding: '0.85rem 1.4rem',
                    borderRadius: '999px',
                    fontFamily: 'var(--font-sans)',
                    fontSize: '0.82rem',
                    letterSpacing: '0.16em',
                    textTransform: 'uppercase',
                    border: '1px solid rgba(201,162,75,0.6)',
                    background: featured
                      ? 'linear-gradient(180deg, var(--color-gold) 0%, #a9822f 100%)'
                      : 'transparent',
                    color: featured ? '#120d03' : 'var(--color-gold-bright)',
                    transition: 'background var(--ease-out), color var(--ease-out)',
                  }}
                >
                  {tier.ctaLabel}
                </button>
              </div>
            </section>
          );
        })}
      </div>

      <p
        style={{
          margin: 'clamp(1.4rem, 3vw, 2rem) auto 0',
          maxWidth: '52ch',
          textAlign: 'center',
          fontFamily: 'var(--font-sans)',
          fontSize: '0.85rem',
          lineHeight: 1.55,
          fontStyle: 'italic',
          color: 'var(--color-ink-muted)',
        }}
      >
        {pricing.note}
      </p>
    </div>
  );
}
