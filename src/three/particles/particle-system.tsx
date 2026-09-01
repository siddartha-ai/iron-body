'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { BufferGeometry, BufferAttribute, type Vector3, type Points } from 'three';
import { createParticleMaterial } from '@/three/materials';
import { useWorld } from '@/three/world-context';
import { useInputStore } from '@/stores/input-store';
import { useAppStore } from '@/stores/app-store';
import { useQualityStore } from '@/stores/quality-store';
import { cameraDustShift } from '@/lib/atmosphere';

/**
 * ParticleSystem (architecture §5; visual language — floating dust/chalk).
 *
 * A single GPU point cloud of slow-drifting motes that catch the key light —
 * the air in the room. Count is the active tier's `particleBudget` (§8), so the
 * SAME art direction scales from 4000 motes on desktop down to a sprite-light
 * 300 on low-end mobile. Emission + drift are directed by the WorldState
 * (nothing at the black open, blooming as the subject arrives).
 *
 * Reads world + input + quality; owns only its cloud.
 */
export function ParticleSystem() {
  const { worldRef } = useWorld();
  const pointsRef = useRef<Points>(null);
  const elapsed = useRef(0);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);

  // Previous camera position, so we can feed the shader the camera's per-frame
  // translation (the "dust-with-camera" micro-detail). null until the first frame
  // so we never emit a huge delta on mount (no fling when the camera pops in).
  const prevCam = useRef<Vector3 | null>(null);

  const budget = useQualityStore((s) => s.settings.particleBudget);

  const material = useMemo(() => createParticleMaterial(), []);

  // Rebuild the cloud when the tier's budget changes (tier switch is rare).
  const geometry = useMemo(() => {
    const geo = new BufferGeometry();
    const positions = new Float32Array(budget * 3);
    const seeds = new Float32Array(budget);
    const scales = new Float32Array(budget);
    for (let i = 0; i < budget; i += 1) {
      // A tall volume around the subject; denser mid-field.
      positions[i * 3 + 0] = (Math.random() - 0.5) * 12;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 6 - 0.5;
      seeds[i] = Math.random();
      scales[i] = 0.5 + Math.random();
    }
    geo.setAttribute('position', new BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new BufferAttribute(seeds, 1));
    geo.setAttribute('aScale', new BufferAttribute(scales, 1));
    return geo;
  }, [budget]);

  // Dispose GPU resources when the cloud is rebuilt or unmounted.
  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);
  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.1);
    elapsed.current += dt;
    const { particles, lighting } = worldRef.current;
    const look = useInputStore.getState().look;
    const reduced = useAppStore.getState().reducedMotion;
    const u = material.uniforms;

    u.uTime!.value = elapsed.current;
    u.uEmission!.value = particles.emission;
    u.uDrift!.value = particles.drift;
    u.uPixelRatio!.value = gl.getPixelRatio();
    u.uLook!.value.set(look.x, look.y);
    const [r, g, b] = lighting.key.color;
    u.uKeyColor!.value.set(r, g, b);
    // Lit by the whole rig: hand the shader the rim colour too (M5).
    const [rr, rg, rb] = lighting.rim.color;
    u.uRimColor!.value.set(rr, rg, rb);

    // Single motion gate: reduced motion freezes drift + look + camera parallax.
    u.uMotion!.value = reduced ? 0 : 1;

    // Dust-with-camera: feed the camera's bounded per-frame translation so the
    // field parallaxes against camera movement. First frame seeds prevCam (delta 0).
    const cam = camera.position;
    const prev = prevCam.current;
    if (prev) {
      const shift = cameraDustShift({ x: cam.x - prev.x, y: cam.y - prev.y, z: cam.z - prev.z });
      u.uCameraShift!.value.set(shift.x, shift.y, shift.z);
      prev.set(cam.x, cam.y, cam.z);
    } else {
      prevCam.current = cam.clone();
      u.uCameraShift!.value.set(0, 0, 0);
    }
  });

  return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />;
}
