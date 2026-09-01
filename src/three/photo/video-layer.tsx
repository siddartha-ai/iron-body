'use client';

import { useFrame } from '@react-three/fiber';
import { useVideoTexture } from '@react-three/drei';
import { useEffect, useRef } from 'react';
import { SRGBColorSpace, type Mesh, type MeshBasicMaterial } from 'three';

/**
 * VideoLayer (architecture §6 — the pre-rendered reveal; M7 video-only revision).
 *
 * Plays the uploaded production reveal (coach.MOV, composited to 16:9 offline) as a
 * muted, autoplaying video texture. This is the SOLE normal-motion hero visual on
 * every tier — there is no video→photo cross-dissolve any more; the Arrival hero is
 * video-driven for the whole experience. Opacity is driven per-frame by the
 * PhotoSystem via `opacityRef` (no re-renders).
 *
 * Muted autoplay satisfies browser autoplay policy; the audio ceremony is a separate,
 * explicit user gesture (AudioSystem).
 *
 * PLAY ONCE, HOLD THE FINAL FRAME (`loop: false`). The source is a fast-cut reel that
 * does NOT loop cleanly (its first and last frames differ), so looping would snap
 * visibly back to frame 0. Instead the reveal plays through once and the element
 * settles on its last decoded frame — no visible jump; the visitor has scrolled on
 * into the next chapter long before then.
 *
 * READINESS GATE (no blank/white flash — the reported first-paint bug): a raw
 * VideoTexture samples undecoded/白 until the element actually has a current frame, so
 * the material is held fully transparent until `readyState >= HAVE_CURRENT_DATA` and
 * playback has advanced. Until then the video-derived poster (StillLayer, mounted just
 * behind by the PhotoSystem) is what shows — the hero is never blank or white.
 *
 * REDUCED MOTION is handled at the MOUNT boundary, not here: under
 * prefers-reduced-motion the PhotoSystem does not mount this layer at all (it shows the
 * still poster instead), so the clip can never autoplay. That is a stronger calm
 * guarantee than the previous "loop once" flag and needs no reduced-motion wiring in
 * this component.
 */
export interface VideoLayerProps {
  readonly src: string;
  readonly opacityRef: { current: number };
}

export function VideoLayer({ src, opacityRef }: VideoLayerProps) {
  const meshRef = useRef<Mesh>(null);
  const matRef = useRef<MeshBasicMaterial>(null);
  // Latches true on the first frame the element has real decoded data — before that
  // the material is forced transparent so an undecoded texture can never flash.
  const ready = useRef(false);

  const texture = useVideoTexture(src, {
    start: true,
    muted: true,
    loop: false,
    playsInline: true,
    crossOrigin: 'anonymous',
  });

  useEffect(() => {
    texture.colorSpace = SRGBColorSpace;
  }, [texture]);

  useFrame(() => {
    if (!matRef.current) return;
    if (!ready.current) {
      const video = texture.image as HTMLVideoElement | undefined;
      // HAVE_CURRENT_DATA (2) guarantees a decoded frame for the current position;
      // currentTime > 0 confirms playback actually advanced past the pre-roll.
      if (video && video.readyState >= 2 && video.currentTime > 0) {
        ready.current = true;
      }
    }
    matRef.current.opacity = ready.current ? opacityRef.current : 0;
  });

  return (
    // Large 16:9 plane; the video-derived poster (StillLayer) sits one hair behind it
    // as the loading/reduced-motion backing. Fog eats the edges.
    <mesh ref={meshRef} position={[0, 0, -0.1]} frustumCulled={false}>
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
