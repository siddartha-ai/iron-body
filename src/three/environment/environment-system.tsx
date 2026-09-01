'use client';

import { useThree, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { FogExp2, Color, type Mesh, type MeshStandardMaterial } from 'three';
import { useWorld } from '@/three/world-context';
import { useAppStore } from '@/stores/app-store';
import { backdropSheen } from '@/lib/atmosphere';
import { theme } from '@/content/theme';

/**
 * EnvironmentSystem (architecture §4; visual language — volumetric atmosphere).
 *
 * Owns the "world around the subject": the near-black background, exponential
 * fog for atmospheric depth, and a large backdrop surface that CATCHES the rig
 * light so the void isn't a flat black card — the key light grazes it and falls
 * off into shadow, giving the frame dimension (the "reveal from shadow" ground).
 *
 * Fog color + density come from the sampled WorldState so the atmosphere is
 * directed along the scroll (thick and total at the start, thinning as the
 * subject emerges). Reads the world only.
 */
export function EnvironmentSystem() {
  const { worldRef } = useWorld();
  const scene = useThree((s) => s.scene);
  const backdropRef = useRef<Mesh>(null);
  const backdropMat = useRef<MeshStandardMaterial>(null);

  // One fog instance, mutated each frame (no per-frame allocation).
  const fog = useMemo(() => new FogExp2(0x050505, 0.15), []);
  const bg = useMemo(() => new Color(theme.color.baseBg), []);

  useEffect(() => {
    const prevFog = scene.fog;
    const prevBg = scene.background;
    scene.fog = fog;
    scene.background = bg;
    return () => {
      scene.fog = prevFog;
      scene.background = prevBg;
    };
  }, [scene, fog, bg]);

  useFrame(() => {
    const { fog: fogState, lighting } = worldRef.current;
    const [r, g, b] = fogState.color;
    fog.color.setRGB(r, g, b);
    fog.density = fogState.density;
    // Keep the clear color in step with the fog so edges dissolve seamlessly.
    bg.setRGB(r, g, b);

    // Evolving reflection (M5, asset-free): the backdrop's specular sheen tracks
    // the directed rig — a touch glossier as the key/rim bloom, matte in the black
    // open. Bounded well away from a mirror; matte (== pre-M5) under reduced motion.
    const mat = backdropMat.current;
    if (mat) {
      const reduced = useAppStore.getState().reducedMotion;
      mat.roughness = backdropSheen(lighting.key.intensity, lighting.rim.intensity, { reduced });
    }
  });

  return (
    // Large backdrop set well behind the subject; a dark standard surface so the
    // three-point rig sculpts a soft gradient of light out of the black.
    <mesh ref={backdropRef} position={[0, 0, -6]} scale={[40, 24, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshStandardMaterial
        ref={backdropMat}
        color={theme.color.baseSunken}
        roughness={0.95}
        metalness={0.05}
      />
    </mesh>
  );
}
