'use client';

import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { useEffect, useRef } from 'react';
import { SRGBColorSpace, type Mesh, type MeshBasicMaterial } from 'three';

/**
 * StillLayer (architecture §6 — the video-derived poster / calm-hero still).
 *
 * A single still frame, DERIVED FROM the reveal video (same composite framing),
 * shown on the same 16:9 plane as the VideoLayer but just behind it. It serves two
 * jobs, both driven by the PhotoSystem via `opacityRef` (no re-renders):
 *
 *   1. LOADING POSTER — it sits behind the reveal and paints as soon as its small
 *      JPEG decodes (its own Suspense boundary), so the hero is never a blank/white
 *      frame while the heavier video buffers. The VideoLayer only ramps its own
 *      opacity up once it has a real decoded frame, so the poster covers the gap.
 *   2. REDUCED-MOTION STILL — under prefers-reduced-motion the PhotoSystem does not
 *      mount the video at all; this poster IS the calm hero. It is a frame FROM the
 *      video, never a separate photograph (M7 video-only revision).
 *
 * WebGL can't use the HTML `<video poster>` attribute (that's a DOM-video affordance,
 * not a texture one), so the poster is a real textured plane. It is a plain, unlit,
 * motionless quad — nothing here animates, so it is inherently calm.
 */
export interface StillLayerProps {
  readonly src: string;
  readonly opacityRef: { current: number };
}

export function StillLayer({ src, opacityRef }: StillLayerProps) {
  const meshRef = useRef<Mesh>(null);
  const matRef = useRef<MeshBasicMaterial>(null);

  const texture = useTexture(src);

  useEffect(() => {
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
  }, [texture]);

  useFrame(() => {
    if (matRef.current) {
      matRef.current.opacity = opacityRef.current;
    }
  });

  return (
    // Same 16:9 plane as the VideoLayer, one hair further back (z=-0.11 vs the
    // video's -0.10) so the reveal reads in front while this backs it. Fog eats the
    // edges exactly as it does for the video.
    <mesh ref={meshRef} position={[0, 0, -0.11]} frustumCulled={false}>
      <planeGeometry args={[12, 6.75]} />
      <meshBasicMaterial
        ref={matRef}
        map={texture}
        transparent
        toneMapped={false}
        depthWrite={false}
        opacity={0}
      />
    </mesh>
  );
}
