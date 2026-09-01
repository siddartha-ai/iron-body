'use client';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useLenis } from '@/scroll/use-lenis';
import { InputManager } from '@/systems/input-manager';
import { AudioSystem } from '@/systems/audio-system';
import { AssetLoader } from '@/systems/asset-loader';
import { PredictivePreloader } from '@/systems/predictive-preloader';
import { AnalyticsBridge } from '@/analytics/analytics-bridge';

/**
 * DomControllers (architecture §1, §9 — the DOM-side, non-visual runtime).
 *
 * A single mount point for the browser-side controllers that live OUTSIDE the
 * canvas: scroll authority (Lenis), reduced-motion sync, input abstraction
 * (pointer + gyro), the audio bed, the asset loader that gates the loader-
 * as-intro, the predictive preloader that background-warms upcoming chapters
 * (§7, gated so it never blocks first paint), and the analytics bridge that
 * observes existing conversion / goal / scroll / CTA signals (M4 chunk 8). None
 * of them render anything; each reads/writes the module-level stores that bridge
 * the DOM and the canvas.
 *
 * Kept separate from the visual overlays so the render-path components stay lean,
 * and separate from the canvas systems (which run inside R3F's own frame loop).
 * The PerformanceManager is NOT here — it needs useFrame, so it lives inside the
 * canvas (SceneRoot).
 */
export function DomControllers() {
  useReducedMotion();
  useLenis();

  return (
    <>
      <InputManager />
      <AudioSystem />
      <AssetLoader />
      <PredictivePreloader />
      <AnalyticsBridge />
    </>
  );
}
