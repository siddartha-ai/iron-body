'use client';

import { Suspense } from 'react';
import { EnvironmentSystem } from '@/three/environment/environment-system';
import { LightingSystem } from '@/three/lighting/lighting-system';
import { CameraSystem } from '@/three/camera/camera-system';
import { ParticleSystem } from '@/three/particles/particle-system';
import { PhotoSystem } from '@/three/photo/photo-system';
import { PostProcessing } from '@/three/effects/post-processing';
import { PerformanceManager } from '@/systems/performance-manager';
import { StoryboardBinder } from '@/three/storyboard-binder';

/**
 * SceneRoot (architecture §1 — the scene graph the Director drives).
 *
 * Composes every system as siblings under the persistent canvas. Mount order is
 * meaningful: the DirectorDriver (mounted by ExperienceCanvas, ABOVE this) runs
 * its frame callback first and publishes the WorldState; then these systems, in
 * order, read that world at frame priority 0; finally the EffectComposer renders
 * at its own higher priority. Every system reads the world (and input) — never
 * each other — keeping the whole thing replaceable (one-directional coordination).
 *
 * The hero (PhotoSystem) loads textures/video asynchronously, so it sits behind
 * a Suspense boundary with a null fallback: the rest of the world (atmosphere,
 * light, dust) renders from frame one and the subject dissolves in from black as
 * its assets arrive — the loading is hidden inside the narrative (Scene 1).
 */
export function SceneRoot() {
  return (
    <>
      {/*
        Goal-conditioned storyboard swap (M2). Non-visual, not in the frame loop;
        lives here only because it needs the in-canvas Director (context does not
        cross the R3F boundary). Adding it as a sibling is the intended M2
        integration seam — no M1 system's behavior changes.
      */}
      <StoryboardBinder />
      <PerformanceManager />
      <EnvironmentSystem />
      <LightingSystem />
      <CameraSystem />
      <ParticleSystem />
      <Suspense fallback={null}>
        <PhotoSystem />
      </Suspense>
      <PostProcessing />
    </>
  );
}
