'use client';

import { PersonalizationController } from '@/systems/personalization-controller';
import { ChapterProgress } from '@/components/ui/chapter-progress';
import { GoalSelector } from '@/components/ui/goal-selector';
import { JourneyControls } from '@/components/ui/journey-controls';

/**
 * ExperienceChrome (roadmap §M2 — wayfinding + agency + personalization; the DOM
 * half of M2).
 *
 * A single mount point for the M2 chrome that rides above the film: the
 * (non-visual) PersonalizationController that hydrates and persists who the
 * visitor is, and the three overlays that give them orientation and agency — the
 * wayfinding rail, the goal selector, and the journey controls.
 *
 * Grouped separately from the M1 HeroSection (Chapter 1 ceremony) and from
 * DomControllers (the runtime), so each layer stays legible: HeroSection is the
 * arrival; ExperienceChrome is the journey-wide wayfinding and personalization.
 * All members are fixed-position and self-gating (they reveal after the arrival
 * and honor reduced motion), so mount order here does not matter.
 */
export function ExperienceChrome() {
  return (
    <>
      <PersonalizationController />
      <ChapterProgress />
      <GoalSelector />
      <JourneyControls />
    </>
  );
}
