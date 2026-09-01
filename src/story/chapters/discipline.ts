import type { Chapter } from '@/story/schema';
import { ARRIVAL_EXIT, DISCIPLINE_TRANSFORM, keyframeAt } from '@/story/transitions';

/**
 * Chapter 2 — "Discipline" (narrative architecture Ch2; architecture §6).
 *
 * The work behind the physique: controlled, severe, unglamorous. Where the
 * Arrival revealed WHO, Discipline reveals the COST. The camera leans in, the
 * warm key hardens and cools a shade, the cool rim sharpens the edges, and
 * chalk/sweat dust thickens in the beam. It opens on precisely the Arrival's
 * final frame (ARRIVAL_EXIT) and closes on the shared DISCIPLINE_TRANSFORM
 * boundary, so both seams are physically invisible (see story/transitions.ts).
 *
 * M2 SCOPE — this is the STRUCTURAL SPINE of the chapter: camera / light /
 * atmosphere that establish the mood and carry the seamless traversal. The
 * cinematic CONTENT of Discipline — the scroll-scrubbed training footage and its
 * rest beat (architecture §6; roadmap §M3) — is authored in M3 over this spine;
 * the placeholder `coach-hero` layer backs the frame until then. Keyframes are
 * in LOCAL 0..1 space; the global range is assigned centrally in story/compose.
 */
export const disciplineChapter: Chapter = {
  id: 'discipline',
  label: 'Discipline',
  range: [0.2, 0.42],
  keyframes: [
    // 0.00 — hand-off from the Arrival (shared boundary; do not edit in place).
    keyframeAt(0, 'atlasInOut', ARRIVAL_EXIT),
    // 0.40 — settling into the work: the camera eases in, dust begins to rise.
    keyframeAt(0.4, 'atlasInOut', {
      camera: { position: { x: 0.02, y: 0.02, z: 4.7 }, lookAt: { x: 0, y: 0.06, z: 0 }, fov: 39 },
      lighting: {
        key: { color: [1, 0.84, 0.64], intensity: 1.22 },
        rim: { color: [0.52, 0.7, 1], intensity: 0.8 },
        fill: { color: [0.49, 0.5, 0.55], intensity: 0.18 },
      },
      fog: { color: [0.02, 0.022, 0.031], density: 0.19 },
      dof: { focusDistance: 4.7, aperture: 1.6 },
      particles: { emission: 0.55, drift: 0.46 },
      photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
      post: { bloom: 0.5, vignette: 0.49, grain: 0.068 },
    }),
    // 0.72 — the hardest rep: deepest push, cool rim peaks, fog starts to swell.
    keyframeAt(0.72, 'atlasInOut', {
      camera: {
        position: { x: 0.05, y: 0.015, z: 4.55 },
        lookAt: { x: 0.01, y: 0.05, z: 0 },
        fov: 38,
      },
      lighting: {
        key: { color: [1, 0.83, 0.62], intensity: 1.16 },
        rim: { color: [0.5, 0.68, 1], intensity: 0.9 },
        fill: { color: [0.48, 0.5, 0.56], intensity: 0.16 },
      },
      fog: { color: [0.02, 0.022, 0.03], density: 0.24 },
      dof: { focusDistance: 4.55, aperture: 1.75 },
      particles: { emission: 0.6, drift: 0.49 },
      photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
      post: { bloom: 0.51, vignette: 0.51, grain: 0.073 },
    }),
    // 1.00 — hand-off into Transformation (shared boundary breath: fog/dust lift).
    keyframeAt(1, 'atlasInOut', DISCIPLINE_TRANSFORM),
  ],
};
