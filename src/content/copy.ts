/**
 * All site copy (architecture §10 — "Copy lives in content, not JSX").
 *
 * Nothing about the film logic knows or cares what the specific words are.
 * M0 provides only the structural/site-chrome strings the foundation needs
 * (metadata, brand). Chapter/marketing copy is authored in later milestones.
 */

export const copy = {
  brand: {
    name: 'ATLAS',
    tagline: '', // authored later
  },
  meta: {
    title: 'ATLAS',
    /**
     * SEO + social description (authored in M4 chunk 7 — the seam M0 left as
     * `// authored in M4 (SEO)`). Composed VERBATIM from the already-approved hero
     * voice below — the sub-line, then the display line — so the searchable/shareable
     * summary invents NO claim about the coach, the programs, results, pricing, or
     * location that the experience does not already make. If the hero copy is ever
     * re-authored, keep this in step with it (the SEO smoke asserts the reuse).
     */
    description: 'Elite physique coaching. By invitation. Discipline is the difference.',
    /**
     * Open Graph / social share image. Placeholder-first: the asset pipeline defines
     * NO share card yet (only the reveal video's black first-frame poster, which is
     * not a social asset), so the SLOT is declared but intentionally empty. The
     * metadata layer emits an `og:image` / `twitter:image` ONLY once a real 1200×630
     * card is registered here (asset pipeline, M7). An empty string means "omit" —
     * never a broken preview tag, and never fabricated photography.
     */
    ogImage: '',
  },
  /**
   * Hero (Chapter 1 — "The Arrival") copy. Sparse and confident per the visual
   * language: minimal words, high contrast, photography + motion carry the
   * story. Placeholder voice until the coach's real words are sourced (M3).
   */
  hero: {
    /** Large cinematic display line that resolves in Scene 6 (focus-pull-in). */
    headline: 'Discipline is the difference.',
    /** Quiet sub-line beneath it. */
    subhead: 'Elite physique coaching. By invitation.',
    /** Persistent conversion affordance label (CTA primitive, present from Scene 1). */
    cta: 'Begin',
    /** Sound / enter ceremony label (doubles as iOS gyro permission). */
    enter: 'Enter with sound',
    /** Scroll wayfinding cue. */
    scrollCue: 'Scroll',
  },
} as const;

export type Copy = typeof copy;
