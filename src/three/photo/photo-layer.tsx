'use client';

import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import { SRGBColorSpace, NoColorSpace, LinearFilter, type Mesh } from 'three';
import { createPhotoLayerMaterial } from '@/three/materials';
import { useWorld } from '@/three/world-context';
import { useInputStore } from '@/stores/input-store';
import { useAppStore } from '@/stores/app-store';
import { damp } from '@/lib/math';
import { capCoachLook, COACH_LOOK_LAMBDA } from '@/interaction/reactivity';

/**
 * PhotoLayer (architecture §5 — the 2.5D-from-real-photos subject).
 *
 * A subdivided plane displaced by its depth map (vertex shader) and relit +
 * revealed in the fragment shader. This is the real-time half of the hybrid
 * hero: once the pre-rendered reveal video hands off, THIS is what breathes,
 * parallaxes to the look vector, and carries the cursor light.
 *
 * All uniforms are pushed imperatively from the sampled WorldState every frame
 * (no re-renders). The layer reads the world + input; it never talks to other
 * systems. `subdivisions` is the tier's `photoSubdivisions` (§8) — parallax
 * fidelity scales, art direction does not.
 *
 * `opacity` is the handoff/cross-dissolve factor supplied by the PhotoSystem
 * (video → 2.5D). Textures are pre-resolved to URLs by the PhotoSystem so this
 * component's `useTexture` is unconditional (hooks rule) and Suspense-friendly.
 */
export interface PhotoLayerProps {
  readonly colorUrl: string;
  readonly depthUrl: string;
  readonly maskUrl: string;
  readonly subdivisions: number;
  /** Live handoff opacity (0..1); PhotoSystem drives this via a ref-mirror. */
  readonly opacityRef: { current: number };
}

const PLANE_HEIGHT = 4.2;
const PLANE_ASPECT = 1536 / 2048; // portrait plate

export function PhotoLayer({
  colorUrl,
  depthUrl,
  maskUrl,
  subdivisions,
  opacityRef,
}: PhotoLayerProps) {
  const { worldRef } = useWorld();
  const meshRef = useRef<Mesh>(null);
  const elapsed = useRef(0);
  // Coach reactive look (M5 chunk 1): the eased, capped look the subject reacts to,
  // persisted across frames so it carries weight instead of tracking the pointer 1:1.
  const reactiveLook = useRef({ x: 0, y: 0 });

  // useTexture returns a Texture[] for an array input; we always pass exactly
  // three URLs, so index access is safe (asserted for noUncheckedIndexedAccess).
  const textures = useTexture([colorUrl, depthUrl, maskUrl]);
  const color = textures[0]!;
  const depth = textures[1]!;
  const mask = textures[2]!;

  // Correct color management: the plate is sRGB; depth/mask are raw data.
  useEffect(() => {
    color.colorSpace = SRGBColorSpace;
    color.needsUpdate = true;
    depth.colorSpace = NoColorSpace;
    depth.minFilter = LinearFilter;
    depth.magFilter = LinearFilter;
    depth.generateMipmaps = false;
    depth.needsUpdate = true;
    mask.colorSpace = NoColorSpace;
    mask.minFilter = LinearFilter;
    mask.magFilter = LinearFilter;
    mask.generateMipmaps = false;
    mask.needsUpdate = true;
  }, [color, depth, mask]);

  const material = useMemo(() => createPhotoLayerMaterial(), []);

  useEffect(() => {
    const u = material.uniforms;
    u.uColor!.value = color;
    u.uDepth!.value = depth;
    u.uMask!.value = mask;
  }, [material, color, depth, mask]);

  useEffect(() => () => material.dispose(), [material]);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.1);
    elapsed.current += dt;

    const world = worldRef.current;
    const reduced = useAppStore.getState().reducedMotion;
    const input = useInputStore.getState();
    const look = input.look;
    const u = material.uniforms;

    // Relight from world.lighting.
    const k = world.lighting.key;
    const r = world.lighting.rim;
    const f = world.lighting.fill;
    u.uKeyColor!.value.set(k.color[0], k.color[1], k.color[2]);
    u.uKeyIntensity!.value = k.intensity;
    u.uRimColor!.value.set(r.color[0], r.color[1], r.color[2]);
    u.uRimIntensity!.value = r.intensity;
    u.uFillColor!.value.set(f.color[0], f.color[1], f.color[2]);
    u.uFillIntensity!.value = f.intensity;

    // Atmosphere.
    u.uFogColor!.value.set(world.fog.color[0], world.fog.color[1], world.fog.color[2]);
    u.uFogDensity!.value = world.fog.density;

    // Narrative reveal + grain.
    u.uReveal!.value = world.photo.revealMask;
    u.uGrain!.value = world.post.grain;

    // Handoff opacity (video → 2.5D), supplied by PhotoSystem.
    u.uOpacity!.value = opacityRef.current;

    // Life + interaction (all off under reduced motion).
    // Coach reactivity (M5 chunk 1): the subject reacts to a WEIGHTED, CAPPED look,
    // not the raw pointer. `capCoachLook` clamps the look magnitude so the vertex-
    // shader parallax can never exceed the 2–3% cap (R7 "no uncanny; plane-tilt, not
    // head-turn"), and `damp` eases it so he notices you with inertia and never snaps.
    // Under reduced motion the reactive look rests at 0 (calm variant, unchanged).
    if (reduced) {
      reactiveLook.current.x = 0;
      reactiveLook.current.y = 0;
    } else {
      const capped = capCoachLook(look);
      reactiveLook.current.x = damp(reactiveLook.current.x, capped.x, COACH_LOOK_LAMBDA, dt);
      reactiveLook.current.y = damp(reactiveLook.current.y, capped.y, COACH_LOOK_LAMBDA, dt);
    }
    u.uLook!.value.set(reactiveLook.current.x, reactiveLook.current.y);
    u.uBreath!.value = reduced ? 0 : 0.015;
    u.uCursor!.value.set(look.x * 0.5 + 0.5, look.y * 0.5 + 0.5);
    u.uCursorLight!.value = !reduced && input.pointerActive ? 1 : 0;
    u.uTime!.value = elapsed.current;
  });

  return (
    <mesh ref={meshRef} position={[0, 0, 0]} material={material} frustumCulled={false}>
      <planeGeometry
        args={[PLANE_HEIGHT * PLANE_ASPECT, PLANE_HEIGHT, subdivisions, subdivisions]}
      />
    </mesh>
  );
}
