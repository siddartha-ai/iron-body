'use client';

import { CanvasMount } from '@/three/canvas/canvas-mount';
import { SceneRoot } from '@/three/scene-root';
import { DomControllers } from '@/components/layout/dom-controllers';
import { ScrollContainer } from '@/components/layout/scroll-container';
import { HeroSection } from '@/components/hero/hero-section';
import { ChapterOverlays } from '@/components/chapters/chapter-overlays';
import { ExperienceChrome } from '@/components/layout/experience-chrome';
import { ConversionSurface } from '@/components/conversion/conversion-surface';
import { ConversionExpressDock } from '@/components/conversion/conversion-express-dock';
import { ConversionInfoTrigger } from '@/components/conversion/conversion-info-trigger';
import { CHAPTER_SEQUENCE } from '@/story/compose';

/**
 * Total scroll-track height for the full five-chapter journey (M2).
 *
 * M1 tuned the arrival reveal to scrub across ScrollContainer's 320vh track — a
 * physical scroll range of 320 − 100vh viewport = 220vh at progress [0,1].
 * Arrival now occupies only the first slice (`arrivalWidth`, 0.2) of the GLOBAL
 * timeline, so to keep that LOCKED arrival pacing byte-for-byte we solve for the
 * total height H whose arrival share equals the original 220vh:
 *
 *     arrivalWidth × (H − 100) = 320 − 100   ⇒   H = 100 + 220 / arrivalWidth
 *
 * That preserves the M1 arrival exactly and hands the four new chapters
 * proportional room. Derived from the composed range so it self-corrects if the
 * pacing is ever re-authored — this is the "later chapters extend it" seam
 * ScrollContainer left open, not a change to any locked system.
 */
const VIEWPORT_VH = 100;
const ARRIVAL_TRACK_VH = 320; // mirrors ScrollContainer HERO_TRACK_VH (M1-locked arrival scrub)
const arrivalWidth = CHAPTER_SEQUENCE[0]!.range[1] - CHAPTER_SEQUENCE[0]!.range[0];
const JOURNEY_TRACK_VH = Math.round(VIEWPORT_VH + (ARRIVAL_TRACK_VH - VIEWPORT_VH) / arrivalWidth);

/**
 * SiteExperience (architecture §1 — assembles the whole persistent-canvas app).
 *
 * The single client entry that composes the three layers of the experience:
 *
 *   1. CanvasMount → ExperienceCanvas → SceneRoot — the ONE persistent WebGL
 *      film, fixed behind everything. SceneRoot is injected as the canvas's
 *      children so every system mounts inside the WorldProvider and reads the
 *      Director's world state.
 *   2. DomControllers — the browser-side runtime (Lenis scroll authority, input,
 *      audio, asset loader, reduced-motion). Non-visual; bridges via the stores.
 *   3. ScrollContainer + HeroSection — the tall scroll track that gives Lenis its
 *      range, and the DOM overlays (type, CTA, ceremony, cues) that ride above
 *      the film.
 *   4. ChapterOverlays — the M3 story layer: per-chapter DOM typography/content
 *      for Chapters 2–5 (Ch2 "Discipline" first), presence-windowed to each
 *      chapter's range and riding above the same persistent film.
 *   5. ExperienceChrome — the M2 journey layer: personalization + wayfinding rail,
 *      goal selector, and agency controls, riding above the whole five-chapter
 *      film (self-gating, so it stays out of the way during the arrival).
 *
 * M1 delivered the vertical slice (one chapter, "The Arrival"); M2 extends the
 * spine to all five chapters and adds wayfinding, agency, and personalization on
 * top of the same persistent canvas. M3 fills the story chapters' content on the
 * ChapterOverlays layer, incrementally, without touching the systems below it.
 *
 *   6. ConversionSurface + ConversionExpressDock + ConversionInfoTrigger — the M4
 *      conversion layer. The surface is the accessible, intent-routed overlay opened
 *      through `useConversionStore` (and via the M1 "Begin" pill's `atlas:begin` seam);
 *      the express dock (chunk 5) is the persistent, chapter-aware pair of express CTAs
 *      — skip-to-apply and the low-commitment lead path; the info trigger (chunk 6) is
 *      the persistent, findable entry to the rational-brain program/process/pricing
 *      surface. All three route INTO that same surface. They are additive and
 *      self-gating: the surface renders nothing until an intent is expressed, and both
 *      the dock and the info trigger defer to the arrival reveal and retire in the
 *      Decision chapter, so the film below is untouched at rest.
 */
export function SiteExperience() {
  return (
    <>
      <CanvasMount>
        <SceneRoot />
      </CanvasMount>

      <DomControllers />

      <ScrollContainer heightVh={JOURNEY_TRACK_VH}>
        <HeroSection />
      </ScrollContainer>

      <ChapterOverlays />

      <ExperienceChrome />

      <ConversionExpressDock />
      <ConversionInfoTrigger />
      <ConversionSurface />
    </>
  );
}
