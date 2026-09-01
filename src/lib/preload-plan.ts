import type { ChapterId } from '@/story/schema';
import type { Normalized, ScrollDirection } from '@/types';
import { CHAPTER_ORDER, planResidentChapters } from '@/lib/texture-budget';

/**
 * Predictive-preload policy (architecture §7 "Predictive preload: while viewing
 * chapter N, background-fetch chapter N+1's assets, triggered by scroll progress
 * thresholds"; §7 mechanics "Never block first paint; stream progressively";
 * roadmap M6 L191 "Loading/predictive-preload polish").
 *
 * This is the PURE decision layer of predictive loading — the sibling of the M6
 * Chunk-1 eviction policy (lib/texture-budget). Given where the playhead is (the
 * active chapter), which way it is travelling, how far it has committed INTO the
 * active chapter, and which chapters are already warm, it decides which chapters'
 * assets should be fetched NEXT — and in what priority order. It holds NO DOM, NO
 * `Image`, NO `fetch`: it decides chapters, never touches the network. The thin
 * DOM system (systems/predictive-preloader) consumes this plan and does the actual
 * graceful browser fetch. Keeping the decision pure is what lets us machine-check
 * it offline (scripts/m6-preload-smoke), exactly like the eviction planner.
 *
 * It DEFERS the "which chapters may be resident at all" question to Chunk 1's
 * planResidentChapters: the preload target is precisely the eviction policy's
 * RESIDENT set. That single reuse is the whole point — the loader can never warm a
 * chapter that the memory policy would immediately evict, so on a memory-
 * constrained device predictive preload self-limits to exactly what will stay
 * resident, and the two policies can never disagree.
 *
 * DESIGN INVARIANTS (all machine-checked in scripts/m6-preload-smoke.cjs):
 *   - Bounded by residency: `warmNext ⊆ target ⊆ planResidentChapters(...).resident`
 *     for the same inputs — never warms what eviction would drop.
 *   - On-screen first: the ACTIVE chapter is always the top preload priority when
 *     it is not yet warm (you are looking at it), regardless of threshold.
 *   - Threshold-gated look-ahead (§7): a NON-active chapter (the neighbour ahead,
 *     then behind) is only offered once the playhead has committed past the
 *     threshold WITHIN the active chapter — entering a chapter does not instantly
 *     fetch the next one; crossing its midpoint (committed travel) does.
 *   - Direction bias: the neighbour in the travel direction is preferred (going
 *     down warms N+1 before N-1; going up warms N-1 before N+1; idle reads
 *     forward), matching the eviction policy's admission bias.
 *   - Fail-safe: an unknown/absent active chapter → warm only the critical first
 *     chapter (arrival), unconditionally (the loader-as-Scene-1 plate).
 *   - Total & pure: never throws for hostile input; never mutates its inputs;
 *     already-warm chapters are always dropped so it converges (warmNext empties).
 */

/**
 * Fraction INTO the active chapter (0..1) at which look-ahead preloading of the
 * next chapter is armed. Below this the visitor may still reverse or linger, so
 * only the active chapter is fetched; at/above it forward travel is committed and
 * the next chapter is worth warming. Single source of truth — the DOM system
 * imports this same constant for its recompute guard, so the "when" can never
 * drift between the policy and its driver.
 */
export const PREDICTIVE_PRELOAD_THRESHOLD: Normalized = 0.5;

/** The signals the preload planner reads (all already live in the scroll/quality stores). */
export interface PreloadInput {
  /** The chapter the playhead is within, or null before authoring / at rest. */
  readonly active: ChapterId | null;
  /** Scroll travel direction — biases which neighbour is warmed first (§7). */
  readonly direction: ScrollDirection;
  /** Progress WITHIN the active chapter, 0..1 — gates look-ahead (§7 thresholds). */
  readonly chapterLocalProgress: Normalized;
  /** Chapters whose assets are already warm (fetched) — never re-offered. */
  readonly warmed: readonly ChapterId[];
  /** Resident-memory ceiling (MB) forwarded to the eviction policy (§8 R3). */
  readonly capMb?: number;
  /** Override the chapter order (tests inject synthetic timelines). */
  readonly order?: readonly ChapterId[];
  /** Override the footprint source (forwarded to the eviction policy). */
  readonly footprintMb?: (chapter: ChapterId) => number;
  /** Override the look-ahead threshold (tests pin it explicitly). */
  readonly threshold?: number;
}

/** The preload decision: what to fetch next, and the residency set it is drawn from. */
export interface PreloadPlan {
  /**
   * Chapters to warm now, in fetch priority (highest first). The driver may fetch
   * the whole list or just the head each tick; either way, fetching in order warms
   * the on-screen chapter first, then the neighbour in the direction of travel.
   */
  readonly warmNext: readonly ChapterId[];
  /**
   * The residency target this preload is bounded by — exactly Chunk 1's resident
   * set for these inputs. Exposed so the driver / tests can assert the bound.
   */
  readonly target: readonly ChapterId[];
}

/**
 * Priority-rank the target chapters by proximity to the active chapter, biased by
 * travel direction (active first, then the neighbour ahead, then behind, fanning
 * outward). Only chapters present in `target` are ranked, so the result is always
 * a subset of the residency set. Pure. This intentionally re-derives the same
 * direction convention as the eviction planner's admission order rather than
 * importing its private helper, so lib/texture-budget stays byte-for-byte locked.
 */
function rankByProximity(
  target: readonly ChapterId[],
  order: readonly ChapterId[],
  activeIndex: number,
  direction: ScrollDirection,
): ChapterId[] {
  const inTarget = new Set(target);
  const count = order.length;
  const ranked: ChapterId[] = [];
  const active = order[activeIndex];
  if (active !== undefined && inTarget.has(active)) ranked.push(active);
  const forwardFirst = direction !== 'up'; // 'down' and 'idle' read forward
  for (let step = 1; step < count; step++) {
    const near = forwardFirst ? activeIndex + step : activeIndex - step;
    const far = forwardFirst ? activeIndex - step : activeIndex + step;
    if (near >= 0 && near < count) {
      const id = order[near]!;
      if (inTarget.has(id)) ranked.push(id);
    }
    if (far >= 0 && far < count) {
      const id = order[far]!;
      if (inTarget.has(id)) ranked.push(id);
    }
  }
  return ranked;
}

/**
 * Decide which chapters' assets to warm next for the current playhead position.
 *
 * Algorithm: the preload TARGET is the eviction policy's resident set (so we never
 * warm what would be evicted). Within that set, the active chapter is always
 * eligible; the look-ahead neighbours become eligible only once the playhead has
 * committed past the threshold within the active chapter. Rank the eligible,
 * not-yet-warm chapters by direction-biased proximity → `warmNext`.
 */
export function planPreload(input: PreloadInput): PreloadPlan {
  const order = input.order ?? CHAPTER_ORDER;
  const threshold = input.threshold ?? PREDICTIVE_PRELOAD_THRESHOLD;
  const warmed = new Set(input.warmed);

  // Target = Chunk 1's resident set (cap-bounded, direction-aware). Never warm
  // beyond what the memory policy would keep resident.
  const { resident: target } = planResidentChapters({
    active: input.active,
    direction: input.direction,
    capMb: input.capMb,
    order,
    footprintMb: input.footprintMb,
  });

  const activeIndex = input.active == null ? -1 : order.indexOf(input.active);

  // Fail-safe: no known active chapter → warm the critical set (Chunk 1 returns
  // [arrival]) unconditionally; the threshold has no meaning without a chapter.
  if (activeIndex < 0) {
    return { warmNext: target.filter((id) => !warmed.has(id)), target };
  }

  const committed = input.chapterLocalProgress >= threshold;
  const activeId = order[activeIndex];
  const ranked = rankByProximity(target, order, activeIndex, input.direction);

  const warmNext = ranked.filter((id) => {
    if (warmed.has(id)) return false;
    const isActive = id === activeId;
    // The active chapter is always eligible; look-ahead waits for commitment.
    return isActive || committed;
  });

  return { warmNext, target };
}
