import type { Chapter } from '@/story/schema';
import { LEGACY_DECISION, TRANSFORM_LEGACY, keyframeAt } from '@/story/transitions';

/**
 * Chapter 4 — "Legacy" (narrative architecture Ch4; architecture §6 — "DOM/UI
 * content over a light real-time 3D backdrop").
 *
 * The proof and the standard: the coach's method and the people it has changed.
 * The film relaxes into a statelier, steadier composition — a calm, warm
 * backdrop built to sit BEHIND DOM content rather than compete with it. It opens
 * on the shared TRANSFORM_LEGACY boundary and settles inward to the shared
 * LEGACY_DECISION boundary, preparing the intimate close.
 *
 * M2 SCOPE — SPINE ONLY. The Legacy CONTENT — the coach's philosophy and the
 * client-story / testimonial modules that ride over this backdrop (roadmap §M3;
 * content lives in the content slot layer) — is authored in M3. Here we only
 * establish the calm 3D bed and keep the traversal seamless. Keyframes are LOCAL
 * 0..1; range is assigned centrally in story/compose.
 */
export const legacyChapter: Chapter = {
  id: 'legacy',
  label: 'Legacy',
  range: [0.66, 0.85],
  keyframes: [
    // 0.00 — hand-off from Transformation (shared boundary).
    keyframeAt(0, 'atlasOut', TRANSFORM_LEGACY),
    // 0.50 — the standard held steady: calm, warm, pulled back for content to sit over.
    keyframeAt(0.5, 'atlasSettle', {
      camera: { position: { x: 0, y: 0.055, z: 5.1 }, lookAt: { x: 0, y: 0.09, z: 0 }, fov: 41 },
      lighting: {
        key: { color: [1, 0.85, 0.67], intensity: 1.28 },
        rim: { color: [0.55, 0.71, 1], intensity: 0.66 },
        fill: { color: [0.5, 0.5, 0.55], intensity: 0.23 },
      },
      fog: { color: [0.02, 0.022, 0.032], density: 0.16 },
      dof: { focusDistance: 5.1, aperture: 1.4 },
      particles: { emission: 0.4, drift: 0.34 },
      photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
      post: { bloom: 0.48, vignette: 0.45, grain: 0.058 },
    }),
    // 1.00 — hand-off into Decision (shared boundary: settling toward the eyeline).
    keyframeAt(1, 'atlasSettle', LEGACY_DECISION),
  ],
};
