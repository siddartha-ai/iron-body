import type { WorldState } from '@/story/schema';

/**
 * The neutral/identity world state.
 *
 * Returned by the Director when the storyboard is empty (the M0 default) or as
 * the base to interpolate from. It represents "the dark, quiet world before the
 * film begins": camera at a sensible default, lights near-zero, heavy fog, no
 * active photo. Deliberately not a rendered scene — just safe default data so
 * every consumer has valid values from frame one.
 */
export const IDENTITY_WORLD_STATE: WorldState = {
  camera: {
    position: { x: 0, y: 0, z: 5 },
    lookAt: { x: 0, y: 0, z: 0 },
    fov: 40,
  },
  lighting: {
    key: { color: [1, 0.85, 0.7], intensity: 0 }, // warm key
    rim: { color: [0.7, 0.8, 1], intensity: 0 }, // cool rim
    fill: { color: [0.5, 0.5, 0.5], intensity: 0 },
  },
  fog: {
    color: [0.02, 0.02, 0.02], // near-black #050505 in linear-ish terms
    density: 0.15,
  },
  dof: {
    focusDistance: 5,
    aperture: 1.4,
  },
  particles: {
    emission: 0,
    drift: 0,
  },
  photo: {
    activeLayerId: '',
    blend: 0,
    revealMask: 0,
  },
  post: {
    bloom: 0,
    vignette: 0.3,
    grain: 0.05,
  },
};
