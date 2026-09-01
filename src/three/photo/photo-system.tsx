'use client';

import { useFrame } from '@react-three/fiber';
import { Suspense, useMemo, useRef } from 'react';
import { StillLayer } from '@/three/photo/still-layer';
import { VideoLayer } from '@/three/photo/video-layer';
import { useQualityStore } from '@/stores/quality-store';
import { useAppStore } from '@/stores/app-store';
import { content } from '@/content';
import { resolveAssetUrl } from '@/content/resolve-asset';
import { smoothstep } from '@/lib/math';

/**
 * PhotoSystem (architecture §5, §6, §10 — the hero, asset-agnostic).
 *
 * Owns the Arrival hero subject. It reaches ONLY through the typed content slot +
 * asset resolver (never a hardcoded path), so assets drop in untouched.
 *
 * M7 VIDEO-ONLY REVISION (2026-08-24). The Arrival hero is video-driven for the
 * WHOLE experience — there is no longer any video→photo cross-dissolve, and the old
 * side-profile 2.5D photo plate is not part of the normal-motion hero at all. Two
 * layers compose the hero, both reading from the arrival content slot:
 *
 *   - VideoLayer  — the reveal clip (coach.MOV composited to 16:9 offline). SOLE
 *                   normal-motion visual on every tier. Plays once, holds its final
 *                   frame, and only ramps in once it has a real decoded frame.
 *   - StillLayer  — a poster frame DERIVED FROM the video, mounted just behind. It
 *                   backs the video while it buffers (no blank/white hero) and, under
 *                   prefers-reduced-motion, IS the hero (the video is not mounted).
 *
 * Each layer sits in its OWN Suspense boundary so the small poster paints as soon as
 * it decodes, independently of the heavier video — the reported first-paint white
 * flash is gone.
 *
 * A master "emergence" gate ties the hero's appearance to load progress, so the
 * loader-as-intro (Scene 1) reveals the subject from black as assets arrive — the
 * load is hidden inside the narrative, never a spinner. Opacities are written to refs
 * each frame and consumed by the layers; nothing here re-renders on scroll.
 *
 * REDUCED MOTION is a hero-MEDIA decision, so it drives mount/unmount here (not just
 * opacity): under reduced motion the video is never mounted, so the cinematic clip
 * can't autoplay — the video-derived still carries the hero. Subscribed (not
 * getState) so a live OS toggle re-renders and swaps the layers.
 */
export function PhotoSystem() {
  const tier = useQualityStore((s) => s.tier);
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  // Resolve the arrival hero slot → URLs for the active tier (memoized). VIDEO-ONLY:
  // only the reveal video and its derived poster are resolved; the old color/depth/
  // mask plates are intentionally no longer read by the runtime hero.
  const resolved = useMemo(() => {
    const chapter = content.chapters.find((c) => c.id === 'arrival');
    const videoRef = chapter?.video;
    const posterRef = chapter?.poster;
    return {
      videoSrc: videoRef ? resolveAssetUrl(videoRef.id, tier) : null,
      posterSrc: posterRef ? resolveAssetUrl(posterRef.id, tier) : null,
    };
  }, [tier]);

  const videoOpacity = useRef(0);
  const posterOpacity = useRef(0);

  // The video mounts only under normal motion; the poster mounts in both modes (as
  // the loading backing under normal motion, and as the calm hero under reduced).
  const useVideo = !reducedMotion && resolved.videoSrc !== null;
  const usePoster = resolved.posterSrc !== null;

  useFrame(() => {
    const app = useAppStore.getState();
    // Emergence: the hero fades up out of black as load completes (Scene 1). Identical
    // in both motion modes, so first paint is unchanged — reduced motion is just still.
    const emergence = app.loaded ? 1 : smoothstep(0.15, 1, app.loadProgress);

    // The poster always tracks emergence: under normal motion it backs the reveal
    // (fully occluded once the same-framed video is opaque in front); under reduced
    // motion it IS the hero. The video tracks emergence under normal motion and stays
    // dark (unmounted) under reduced motion — no cross-dissolve, no blend.
    posterOpacity.current = emergence;
    videoOpacity.current = reducedMotion ? 0 : emergence;
  });

  return (
    <group>
      {/* Poster sits behind (z=-0.11) in its own Suspense so it paints as soon as the
          small JPEG decodes — independent of the heavier video boundary below. */}
      {usePoster && resolved.posterSrc && (
        <Suspense fallback={null}>
          <StillLayer src={resolved.posterSrc} opacityRef={posterOpacity} />
        </Suspense>
      )}
      {/* Reveal in front (z=-0.10), its own Suspense so a slow video decode never
          holds back the poster paint. Not mounted at all under reduced motion. */}
      {useVideo && resolved.videoSrc && (
        <Suspense fallback={null}>
          <VideoLayer src={resolved.videoSrc} opacityRef={videoOpacity} />
        </Suspense>
      )}
    </group>
  );
}
