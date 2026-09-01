import type { Chapter } from '@/story/schema';
import { LEGACY_DECISION, keyframeAt } from '@/story/transitions';

/**
 * Chapter 5 — "Decision" (narrative architecture Ch5; architecture §6 — "the
 * direct-gaze close, a single CTA; bookend the Arrival's motifs").
 *
 * The address. Everything narrows to one quiet, direct moment: the camera settles
 * to the eyeline, the dust that floated in Scene 1 of the Arrival now settles —
 * the bookend — and the frame holds, still and inviting, on the single ask. It
 * opens on the shared LEGACY_DECISION boundary and comes to rest on DECISION_REST,
 * the held final frame of the film.
 *
 * M2 SCOPE — SPINE ONLY. The Decision CONTENT — the direct-address copy and the
 * single, emphasized conversion CTA that bookends the persistent CTA primitive
 * (roadmap §M3; the conversion FLOW itself is M4) — is authored later. M2's job
 * is that the journey can always reach this resting frame and that the seam from
 * Legacy is invisible. Note the express/skip affordances (journey-controls) let a
 * high-intent visitor arrive here at any time — "never trap the user." Keyframes
 * are LOCAL 0..1; range is assigned centrally in story/compose.
 */
export const decisionChapter: Chapter = {
  id: 'decision',
  label: 'Decision',
  range: [0.85, 1],
  keyframes: [
    // 0.00 — hand-off from Legacy (shared boundary).
    keyframeAt(0, 'atlasSettle', LEGACY_DECISION),
    // 0.50 — settling into the address: closer, quieter, the room going still.
    keyframeAt(0.5, 'atlasInOut', {
      camera: { position: { x: 0, y: 0.07, z: 4.5 }, lookAt: { x: 0, y: 0.12, z: 0 }, fov: 38.5 },
      lighting: {
        key: { color: [1, 0.85, 0.67], intensity: 1.22 },
        rim: { color: [0.55, 0.72, 1], intensity: 0.68 },
        fill: { color: [0.5, 0.5, 0.55], intensity: 0.22 },
      },
      fog: { color: [0.02, 0.022, 0.032], density: 0.165 },
      dof: { focusDistance: 4.4, aperture: 1.45 },
      particles: { emission: 0.39, drift: 0.33 },
      photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
      post: { bloom: 0.45, vignette: 0.49, grain: 0.06 },
    }),
    // 1.00 — DECISION_REST: the held final frame. Direct gaze, dust settled
    //        (bookending the Arrival's floating dust), inviting the single ask.
    keyframeAt(1, 'atlasSettle', {
      camera: { position: { x: 0, y: 0.08, z: 4.4 }, lookAt: { x: 0, y: 0.13, z: 0 }, fov: 38 },
      lighting: {
        key: { color: [1, 0.85, 0.67], intensity: 1.2 },
        rim: { color: [0.55, 0.72, 1], intensity: 0.66 },
        fill: { color: [0.5, 0.5, 0.55], intensity: 0.22 },
      },
      fog: { color: [0.02, 0.022, 0.032], density: 0.16 },
      dof: { focusDistance: 4.3, aperture: 1.4 },
      particles: { emission: 0.36, drift: 0.3 },
      photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
      post: { bloom: 0.44, vignette: 0.5, grain: 0.06 },
    }),
  ],
};
