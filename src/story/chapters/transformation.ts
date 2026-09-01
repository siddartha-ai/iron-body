import type { Chapter } from '@/story/schema';
import { DISCIPLINE_TRANSFORM, TRANSFORM_LEGACY, keyframeAt } from '@/story/transitions';

/**
 * Chapter 3 — "Transformation" (narrative architecture Ch3 — the emotional core;
 * architecture §6 — "real-time shader dissolve").
 *
 * The turn: the grind pays off. Warmth returns, the fog clears, the camera
 * exhales into a slow dolly-out, and the frame opens from severity into arrival.
 * Opens on the shared DISCIPLINE_TRANSFORM boundary and closes on the shared
 * TRANSFORM_LEGACY boundary — both seams invisible by construction.
 *
 * M2 SCOPE — SPINE ONLY. The signature Transformation MECHANIC (two PhotoLayers
 * — before/after — cross-dissolved by local progress, the `blend` channel driven
 * 0→1; architecture §6, roadmap §M3) is deliberately NOT built here: `blend`
 * stays at 1 on the single placeholder `coach-hero` layer, and the schema's
 * `photo.blend` field is already the reserved seam the M3 dissolve will drive.
 * This keeps the chapter traversable and seamless now, with the transformation
 * beat's real content landing in M3. Keyframes are LOCAL 0..1; range is assigned
 * centrally in story/compose.
 */
export const transformationChapter: Chapter = {
  id: 'transformation',
  label: 'Transformation',
  range: [0.42, 0.66],
  keyframes: [
    // 0.00 — hand-off from Discipline (shared boundary).
    keyframeAt(0, 'atlasInOut', DISCIPLINE_TRANSFORM),
    // 0.38 — the change begins to emerge: warmth building, rim still carrying tension.
    keyframeAt(0.38, 'atlasInOut', {
      camera: { position: { x: 0.02, y: 0.03, z: 4.75 }, lookAt: { x: 0, y: 0.06, z: 0 }, fov: 39 },
      lighting: {
        key: { color: [1, 0.84, 0.64], intensity: 1.2 },
        rim: { color: [0.52, 0.69, 1], intensity: 0.82 },
        fill: { color: [0.49, 0.5, 0.55], intensity: 0.18 },
      },
      fog: { color: [0.02, 0.022, 0.03], density: 0.22 },
      dof: { focusDistance: 4.75, aperture: 1.65 },
      particles: { emission: 0.55, drift: 0.46 },
      // M3: this is where the before/after PhotoLayers begin to cross-dissolve.
      photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
      post: { bloom: 0.52, vignette: 0.5, grain: 0.07 },
    }),
    // 0.68 — the change lands: warmth blooms, air opens, camera pulls back.
    keyframeAt(0.68, 'atlasOut', {
      camera: { position: { x: 0, y: 0.045, z: 5.15 }, lookAt: { x: 0, y: 0.075, z: 0 }, fov: 41 },
      lighting: {
        key: { color: [1, 0.86, 0.67], intensity: 1.3 },
        rim: { color: [0.55, 0.71, 1], intensity: 0.68 },
        fill: { color: [0.5, 0.5, 0.55], intensity: 0.22 },
      },
      fog: { color: [0.02, 0.022, 0.032], density: 0.17 },
      dof: { focusDistance: 5.15, aperture: 1.4 },
      particles: { emission: 0.42, drift: 0.36 },
      photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
      post: { bloom: 0.51, vignette: 0.45, grain: 0.06 },
    }),
    // 1.00 — hand-off into Legacy (shared boundary: the resolved exhale).
    keyframeAt(1, 'atlasOut', TRANSFORM_LEGACY),
  ],
};
