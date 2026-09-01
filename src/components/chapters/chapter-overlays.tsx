'use client';

import { DisciplineChapter } from '@/components/chapters/discipline-chapter';
import { TransformationChapter } from '@/components/chapters/transformation-chapter';
import { LegacyChapter } from '@/components/chapters/legacy-chapter';
import { DecisionChapter } from '@/components/chapters/decision-chapter';

/**
 * ChapterOverlays (architecture §11 — `components/chapters/` "per-chapter DOM
 * typography/content").
 *
 * The single DOM home for the story chapters' typography that rides above the
 * persistent film. Each member is fixed-position, pointer-transparent, presence-
 * windowed to its own chapter range, and self-gating (reveals after the arrival,
 * honors reduced motion), so mount order here does not matter — the film logic
 * on the canvas is unaffected either way.
 *
 * Grouped separately from HeroSection (the Chapter 1 arrival ceremony) and
 * ExperienceChrome (journey-wide wayfinding/agency): this layer is the CONTENT of
 * Chapters 2–5. M3 fills it incrementally — Ch2 "Discipline", Ch3
 * "Transformation", Ch4 "Legacy", and Ch5 "Decision" (the direct-address close) —
 * now all mounted here, WITHOUT ever touching the SiteExperience root. The
 * signature CANVAS mechanics some chapters carry (Ch2 scroll-scrubbed video, Ch3
 * before/after dissolve) remain deferred to later asset chunks; this file owns
 * only the DOM typography/content band.
 */
export function ChapterOverlays() {
  return (
    <>
      <DisciplineChapter />
      <TransformationChapter />
      <LegacyChapter />
      <DecisionChapter />
    </>
  );
}
