'use client';

import { HeroType } from '@/components/hero/hero-type';
import { EnterOverlay } from '@/components/ui/enter-overlay';
import { SoundToggle } from '@/components/ui/sound-toggle';
import { ConversionCTA } from '@/components/ui/conversion-cta';
import { ScrollCue } from '@/components/ui/scroll-cue';
import { CursorLight } from '@/components/ui/cursor-light';

/**
 * HeroSection (architecture §1, §5; hero storyboard — Chapter 1 "The Arrival").
 *
 * Composes the DOM overlays that ride ABOVE the persistent film for the arrival
 * hero. Everything here is fixed-position and layered by z-index over the canvas;
 * the film itself (subject, light, dust, atmosphere) is rendered on the canvas,
 * not here. Layer order (low → high):
 *
 *   cursor light (5) → hero type (15) → scroll cue (20) → CTA (25) →
 *   sound toggle (30) → enter overlay (40, the threshold, dismisses itself)
 *
 * These are the conversion + wayfinding + ceremony affordances of Scene 1–7; the
 * reveal beats themselves are authored in the storyboard and driven on the canvas.
 */
export function HeroSection() {
  return (
    <>
      <CursorLight />
      <HeroType />
      <ScrollCue />
      <ConversionCTA />
      <SoundToggle />
      <EnterOverlay />
    </>
  );
}
