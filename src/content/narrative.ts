import type { CoachingGoal } from '@/story/goals';

/**
 * Chapter narrative copy (roadmap §M3 — "Wire all copy/media through the content
 * slot layer"; architecture §10 — "Copy lives in content, not JSX").
 *
 * This is the M3 story surface: the words the four new chapters speak. It is a
 * NEW content module rather than an edit to the M0 `content/copy.ts`, mirroring
 * how M2 added `content/journey.ts` — each milestone owns its copy, so the locked
 * foundation files never change. The film LOGIC (Director, chapters/*) knows
 * nothing of these strings; the M3 chapter DOM (authored in a later chunk) reads
 * them, exactly like HeroType reads `copy.hero`.
 *
 * The voice answers the Awwwards review head-on:
 *   - SECOND PERSON throughout — the VISITOR is the hero, the coach is the guide
 *     (review fixes #1/#75). "You", not "he".
 *   - EMOTIONAL RANGE — a deliberate dark/hard/vulnerable beat (`struggle`) sits
 *     before the turn, so the triumph is earned, not monotone-epic (review #2/#76).
 *   - EFFORT EARNS THE RESULT — the Transformation copy names the visitor's own
 *     scroll as the force pulling the change into the light: "the site is a
 *     training session" (review #74 — the singular concept).
 *   - THE COACH'S VOICE — Legacy speaks in his first person ("I…"), method and
 *     philosophy as load-bearing content, not a montage (roadmap §M3).
 *   - GOAL-CONDITIONED — the Transformation reads back the path the visitor chose
 *     (`byGoal`), so the change they see is *theirs* (review #75).
 *
 * Placeholder voice, consistent with `copy.ts`/`journey.ts`, until the coach's
 * real words are sourced; the STRUCTURE is what M3 locks in so real copy drops in
 * without touching a component.
 */

/** A single second-person narrative beat (eyebrow + statement + supporting line). */
export interface NarrativeBeat {
  /** Small tracked label above the statement. */
  readonly eyebrow: string;
  /** The beat's statement — the line that lands (second person). */
  readonly headline: string;
  /** One or two supporting sentences beneath it. */
  readonly body: string;
}

/**
 * The goal-conditioned read-back shown on the Transformation payoff.
 *
 * This is a SECOND-PERSON caption only — the mechanic is "the change you see is
 * yours." It deliberately carries NO client-name field: the earlier milestones
 * signed each caption with a fabricated client ("Marcus D." etc.); that fake
 * proof is retired (no invented people, no borrowed evidence). The visitor stays
 * the subject of the payoff, which is the whole point of the mechanic.
 */
export interface GoalTransformCopy {
  /** Second-person caption naming what THIS goal's result feels like. */
  readonly caption: string;
}

/** One line of the coach's method, in his own voice (first person). */
export interface MethodPoint {
  readonly title: string;
  readonly detail: string;
}

export const narrative = {
  /**
   * Ch2 — DISCIPLINE. The cost behind the physique: controlled, unglamorous,
   * severe. Second person — this is YOUR work — with a deliberate REST beat (the
   * breath between sets) so the chapter isn't monotone strain (roadmap §M3).
   */
  discipline: {
    beat: {
      eyebrow: 'The Work',
      headline: 'This is the part nobody films.',
      body: 'Before the physique, there are ten thousand quiet reps. No music swell, no audience — just you, the bar, and the decision to do it one more time.',
    } satisfies NarrativeBeat,
    /** The rest beat — a held breath between the sets, not another push. */
    rest: {
      eyebrow: 'Between sets',
      headline: 'Breathe.',
      body: 'The work is patient. So are you. Recovery is where the change is actually written.',
    } satisfies NarrativeBeat,
  },

  /**
   * The EMOTIONAL-RANGE beat (review #2/#76): the dark, hard, vulnerable moment —
   * strain, plateau, doubt — placed BEFORE the turn so the light is earned. It
   * rides the Discipline→Transformation boundary (the storyboard's severest,
   * foggiest breath) and is second person: the visitor's own near-quit.
   */
  struggle: {
    eyebrow: 'The Cost',
    headline: 'There will be a morning you want to quit.',
    body: 'The scale stalls. The mirror lies. Weeks go by with nothing to show. This is the part that separates the people who arrive from the people who only admire — and the only way through it is through it.',
  } satisfies NarrativeBeat,

  /**
   * Ch3 — TRANSFORMATION (the core mechanic). Second person, and it names the
   * visitor's EFFORT as the cause: the scroll they are doing right now is what
   * drags the result out of the dark. Slow, warm, earned — never a magic snap.
   */
  transformation: {
    beat: {
      eyebrow: 'The Turn',
      headline: 'You are the one pulling this into the light.',
      body: 'Keep going. The change moves exactly as far as you carry it — this is your work becoming visible.',
    } satisfies NarrativeBeat,
    /** The live prompt tied to the scroll effort (effort → result). */
    effort: {
      /** Shown while the dissolve is mid-way — urging the last of the effort. */
      urging: 'Keep going —',
      /** Shown once the after has fully resolved — the earned payoff line. */
      resolved: 'You built that.',
    },
  },

  /**
   * Ch4 — LEGACY. The standard, in the COACH'S voice (first person). Philosophy +
   * method as load-bearing content — his thinking made legible, not a montage. The
   * chapter's third beat is "Your Coach" (the real bio in `content.longForm.coach`);
   * `content.credentials` sit beneath as honest SUPPORT. There is deliberately no
   * client-"proof" beat: no genuine, consented client stories exist, so none are
   * invented (the earlier fabricated testimonials are retired).
   */
  legacy: {
    eyebrow: 'The Standard',
    /** The coach's philosophy, first person — the thesis of the whole method. */
    philosophy:
      "I don't sell shortcuts. I build people who no longer need me. Give me a year of your discipline and I'll give you back a body — and a standard — you keep for the rest of your life.",
    /** How he works, in his own words (legible thinking, roadmap acceptance). */
    method: [
      {
        title: 'Evidence over ego',
        detail:
          'Every block is programmed from your numbers, not my opinions. We adjust when the data says to, not when it feels good to.',
      },
      {
        title: 'Sustainable before spectacular',
        detail:
          "We build a physique you can actually hold. If it only survives the photoshoot, I haven't done my job.",
      },
      {
        title: 'Few clients, fully coached',
        detail:
          'I take a handful of people at a time. You get my attention, not a template with your name pasted on top.',
      },
    ] satisfies readonly MethodPoint[],
    /** Section label for the method beat — his voice, legible thinking (not a montage). */
    methodEyebrow: 'How I coach',
  },

  /**
   * Ch5 — DECISION. The direct address: calm, one confident ask, bookending the
   * Arrival's motifs (the room goes quiet, the dust settles). Second person; a
   * single CTA that elevates the persistent primitive without competing with it.
   */
  decision: {
    eyebrow: 'Your Move',
    headline: 'Now it is your turn.',
    body: "You've seen the work, the cost, and the result. The only thing missing from it is you.",
    /** The single, confident conversion ask (M4 wires the flow; the word is M3). */
    cta: 'Apply to train with me',
    /** Quiet reassurance beneath the ask — scarcity as standard, not pressure. */
    reassure: 'By application. A handful of clients at a time.',
  },
} as const;

export type Narrative = typeof narrative;

/**
 * Goal → Transformation read-back (review #75 — "the transformation they see is
 * theirs"). Second-person captions ONLY: the payoff describes what the visitor's
 * OWN result feels like for the path they chose. No client signature — the prior
 * fabricated client names are retired, and the mechanic never needed them (the
 * visitor is the subject). Kept HERE (an M3-owned module) rather than as a field
 * on the M0 `TransformationPair` schema, so no locked contract changes.
 */
export const TRANSFORMATION_COPY_BY_GOAL: Readonly<Record<CoachingGoal, GoalTransformCopy>> = {
  'fat-loss': {
    caption: "Leaner than you've been in years — not starved, sharpened.",
  },
  muscle: {
    caption: 'Real size, earned slowly, built to stay on you.',
  },
  recomp: {
    caption: 'Lighter and stronger at once — the hard, rare middle path.',
  },
  prep: {
    caption: 'Stage-ready, peaked to the day, every detail accounted for.',
  },
};

/**
 * Canonical id of the transformation pair to show for a goal. This is an INERT
 * routing seam: it maps each goal to the id a real, consented before/after pair
 * WOULD carry once such imagery is captured. `content.transformations` is
 * intentionally empty today (no fabricated client pairs), so nothing resolves
 * against these ids yet and nothing renders from them — the Transformation
 * chapter runs entirely on the second-person captions above. Kept so the wiring
 * exists the day genuine pairs are shot; never used to imply evidence that isn't
 * there.
 */
export const TRANSFORMATION_ID_BY_GOAL: Readonly<Record<CoachingGoal, string>> = {
  'fat-loss': 'transformation-fat-loss',
  muscle: 'transformation-muscle',
  recomp: 'transformation-recomp',
  prep: 'transformation-prep',
};

/**
 * Resolve which transformation pair id to render for the current goal. A visitor
 * who has not chosen sees the balanced `recomp` path — the neutral spine's mood —
 * so the mechanic is always populated and never forks the narrative.
 */
export function transformationIdForGoal(goal: CoachingGoal | null): string {
  return TRANSFORMATION_ID_BY_GOAL[goal ?? 'recomp'];
}

/** Resolve the goal-conditioned read-back copy (null → the balanced default). */
export function transformationCopyForGoal(goal: CoachingGoal | null): GoalTransformCopy {
  return TRANSFORMATION_COPY_BY_GOAL[goal ?? 'recomp'];
}
