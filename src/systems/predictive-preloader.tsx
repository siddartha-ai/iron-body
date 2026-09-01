'use client';

import { useEffect, useRef } from 'react';
import { useAppStore } from '@/stores/app-store';
import { useQualityStore } from '@/stores/quality-store';
import { useScrollStore } from '@/stores/scroll-store';
import { manifests } from '@/content/manifest';
import { resolveAssetUrl } from '@/content/resolve-asset';
import { planPreload, PREDICTIVE_PRELOAD_THRESHOLD } from '@/lib/preload-plan';
import type { ChapterId } from '@/story/schema';

/**
 * PredictivePreloader (architecture §7 — the PREDICTIVE half of asset loading).
 *
 * §7 defines two distinct loader roles. The CRITICAL loader (systems/asset-loader)
 * blocks the loader-as-Scene-1 intro on the ARRIVAL plates only. THIS is the
 * separate predictive loader §7 deferred to a later milestone: "while viewing
 * chapter N, background-fetch chapter N+1's assets, triggered by scroll progress
 * thresholds … never block first paint; stream progressively." It is NOT a second
 * asset system — it is the deferred second role of the one §7 model, and it reuses
 * the exact resolution seam (resolveAssetUrl) and the same graceful fetch shape as
 * the critical loader (mirrored, not imported: asset-loader is locked M1).
 *
 * All the DECISION lives in the pure lib/preload-plan (which in turn bounds itself
 * by Chunk 1's eviction policy, so it never warms a chapter that would be evicted).
 * This component is only the driver: it observes the scroll store, asks the planner
 * what to warm, and fires fire-and-forget browser fetches. It renders nothing,
 * touches no GPU handle, and writes no store — pure downstream I/O.
 *
 * DOM-side (browser loaders, not the render loop). Gated on `loaded` so predictive
 * fetches can never contend with the critical first paint. Invisible and
 * motionless, so it is inherently reduced-motion-safe (nothing to calm).
 */

const MEDIA_TIMEOUT_MS = 8000;

/**
 * Warm one image into the browser cache + decode it off-thread. Fire-and-forget:
 * no ref is retained, so the element is GC-eligible once the fetch settles. Errors
 * are ignored — a missing placeholder must never throw on the preload path.
 */
function warmImage(url: string): void {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
}

/**
 * Warm one media file by buffering it through a detached, muted element (the same
 * technique the critical loader uses). Not attached to the DOM and not retained,
 * so it is collected once buffered; a timeout releases any stalled reference.
 */
function warmMedia(url: string, kind: 'video' | 'audio'): void {
  const el = kind === 'video' ? document.createElement('video') : document.createElement('audio');
  el.preload = 'auto';
  el.muted = true;
  const release = () => {
    el.oncanplaythrough = null;
    el.onloadeddata = null;
    el.onerror = null;
    el.removeAttribute('src');
    el.load?.();
  };
  el.oncanplaythrough = release;
  el.onloadeddata = release;
  el.onerror = release;
  el.src = url;
  el.load?.();
  window.setTimeout(release, MEDIA_TIMEOUT_MS);
}

/** Warm every asset of one chapter with a role-appropriate loader (mirrors §7 / the critical loader). */
function warmChapter(chapter: ChapterId, tier: Parameters<typeof resolveAssetUrl>[1]): void {
  const manifest = manifests[chapter];
  if (!manifest) return;
  for (const asset of manifest.assets) {
    const url = resolveAssetUrl(asset.id, tier);
    if (!url) continue;
    if (asset.role === 'video') warmMedia(url, 'video');
    else if (asset.role === 'audio') warmMedia(url, 'audio');
    else warmImage(url);
  }
}

export function PredictivePreloader() {
  const tier = useQualityStore((s) => s.tier);
  const loaded = useAppStore((s) => s.loaded);
  const warmedRef = useRef<Set<ChapterId>>(new Set());
  const lastKeyRef = useRef<string>('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Never block first paint: only warm upcoming chapters once the critical
    // arrival load has completed (§7 "never block first paint").
    if (!loaded) return;

    // Fresh residency start for this tier: the arrival plates are already warm via
    // the critical loader, so seed them warm to avoid a redundant re-fetch. A tier
    // change re-runs this effect and re-warms with the new tier's URLs.
    const warmed = new Set<ChapterId>(['arrival']);
    warmedRef.current = warmed;
    lastKeyRef.current = '';

    const run = () => {
      const s = useScrollStore.getState();
      const plan = planPreload({
        active: s.activeChapter,
        direction: s.direction,
        chapterLocalProgress: s.chapterLocalProgress,
        warmed: [...warmedRef.current],
      });
      const next = plan.warmNext[0];
      if (next === undefined || warmedRef.current.has(next)) return;
      // Mark before fetching so the transient subscription can't double-fire the
      // same chapter while its assets are still in flight.
      warmedRef.current.add(next);
      warmChapter(next, tier);
    };

    // Evaluate the current position immediately, then re-evaluate only when the
    // preload-relevant scroll state changes — a cheap key guard keeps the planner
    // off the high-frequency damped-progress tick (no React re-render either way).
    run();
    const unsubscribe = useScrollStore.subscribe((s) => {
      const committed = s.chapterLocalProgress >= PREDICTIVE_PRELOAD_THRESHOLD;
      const key = `${s.activeChapter ?? 'none'}|${s.direction}|${committed ? 1 : 0}`;
      if (key === lastKeyRef.current) return;
      lastKeyRef.current = key;
      run();
    });

    return unsubscribe;
  }, [loaded, tier]);

  return null;
}
