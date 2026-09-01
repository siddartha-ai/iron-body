'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { useQualityStore } from '@/stores/quality-store';
import { PERFORMANCE_THRESHOLDS, FPS_TARGETS } from '@/config/performance';
import { detectInitialTier } from '@/lib/gpu-detect';
import { env } from '@/lib/env';
import type { QualityTier } from '@/types';

/**
 * PerformanceManager (architecture §4, §8).
 *
 * The authority over the quality tier. At boot it seeds a tier from a GPU
 * heuristic (or an env override). Then it samples real frame times and, with
 * HYSTERESIS so it never oscillates, degrades PROACTIVELY before jank is visible:
 *
 *   1. Sustained low FPS → first shave DPR (cheap, invisible) down to a floor.
 *   2. Still low with DPR at the floor → drop a whole tier.
 *   3. Sustained comfortable FPS for a long stable window → step back up.
 *
 * Writing the tier re-renders only the systems that read `settings` (particle
 * budget, photo subdivisions, post on/off) — a rare event, off the hot path.
 * The invariant holds: art direction is identical across tiers; only fidelity
 * scales (§8).
 */

const TIER_ORDER: readonly QualityTier[] = ['low', 'medium', 'high'];
const DPR_FLOOR = 0.75;
const DPR_STEP = 0.15;

export function PerformanceManager() {
  const setTier = useQualityStore((s) => s.setTier);
  const setDpr = useQualityStore((s) => s.setDpr);

  const bootTime = useRef(0);
  const frames = useRef<number[]>([]);
  const stableHigh = useRef(0);
  const started = useRef(false);

  // Seed the initial tier once (env override wins over detection).
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    bootTime.current = performance.now();

    if (env.forceQualityTier !== 'auto') {
      setTier(env.forceQualityTier, true); // forced → adaptation disabled below
    } else {
      setTier(detectInitialTier(), false);
    }
  }, [setTier]);

  useFrame((_state, delta) => {
    // Respect a forced tier: sample nothing, change nothing.
    const state = useQualityStore.getState();
    if (state.forced) return;

    const now = performance.now();
    if (now - bootTime.current < PERFORMANCE_THRESHOLDS.bootGraceMs) return;

    // Rolling FPS window.
    const fps = delta > 0 ? 1 / delta : 60;
    const buf = frames.current;
    buf.push(fps);
    if (buf.length > PERFORMANCE_THRESHOLDS.sampleWindow) buf.shift();
    if (buf.length < PERFORMANCE_THRESHOLDS.sampleWindow) return;

    const avg = buf.reduce((a, b) => a + b, 0) / buf.length;
    const tierIndex = TIER_ORDER.indexOf(state.tier);
    const target = FPS_TARGETS[state.tier];

    // --- Downgrade path (proactive) ---------------------------------------
    if (avg < PERFORMANCE_THRESHOLDS.downgradeBelow) {
      stableHigh.current = 0;
      // 1) Shave DPR first.
      if (state.dpr > DPR_FLOOR) {
        setDpr(Math.max(DPR_FLOOR, state.dpr - DPR_STEP));
        buf.length = 0; // reset window after a change
        return;
      }
      // 2) DPR at floor → drop a tier and restore its DPR ceiling.
      if (tierIndex > 0) {
        const nextTier = TIER_ORDER[tierIndex - 1]!;
        setTier(nextTier, false);
        setDpr(Math.min(window.devicePixelRatio || 1, state.settings.maxDpr));
        buf.length = 0;
      }
      return;
    }

    // --- Upgrade path (conservative, hysteresis) --------------------------
    if (avg > PERFORMANCE_THRESHOLDS.upgradeAbove && avg >= target) {
      stableHigh.current += 1;
      if (
        stableHigh.current >= PERFORMANCE_THRESHOLDS.stableFramesToUpgrade &&
        tierIndex < TIER_ORDER.length - 1
      ) {
        const nextTier = TIER_ORDER[tierIndex + 1]!;
        setTier(nextTier, false);
        stableHigh.current = 0;
        buf.length = 0;
      }
    } else {
      stableHigh.current = 0;
    }
  });

  return null;
}
