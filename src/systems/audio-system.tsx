'use client';

import { useEffect, useRef } from 'react';
import { useAppStore } from '@/stores/app-store';
import { useScrollStore } from '@/stores/scroll-store';
import { resolveAssetUrl } from '@/content/resolve-asset';
import { useQualityStore } from '@/stores/quality-store';
import { featureFlags } from '@/config/feature-flags';
import { computeAudioBedGain } from '@/systems/audio-envelope';

/**
 * AudioSystem (architecture §4 AudioSystem; cinematic language — sound design).
 *
 * A restrained ambient bed (the placeholder heartbeat/low bass) that is MUTED by
 * default per autoplay policy and only ever sounds after the explicit enter
 * ceremony flips `audioOn` (a real user gesture). Volume is not constant: it is
 * a DIEGETIC ENVELOPE (M5 Ch4) — swelling in the dark open, receding as the film
 * opens up, lifting slightly with the visitor's own scroll effort, and breathing
 * with each chapter — so sound is part of the directed, physical world rather
 * than a loop bolted on. The envelope math lives in the pure, node-tested
 * `audio-envelope` module; this component only owns the element and ramps its
 * volume toward the directed target (no retriggered playback, no new node).
 *
 * Lives in the DOM (Web Audio needs a user-gesture unlock, not the render loop).
 * Reads app + scroll state; owns only its audio element + gain ramp.
 */
export function AudioSystem() {
  const audioOn = useAppStore((s) => s.audioOn);
  const tier = useQualityStore((s) => s.tier);
  const elRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef(0);

  // Create the looping ambient element once (audio feature-flagged).
  useEffect(() => {
    if (!featureFlags.audio || typeof Audio === 'undefined') return;
    const src = resolveAssetUrl('heartbeat.audio', tier);
    if (!src) return;

    const el = new Audio(src);
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    elRef.current = el;

    return () => {
      el.pause();
      el.src = '';
      elRef.current = null;
    };
  }, [tier]);

  // Play/pause on the audioOn gesture, and ramp volume toward a directed target.
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;

    if (audioOn) {
      // Called within the sticky user-activation window from the ceremony tap.
      void el.play().catch(() => {
        /* If the browser still blocks it, the toggle simply has no effect. */
      });
    } else {
      el.pause();
    }

    const ramp = () => {
      const node = elRef.current;
      if (node) {
        // Diegetic envelope: shape the ONE bed's target gain from the global
        // story signals (scroll progress arc, the visitor's scroll effort, and
        // the current chapter). Reads the SAME scroll store the system already
        // reads — no new listener, no new node, no per-frame React state — and
        // the result is bounded, so the bed can never exceed its established
        // loudness. Muted ⇒ 0 (then the snap below settles it to true silence).
        const s = useScrollStore.getState();
        const target = computeAudioBedGain({
          audioOn,
          progress: s.progress,
          velocity: s.velocity,
          chapter: s.activeChapter,
        });
        node.volume += (target - node.volume) * 0.06;
        if (!audioOn && node.volume < 0.005) {
          node.volume = 0;
        }
      }
      rafRef.current = requestAnimationFrame(ramp);
    };
    rafRef.current = requestAnimationFrame(ramp);

    return () => cancelAnimationFrame(rafRef.current);
  }, [audioOn]);

  return null;
}
