'use client';

import { useThree, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Vector3, MathUtils, type PerspectiveCamera } from 'three';
import { useWorld } from '@/three/world-context';
import { useInputStore } from '@/stores/input-store';
import { useAppStore } from '@/stores/app-store';

/**
 * CameraSystem (architecture §4 — the motivated camera; cinematic language).
 *
 * The camera is DIRECTED: its base position / lookAt / fov come from the sampled
 * WorldState (the storyboard's dolly spline). On top of that base we layer the
 * things that make it feel operated by a human on a rig, not lerped by a
 * computer:
 *   - handheld breathing (slow, tiny positional sway),
 *   - micro-drift (even slower low-frequency wander),
 *   - a 2–3% look-driven offset (mouse/gyro parallax — never more, per the
 *     interaction philosophy's reactivity cap),
 *   - rack focus via fov interpolation (the world's dof drives DOF; fov gives
 *     the subtle "lens" feel).
 *
 * Reduced motion removes breathing/drift/look and snaps to the directed base so
 * the calm variant is rock-steady.
 *
 * Reads the world + input; never touches other systems.
 */
export function CameraSystem() {
  const { worldRef } = useWorld();
  const camera = useThree((s) => s.camera) as PerspectiveCamera;

  // Scratch vectors reused every frame (no per-frame allocation on the hot path).
  const targetPos = useRef(new Vector3());
  const lookTarget = useRef(new Vector3());
  const elapsed = useRef(0);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.1);
    elapsed.current += dt;
    const t = elapsed.current;

    const world = worldRef.current;
    const reduced = useAppStore.getState().reducedMotion;
    const look = useInputStore.getState().look;

    const { position, lookAt, fov } = world.camera;

    // Base directed position.
    targetPos.current.set(position.x, position.y, position.z);

    if (!reduced) {
      // Handheld breathing — tiny, slow, organic. Kept to ~1cm-scale sway.
      targetPos.current.x += Math.sin(t * 0.9) * 0.012 + Math.sin(t * 0.37) * 0.008;
      targetPos.current.y += Math.cos(t * 0.7) * 0.01 + Math.sin(t * 0.23) * 0.006;
      targetPos.current.z += Math.sin(t * 0.5) * 0.006;

      // Look-driven parallax offset — capped small so the frame never lurches.
      targetPos.current.x += look.x * 0.06;
      targetPos.current.y += look.y * 0.045;
    }

    // Ease the camera toward the target (extra weight beyond the driver's damp).
    camera.position.lerp(targetPos.current, reduced ? 1 : 1 - Math.exp(-8 * dt));

    // Look target with a whisper of the same parallax so we don't just orbit.
    lookTarget.current.set(lookAt.x, lookAt.y, lookAt.z);
    if (!reduced) {
      lookTarget.current.x += look.x * 0.02;
      lookTarget.current.y += look.y * 0.015;
    }
    camera.lookAt(lookTarget.current);

    // Rack focus / lens feel via fov.
    const nextFov = reduced ? fov : MathUtils.damp(camera.fov, fov, 6, dt);
    if (Math.abs(nextFov - camera.fov) > 1e-3) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
