import type { ChapterId } from '@/story/schema';
import type { ScrollDirection } from '@/types';
import { CHAPTER_SEQUENCE } from '@/story/compose';
import { manifests } from '@/content/manifest';
import { MOBILE_TEXTURE_MEMORY_CAP_MB } from '@/config/performance';

/**
 * Per-chapter texture memory accounting & eviction policy
 * (architecture §7 "LRU-style eviction of off-screen chapter textures", §8 "Hard
 * constraint — mobile texture memory … off-screen textures are evicted", register
 * R3; roadmap M6 L190 "per-chapter texture EVICTION and memory hardening (R3)").
 *
 * This is the PURE decision layer of R3 memory hardening. Given where the playhead
 * is (the active chapter) and which way it is travelling, it decides which
 * chapters' texture plate-sets should stay RESIDENT on the GPU and which should be
 * EVICTED, guaranteeing the resident footprint stays under a memory cap. It is
 * framework-free: it holds NO three.js texture, NO GPU handle, and calls NO
 * `dispose()`. It imports only data (the composed chapter order, the per-chapter
 * manifest footprints, and the cap) — so it is fully node-testable offline, exactly
 * like the audio envelope. The renderer-side wiring that actually disposes/loads
 * textures at scroll thresholds is a SEPARATE, later M6 chunk that consumes this
 * plan; this module invents no rendering and mutates no engine state.
 *
 * Why a pure planner rather than ad-hoc disposal inside the loader: eviction is a
 * correctness constraint (crash a phone or not), so it must be deterministic and
 * provable. Separating the decision (here) from the effect (dispose, later) lets
 * us machine-check the decision against the real manifest footprints + cap in the
 * sandbox, with zero renderer, before any GPU code depends on it.
 *
 * DESIGN INVARIANTS (all machine-checked in scripts/m6-eviction-smoke.cjs):
 *   - On-screen is sacred: the ACTIVE chapter is ALWAYS resident, for every
 *     chapter and every direction — we never evict what the visitor is looking at,
 *     even in the degenerate case where it alone exceeds the cap (then withinCap is
 *     false, a signal, never a silent black frame).
 *   - Bounded: whenever `withinCap` is true, the sum of resident footprints is
 *     ≤ cap, and `residentMb` equals that sum exactly.
 *   - Partition: `resident` and `evict` together are exactly the manifested
 *     chapters, with no chapter in both and none duplicated.
 *   - Predictive bias (§7): the neighbour in the direction of travel is admitted
 *     before the neighbour behind — viewing N going down keeps N+1 over N-1 when
 *     only one neighbour fits, so the next chapter is already warm.
 *   - Honest at the real cap: at MOBILE_TEXTURE_MEMORY_CAP_MB with the real
 *     manifest footprints, the whole (placeholder) film fits — so nothing is
 *     evicted. Eviction is real logic for heavier real assets (M7) or a tighter
 *     cap on a constrained device, not theatre on data that already fits.
 *   - Total & pure: never throws for hostile input (unknown/null active, tiny or
 *     non-positive cap, single-chapter order); never mutates its inputs.
 */

/**
 * The five chapters in scroll order — the SINGLE source of truth is the composed
 * timeline (story/compose CHAPTER_SEQUENCE), so this can never drift from the
 * actual film layout. We re-export just the ordered ids as the eviction domain.
 */
export const CHAPTER_ORDER: readonly ChapterId[] = CHAPTER_SEQUENCE.map((c) => c.id);

/**
 * Resident GPU texture footprint (MB) for a chapter, read from its manifest's
 * `estimatedMemoryMb`. A chapter with no manifest entry contributes 0: we can only
 * account what the manifest declares, and inventing a phantom cost would evict real
 * chapters to make room for nothing. (The real manifest declares every chapter, so
 * the 0 branch is a safety floor, exercised only by synthetic/hostile input.)
 */
export function chapterMemoryMb(chapter: ChapterId): number {
  const m = manifests[chapter];
  const mb = m ? m.estimatedMemoryMb : 0;
  return Number.isFinite(mb) && mb > 0 ? mb : 0;
}

/** The signals the planner reads (all already live in the scroll/quality stores). */
export interface EvictionInput {
  /** The chapter the playhead is within, or null before authoring / at rest. */
  readonly active: ChapterId | null;
  /** Scroll travel direction — biases which neighbour is preloaded first (§7). */
  readonly direction: ScrollDirection;
  /**
   * Resident-memory ceiling (MB). Defaults to the constrained-mobile per-chapter
   * cap (§8 R3). A lower value models a more constrained device; the desktop path
   * can pass a higher cap (or Infinity) to keep everything resident.
   */
  readonly capMb?: number;
  /** Override the chapter order (tests inject synthetic timelines). */
  readonly order?: readonly ChapterId[];
  /** Override the footprint source (tests inject synthetic costs). */
  readonly footprintMb?: (chapter: ChapterId) => number;
}

/** The eviction decision: what to keep on the GPU and what to dispose. */
export interface EvictionPlan {
  /** Chapters to keep resident, in timeline order. */
  readonly resident: readonly ChapterId[];
  /** Chapters to evict/dispose, in timeline order. */
  readonly evict: readonly ChapterId[];
  /** Accounted resident footprint (MB) — the sum over `resident`. */
  readonly residentMb: number;
  /** False only in the degenerate case where the resident set exceeds the cap
   *  (i.e. the active chapter alone is bigger than the cap). A caller can surface
   *  this as a signal to drop to a lighter texture tier; it never means "evict the
   *  active chapter." */
  readonly withinCap: boolean;
}

/**
 * Admission priority as indices into `order`: the active chapter first, then its
 * neighbours fanning outward, biased by travel direction so the chapter the
 * visitor is heading INTO is preferred over the one behind them. Down/idle fan
 * forward-first (i+1 before i-1); up fans backward-first. Pure; returns every
 * index exactly once.
 */
function admissionOrder(count: number, activeIndex: number, direction: ScrollDirection): number[] {
  const seq: number[] = [activeIndex];
  const forwardFirst = direction !== 'up'; // 'down' and 'idle' read forward
  for (let step = 1; seq.length < count && step < count; step++) {
    const near = forwardFirst ? activeIndex + step : activeIndex - step;
    const far = forwardFirst ? activeIndex - step : activeIndex + step;
    if (near >= 0 && near < count) seq.push(near);
    if (far >= 0 && far < count) seq.push(far);
  }
  return seq;
}

/**
 * Decide the resident/evicted chapter split for the current playhead position.
 *
 * Algorithm: rank chapters by proximity to the active chapter (direction-biased),
 * then admit greedily in that order every chapter whose footprint still fits under
 * the cap — the active chapter always admitted first, unconditionally. Because the
 * ranking is monotonic in distance, the result is normally a contiguous window
 * centred on the active chapter, and the chapters left out are the farthest
 * off-screen ones (LRU-for-spatial-locality, §7). Everything not resident is
 * returned as `evict`.
 */
export function planResidentChapters(input: EvictionInput): EvictionPlan {
  const order = input.order ?? CHAPTER_ORDER;
  const cap = input.capMb ?? MOBILE_TEXTURE_MEMORY_CAP_MB;
  const footprint = input.footprintMb ?? chapterMemoryMb;
  const count = order.length;

  const inTimelineOrder = (residentIdx: ReadonlySet<number>): EvictionPlan => {
    const resident: ChapterId[] = [];
    const evict: ChapterId[] = [];
    let residentMb = 0;
    for (let i = 0; i < count; i++) {
      const id = order[i]!;
      if (residentIdx.has(i)) {
        resident.push(id);
        residentMb += footprint(id);
      } else {
        evict.push(id);
      }
    }
    return { resident, evict, residentMb, withinCap: residentMb <= cap };
  };

  if (count === 0) return { resident: [], evict: [], residentMb: 0, withinCap: true };

  // Fail safe: an unknown/absent active chapter → keep only the critical first
  // chapter (arrival, the loader-as-Scene-1 plate), evict the rest. Never nothing.
  const activeIndex = input.active == null ? -1 : order.indexOf(input.active);
  if (activeIndex < 0) return inTimelineOrder(new Set<number>([0]));

  const priority = admissionOrder(count, activeIndex, input.direction);
  const residentIdx = new Set<number>();
  let total = 0;
  for (const idx of priority) {
    const mb = footprint(order[idx]!);
    if (residentIdx.size === 0) {
      // The active chapter is always resident — on-screen is never evicted.
      residentIdx.add(idx);
      total += mb;
    } else if (total + mb <= cap) {
      residentIdx.add(idx);
      total += mb;
    }
  }
  return inTimelineOrder(residentIdx);
}
