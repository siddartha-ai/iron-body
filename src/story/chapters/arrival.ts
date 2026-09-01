import type { Chapter } from '@/story/schema';

/**
 * Chapter 1 — "The Arrival" (architecture §3; hero storyboard; cinematic
 * language). THE reveal, authored as data the Director samples every frame.
 *
 * The seven beats of the reveal map onto local progress 0→1 within this chapter:
 *
 *   Scene 1 (0.00) — full dark + floating dust + faint heartbeat. Sensory
 *                    deprivation so the first light and first bass land hard.
 *   Scene 2 (0.12) — a single warm key reveals only the SHOULDER.
 *   Scene 3 (0.28) — the CHEST becomes visible; cool rim begins separating him
 *                    from the black.
 *   Scene 4 (0.45) — the FACE is revealed; rack-focus pulls to it; the subtle
 *                    breath (video cinemagraph + 2.5D micro-breath) lands here.
 *   Scene 5 (0.62) — camera PULLS BACK to the full physique; fog dissipates;
 *                    reveal completes and the pre-rendered video HANDS OFF to the
 *                    live 2.5D layer (blend 0→1), the seam hidden in the dark +
 *                    bloom, synced to the audio swell.
 *   Scene 6 (0.80) — large cinematic TYPOGRAPHY settles in (DOM), no flash.
 *   Scene 7 (1.00) — the frame is calm and alive; the viewer begins to scroll.
 *
 * Lighting is warm key + cool rim + soft fill (chiaroscuro). Camera uses a long
 * lens (low fov) that compresses/flatters, a slow dolly-in through the reveal,
 * then a motivated dolly-out for the full-body payoff. Nothing snaps — every
 * approach uses a bespoke weighted easing.
 *
 * For M1 this is the ONLY chapter, so it owns the whole [0,1] scroll range.
 * When later chapters are authored they will subdivide that range; this file
 * does not change.
 */
export const arrivalChapter: Chapter = {
  id: 'arrival',
  label: 'The Arrival',
  range: [0, 1],
  keyframes: [
    // Scene 1 — full dark, dust, heartbeat. The world before the man.
    {
      at: 0,
      easing: 'atlasReveal',
      camera: { position: { x: 0, y: 0, z: 4.2 }, lookAt: { x: 0, y: 0.05, z: 0 }, fov: 34 },
      lighting: {
        key: { color: [1, 0.82, 0.62], intensity: 0.05 },
        rim: { color: [0.55, 0.7, 1], intensity: 0 },
        fill: { color: [0.5, 0.5, 0.55], intensity: 0.02 },
      },
      fog: { color: [0.02, 0.02, 0.025], density: 0.42 },
      dof: { focusDistance: 4.2, aperture: 2.2 },
      particles: { emission: 0.25, drift: 0.3 },
      photo: { activeLayerId: 'coach-hero', blend: 0, revealMask: 0 },
      post: { bloom: 0.15, vignette: 0.75, grain: 0.09 },
      audio: [{ cueId: 'heartbeat', volume: 0.3 }],
    },
    // Scene 2 — the shoulder. First warm light.
    {
      at: 0.12,
      easing: 'atlasReveal',
      camera: { position: { x: 0.05, y: 0, z: 4.05 }, lookAt: { x: 0.05, y: 0.1, z: 0 }, fov: 34 },
      lighting: {
        key: { color: [1, 0.82, 0.62], intensity: 0.5 },
        rim: { color: [0.55, 0.7, 1], intensity: 0.1 },
        fill: { color: [0.5, 0.5, 0.55], intensity: 0.04 },
      },
      fog: { color: [0.02, 0.02, 0.025], density: 0.36 },
      dof: { focusDistance: 4.0, aperture: 2.1 },
      particles: { emission: 0.35, drift: 0.35 },
      photo: { activeLayerId: 'coach-hero', blend: 0, revealMask: 0.18 },
      post: { bloom: 0.25, vignette: 0.7, grain: 0.085 },
      audio: [{ cueId: 'heartbeat', volume: 0.34 }],
    },
    // Scene 3 — the chest. Cool rim begins to carve him from the dark.
    {
      at: 0.28,
      easing: 'atlasReveal',
      camera: {
        position: { x: 0.03, y: 0.02, z: 3.85 },
        lookAt: { x: 0.02, y: 0.12, z: 0 },
        fov: 35,
      },
      lighting: {
        key: { color: [1, 0.83, 0.63], intensity: 0.9 },
        rim: { color: [0.55, 0.7, 1], intensity: 0.35 },
        fill: { color: [0.5, 0.5, 0.55], intensity: 0.08 },
      },
      fog: { color: [0.02, 0.02, 0.028], density: 0.3 },
      dof: { focusDistance: 3.85, aperture: 2.0 },
      particles: { emission: 0.45, drift: 0.4 },
      photo: { activeLayerId: 'coach-hero', blend: 0, revealMask: 0.42 },
      post: { bloom: 0.35, vignette: 0.62, grain: 0.08 },
      audio: [{ cueId: 'heartbeat', volume: 0.4 }],
    },
    // Scene 4 — the face. Rack focus pulls to the eyes; the breath lands.
    {
      at: 0.45,
      easing: 'atlasInOut',
      camera: { position: { x: 0, y: 0.06, z: 3.65 }, lookAt: { x: 0, y: 0.32, z: 0 }, fov: 36 },
      lighting: {
        key: { color: [1, 0.84, 0.65], intensity: 1.2 },
        rim: { color: [0.55, 0.72, 1], intensity: 0.6 },
        fill: { color: [0.5, 0.5, 0.55], intensity: 0.14 },
      },
      fog: { color: [0.02, 0.021, 0.03], density: 0.24 },
      dof: { focusDistance: 3.5, aperture: 2.4 },
      particles: { emission: 0.5, drift: 0.42 },
      photo: { activeLayerId: 'coach-hero', blend: 0, revealMask: 0.68 },
      post: { bloom: 0.45, vignette: 0.55, grain: 0.075 },
      audio: [{ cueId: 'heartbeat', volume: 0.46 }],
    },
    // Scene 5 — the pull-back. Full physique; reveal completes; video → 2.5D.
    {
      at: 0.62,
      easing: 'atlasOut',
      camera: { position: { x: 0, y: 0.02, z: 5.2 }, lookAt: { x: 0, y: 0.05, z: 0 }, fov: 40 },
      lighting: {
        key: { color: [1, 0.85, 0.66], intensity: 1.35 },
        rim: { color: [0.55, 0.73, 1], intensity: 0.8 },
        fill: { color: [0.5, 0.5, 0.55], intensity: 0.2 },
      },
      fog: { color: [0.02, 0.022, 0.032], density: 0.18 },
      dof: { focusDistance: 5.2, aperture: 1.6 },
      particles: { emission: 0.55, drift: 0.45 },
      photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
      post: { bloom: 0.55, vignette: 0.5, grain: 0.07 },
      audio: [{ cueId: 'swell', volume: 0.6 }],
    },
    // Scene 6 — typography settles (DOM). The frame is composed and alive.
    {
      at: 0.8,
      easing: 'atlasSettle',
      camera: { position: { x: 0, y: 0.02, z: 5.0 }, lookAt: { x: 0, y: 0.05, z: 0 }, fov: 40 },
      lighting: {
        key: { color: [1, 0.85, 0.66], intensity: 1.3 },
        rim: { color: [0.55, 0.73, 1], intensity: 0.75 },
        fill: { color: [0.5, 0.5, 0.55], intensity: 0.2 },
      },
      fog: { color: [0.02, 0.022, 0.032], density: 0.16 },
      dof: { focusDistance: 5.0, aperture: 1.4 },
      particles: { emission: 0.5, drift: 0.4 },
      photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
      post: { bloom: 0.5, vignette: 0.48, grain: 0.06 },
      audio: [{ cueId: 'ambient', volume: 0.4 }],
    },
    // Scene 7 — steady, alive, inviting the first scroll into the journey.
    {
      at: 1,
      easing: 'atlasInOut',
      camera: { position: { x: 0, y: 0.03, z: 4.9 }, lookAt: { x: 0, y: 0.06, z: 0 }, fov: 40 },
      lighting: {
        key: { color: [1, 0.85, 0.66], intensity: 1.28 },
        rim: { color: [0.55, 0.73, 1], intensity: 0.72 },
        fill: { color: [0.5, 0.5, 0.55], intensity: 0.2 },
      },
      fog: { color: [0.02, 0.022, 0.032], density: 0.15 },
      dof: { focusDistance: 4.9, aperture: 1.4 },
      particles: { emission: 0.48, drift: 0.4 },
      photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
      post: { bloom: 0.48, vignette: 0.46, grain: 0.06 },
      audio: [{ cueId: 'ambient', volume: 0.4 }],
    },
  ],
};
