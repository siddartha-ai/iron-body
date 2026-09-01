'use client';

import { useEffect } from 'react';
import { useAppStore } from '@/stores/app-store';
import { useQualityStore } from '@/stores/quality-store';
import { manifests } from '@/content/manifest';
import type { AssetEntry } from '@/content/manifest';
import { resolveAssetUrl } from '@/content/resolve-asset';
import { planFirstPaint } from '@/lib/first-paint';
import type { QualityTier } from '@/types';

/**
 * AssetLoader (architecture §7 loading; §6 loader-as-intro; roadmap M1).
 *
 * Preloads the arrival chapter's critical assets and reports progress into the
 * app store as `loadProgress` 0→1, then `loaded`. This is what the loader-IS-
 * Scene-1 emergence reads: the subject dissolves up from black in step with the
 * real download, so the load is hidden inside the narrative — never a spinner.
 *
 * M6 Ch3 (first-paint / TTI): progress and `loaded` are gated on ONLY the
 * first-paint-critical assets — the partition decided by the pure `planFirstPaint`
 * policy (the arrival plate color+depth+mask and the reveal video that carries the
 * frame at scroll 0). Non-critical assets (the muted intro audio, which cannot
 * sound until the enter ceremony) are still fetched, but as DEFERRED work warmed
 * AFTER the critical frame is secured — so a stalled optional download can never
 * hold up the emergence, `introComplete`, or time-to-interactive.
 *
 * Each asset type has a fitting loader (Image for plates, media elements for
 * video/audio) and a timeout fallback so one stalled file can never trap the
 * visitor on black. Once critical assets are in (or timed out), we mark loaded
 * and, after a short emergence beat, `introComplete` — the cue for the DOM to
 * invite the first scroll.
 *
 * DOM-side (browser loaders, not the render loop). Writes app state only.
 */

const MEDIA_TIMEOUT_MS = 8000;

function loadImage(url: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    const done = () => resolve();
    img.onload = done;
    img.onerror = done; // degrade rather than hang
    img.src = url;
  });
}

function loadMedia(url: string, kind: 'video' | 'audio'): Promise<void> {
  return new Promise((resolve) => {
    const el = kind === 'video' ? document.createElement('video') : document.createElement('audio');
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    el.preload = 'auto';
    el.muted = true;
    el.oncanplaythrough = done;
    el.onloadeddata = done;
    el.onerror = done;
    el.src = url;
    // Kick the fetch; ignore the play promise (we only want buffering).
    el.load?.();
    window.setTimeout(done, MEDIA_TIMEOUT_MS);
  });
}

/**
 * Fetch one asset with the loader that fits its role (Image for plates, a muted
 * media element for video/audio). A missing URL resolves immediately so a gap in
 * the placeholder manifest degrades rather than hangs. Shared by BOTH the blocking
 * first-paint pass and the deferred warm pass, so the two never diverge.
 */
function warmAsset(asset: AssetEntry, tier: QualityTier): Promise<void> {
  const url = resolveAssetUrl(asset.id, tier);
  if (!url) return Promise.resolve();
  return asset.role === 'video'
    ? loadMedia(url, 'video')
    : asset.role === 'audio'
      ? loadMedia(url, 'audio')
      : loadImage(url);
}

export function AssetLoader() {
  const tier = useQualityStore((s) => s.tier);
  const setLoadProgress = useAppStore((s) => s.setLoadProgress);
  const setLoaded = useAppStore((s) => s.setLoaded);
  const setIntroComplete = useAppStore((s) => s.setIntroComplete);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    let introTimer = 0;

    const manifest = manifests.arrival;
    // M6 Ch3: split the arrival manifest into the assets the first meaningful
    // frame depends on (BLOCKING — gate progress/`loaded` on these) and the rest
    // (DEFERRED — the muted intro audio, warmed after first paint, never awaited).
    const { blocking, deferred } = planFirstPaint(manifest);
    const total = blocking.length || 1;
    let done = 0;
    let deferredStarted = false;

    // Warm the deferred (non-critical) assets exactly once, off the critical path:
    // no progress bump, never awaited, so a stalled optional fetch cannot delay the
    // emergence / `introComplete` / TTI. They are still fetched, so the arrival
    // download set is unchanged (§7 keeps intro audio in cache) — only their hold
    // on first paint is removed.
    const warmDeferred = () => {
      if (deferredStarted || cancelled) return;
      deferredStarted = true;
      for (const asset of deferred) void warmAsset(asset, tier);
    };

    const bump = () => {
      if (cancelled) return;
      done += 1;
      setLoadProgress(Math.min(1, done / total));
      if (done >= blocking.length) {
        setLoaded(true);
        warmDeferred();
        // Let the emergence play before inviting scroll (Scene 1 beat).
        introTimer = window.setTimeout(() => {
          if (!cancelled) setIntroComplete(true);
        }, 1400);
      }
    };

    if (blocking.length === 0) {
      // Nothing is first-paint-critical → first paint is immediate; still stream
      // any deferred assets in the background.
      setLoadProgress(1);
      setLoaded(true);
      warmDeferred();
      setIntroComplete(true);
    } else {
      for (const asset of blocking) {
        void warmAsset(asset, tier).then(bump);
      }
    }

    return () => {
      cancelled = true;
      if (introTimer) window.clearTimeout(introTimer);
    };
  }, [tier, setLoadProgress, setLoaded, setIntroComplete]);

  return null;
}
