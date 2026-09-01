'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import {
  Vector3,
  MathUtils,
  type DirectionalLight,
  type HemisphereLight,
  type PointLight,
} from 'three';
import { useWorld } from '@/three/world-context';
import { useInputStore } from '@/stores/input-store';
import { useAppStore } from '@/stores/app-store';

/**
 * LightingSystem (architecture §4; cinematic language — chiaroscuro).
 *
 * The three-point rig that lights any standard-material geometry in the scene
 * (the environment backdrop, future props). Its state — warm key, cool rim, soft
 * fill — is driven entirely by the sampled WorldState so lighting is part of the
 * directed film, not set-and-forget. The PhotoLayer relights ITSELF in-shader
 * from the same world.lighting values, so subject and environment always agree.
 *
 * A cursor PointLight adds the "light-carrying cursor" from the interaction
 * philosophy: a soft warm pool that follows the look vector. It's disabled under
 * reduced motion and contributes nothing until there's real input.
 *
 * Reads world + input; owns only its own lights.
 */
export function LightingSystem() {
  const { worldRef } = useWorld();

  const keyRef = useRef<DirectionalLight>(null);
  const rimRef = useRef<DirectionalLight>(null);
  const fillRef = useRef<HemisphereLight>(null);
  const cursorRef = useRef<PointLight>(null);

  const cursorTarget = useRef(new Vector3());

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.1);
    const { lighting } = worldRef.current;
    const reduced = useAppStore.getState().reducedMotion;
    const look = useInputStore.getState().look;

    if (keyRef.current) {
      const [r, g, b] = lighting.key.color;
      keyRef.current.color.setRGB(r, g, b);
      keyRef.current.intensity = lighting.key.intensity;
    }
    if (rimRef.current) {
      const [r, g, b] = lighting.rim.color;
      rimRef.current.color.setRGB(r, g, b);
      rimRef.current.intensity = lighting.rim.intensity;
    }
    if (fillRef.current) {
      const [r, g, b] = lighting.fill.color;
      fillRef.current.color.setRGB(r, g, b);
      fillRef.current.intensity = lighting.fill.intensity;
    }

    // Cursor light: rides the look vector in front of the subject.
    if (cursorRef.current) {
      const strength = reduced ? 0 : 0.6;
      cursorTarget.current.set(look.x * 2.2, look.y * 1.4, 2.4);
      cursorRef.current.position.lerp(cursorTarget.current, 1 - Math.exp(-6 * dt));
      const [r, g, b] = lighting.key.color;
      cursorRef.current.color.setRGB(r, g, b);
      cursorRef.current.intensity = MathUtils.damp(
        cursorRef.current.intensity,
        strength * Math.max(lighting.key.intensity, 0.4),
        5,
        dt,
      );
    }
  });

  return (
    <group>
      {/* Warm key from upper-left-front. */}
      <directionalLight ref={keyRef} position={[-3, 4, 4]} intensity={0} />
      {/* Cool rim from the right-behind, separating the subject from the dark. */}
      <directionalLight ref={rimRef} position={[4, 2, -3]} intensity={0} />
      {/* Soft fill (sky/ground hemisphere) so shadows never go dead black. */}
      <hemisphereLight ref={fillRef} intensity={0} />
      {/* Light-carrying cursor. */}
      <pointLight ref={cursorRef} position={[0, 0, 2.4]} intensity={0} distance={9} decay={2} />
    </group>
  );
}
