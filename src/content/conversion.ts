/**
 * Conversion content (roadmap §M4 — "Conversion System"; the milestone the review
 * flagged as the site's weakest point). Architecture §10 — "Copy lives in content,
 * not JSX."
 *
 * This is the M4 conversion surface: the RATIONAL-BRAIN words the cinematic film
 * deliberately withholds — what happens after you apply, how the coaching is
 * positioned, what the application asks, and a low-commitment path for the visitor
 * who isn't ready yet. It is a NEW content module rather than an edit to the M0
 * `content/copy.ts` or the M3 `content/narrative.ts`, mirroring how each milestone
 * owns its own copy so the locked foundation files never change. The film LOGIC
 * (Director, chapters/*) and the M3 chapter DOM know nothing of these strings; the
 * M4 conversion UI (authored in later chunks) reads them, exactly like the chapter
 * overlays read `narrative`.
 *
 * It answers the Awwwards review §3 conversion critique head-on:
 *   - NO RATIONAL-BRAIN INFO / "what happens after you apply" → `process`.
 *   - NO PRICING / POSITIONING → `investment` (framed, honest; the exact figure is
 *     placeholder-first — shared in the consultation — but the POSITIONING is here).
 *   - THE ONE CTA AT THE END IS THE FLAW → `apply` gives the high-intent path a
 *     real, on-brand application; `leadCapture` gives the ~95% who leave a
 *     low-commitment way to stay in the story ("nothing for the not-ready").
 *
 * SECOND PERSON throughout (the VISITOR is the hero, review #1/#75), and in the
 * coach's own first person where he speaks (consistent with `narrative.legacy`).
 *
 * NOT DUPLICATED HERE: the program BREAKDOWN already lives in `content.programs`
 * (M3), and contact/socials in `content.contact`. The later M4 "rational-brain
 * info surface" chunk renders `content.programs` + `content.contact` ALONGSIDE this
 * module's `process`/`investment` — this file adds only the conversion-flow copy
 * those slots don't cover, so there is one source of truth for each fact.
 *
 * Placeholder voice + placeholder investment, consistent with `copy.ts` /
 * `narrative.ts` / `journey.ts`; the STRUCTURE (steps, field schema, confirmation,
 * privacy) is what M4 locks in so the coach's real words, price model, and form
 * endpoints drop in later WITHOUT touching a component.
 */

/** One step of "what happens after you apply" (ordered; `step` is 1-based). */
export interface ProcessStep {
  readonly step: number;
  readonly title: string;
  readonly detail: string;
}

/** Pricing / positioning copy. The exact figure is placeholder-first (see `note`). */
export interface InvestmentCopy {
  readonly eyebrow: string;
  readonly headline: string;
  readonly detail: string;
  /** Why no number is shown yet — the real pricing model lands in a later chunk. */
  readonly note: string;
}

/** The input types the application form supports (rendered by a later M4 chunk). */
export type ApplyFieldType = 'text' | 'email' | 'select' | 'textarea';

/**
 * A single application field — DATA only. This chunk defines the field schema; the
 * form that renders and validates it is a later M4 chunk. `options` is present only
 * for `select` fields (placeholder options; the goal field can be enriched from the
 * personalization store when the form is built).
 */
export interface ApplyField {
  readonly id: string;
  readonly label: string;
  /** Placeholder / helper prompt shown in or beneath the field. */
  readonly prompt: string;
  readonly type: ApplyFieldType;
  readonly required: boolean;
  readonly options?: readonly string[];
}

/** A submitted-flow confirmation (shown after a successful send). */
export interface FlowConfirmation {
  readonly title: string;
  readonly detail: string;
}

/** The high-intent application / consultation flow copy. */
export interface ApplyFlow {
  readonly eyebrow: string;
  readonly title: string;
  readonly intro: string;
  readonly fields: readonly ApplyField[];
  readonly submitLabel: string;
  readonly confirmation: FlowConfirmation;
  /** Reassurance beneath the submit — how the visitor's details are handled. */
  readonly privacy: string;
}

/** The low-commitment lead-capture flow for the ~95% who aren't ready to apply. */
export interface LeadCaptureFlow {
  readonly eyebrow: string;
  readonly title: string;
  readonly intro: string;
  /** The low-commitment offer given in exchange for an email (free primer/guide). */
  readonly offer: string;
  readonly emailLabel: string;
  readonly emailPrompt: string;
  readonly submitLabel: string;
  readonly confirmation: FlowConfirmation;
  readonly privacy: string;
}

/** Copy for one express / multi-moment CTA control (a dock button; chunk 5). */
export interface ExpressCtaCopy {
  /** Short visible label on the control. */
  readonly label: string;
  /** Complete accessible name — the visible label is terse, so this carries the full ask. */
  readonly ariaLabel: string;
}

/**
 * The express / multi-moment CTA dock copy (chunk 5): the persistent pair offered
 * across the film — the high-intent skip-to-apply path and the low-commitment lead
 * path. STRINGS ONLY; which conversion intent each control opens is behaviour (see
 * `components/conversion/express-cta`), deliberately not encoded in content.
 */
export interface ExpressCtaSet {
  /** Accessible landmark name for the dock. */
  readonly ariaLabel: string;
  /** The high-intent "skip to the application" CTA. */
  readonly apply: ExpressCtaCopy;
  /** The low-commitment "not ready yet" lead CTA. */
  readonly lead: ExpressCtaCopy;
}

/**
 * The rational-brain INFORMATION SURFACE copy (chunk 6). STRINGS ONLY, and only the
 * strings the other slots don't already own: the persistent trigger's label + name,
 * and the two body section headings. The section CONTENT is NOT duplicated here — it
 * is the EXISTING `process`, `content.programs` (M3), and `investment`, exactly as
 * this module's header comment promises ("one source of truth for each fact"). No
 * invented sections; which intent the trigger opens is behaviour (see
 * `components/conversion/info-cta`), deliberately not encoded in content.
 */
export interface InfoSurfaceCopy {
  /** The persistent, findable trigger that opens the info surface. */
  readonly trigger: {
    /** Short visible label on the control (the accessible name carries the full ask). */
    readonly label: string;
    /** Complete accessible name — the visible label is terse. */
    readonly ariaLabel: string;
  };
  /** Heading for the "what happens after you apply" section (the steps are `process`). */
  readonly processTitle: string;
  /** Heading for the program-breakdown section (the programs are `content.programs`). */
  readonly programsTitle: string;
}

export const conversion = {
  /**
   * "What happens after you apply" (review §3 — the rational brain has no idea what
   * it's signing up for). Four honest, second-person steps that de-risk the ask:
   * the visitor sees it is a conversation and a bespoke plan, not a checkout.
   */
  process: [
    {
      step: 1,
      title: 'You apply',
      detail:
        'A few honest questions about where you are and where you want to be. Five minutes — no commitment beyond your attention.',
    },
    {
      step: 2,
      title: 'We talk',
      detail:
        "If it looks like a fit, we have a real conversation. No script, no pitch — I need to understand you before I'd ever take you on.",
    },
    {
      step: 3,
      title: 'Your plan',
      detail:
        'Training, nutrition, and weekly check-ins built around your life and your numbers — not a template with your name pasted on top.',
    },
    {
      step: 4,
      title: 'We start',
      detail:
        'You check in every week, I adjust, and we hold the standard together until it belongs to you and no longer needs me.',
    },
  ] satisfies readonly ProcessStep[],

  /**
   * Pricing / positioning (review §3 — "no pricing/positioning"). The POSITIONING
   * is stated plainly and on-brand; the exact figure is placeholder-first — shared
   * in the consultation once fit is mutual — so no number is invented here. The
   * real pricing model drops into `note`/a field later without touching the UI.
   */
  investment: {
    eyebrow: 'The Investment',
    headline: 'Coaching, not a subscription.',
    detail:
      'This is direct access to me and a plan built for one person — you. It is priced accordingly, and it is not for everyone. If you are looking for the cheapest option, I am not it.',
    note: 'The exact investment is shared in your consultation, once we both know it is a fit.',
  } satisfies InvestmentCopy,

  /**
   * The high-intent APPLICATION flow — the review's headline fix: the single
   * end-of-film CTA is not enough, so the ask is a real, graceful, on-brand path.
   * Field schema is DATA; the form + validation + scheduler/CRM submit seam are a
   * later M4 chunk. The `goal` options intentionally mirror the personalization
   * goals (story/goals) as placeholders; the form chunk can bind them live.
   */
  apply: {
    eyebrow: 'Apply',
    title: 'Apply to train with me',
    intro:
      'A handful of clients at a time, coached directly. Tell me where you are — if it is a fit, we will talk.',
    fields: [
      {
        id: 'name',
        label: 'Your name',
        prompt: 'What should I call you?',
        type: 'text',
        required: true,
      },
      {
        id: 'email',
        label: 'Email',
        prompt: 'you@example.com',
        type: 'email',
        required: true,
      },
      {
        id: 'goal',
        label: 'What are you chasing?',
        prompt: 'Pick the closest',
        type: 'select',
        required: true,
        options: ['Lose fat', 'Build muscle', 'Recomposition', 'Competition prep'],
      },
      {
        id: 'experience',
        label: 'Where are you now?',
        prompt: 'Pick the closest',
        type: 'select',
        required: true,
        options: ['New to training', 'A few years in', 'Experienced', 'Competed before'],
      },
      {
        id: 'commitment',
        label: 'What are you willing to change?',
        prompt: 'Be honest — this is the part that matters most.',
        type: 'textarea',
        required: true,
      },
    ],
    submitLabel: 'Send application',
    confirmation: {
      title: 'Application received.',
      detail: 'I read every one myself. If it is a fit, you will hear from me within a few days.',
    },
    privacy: 'Your details stay between us. No lists, no spam — ever.',
  } satisfies ApplyFlow,

  /**
   * LEAD CAPTURE for the ~95% (review §3 — "nothing for the visitor who isn't
   * ready"). A low-commitment offer keeps them in the story instead of losing them
   * at the door; the email + retargeting seam is wired in a later M4 chunk.
   */
  leadCapture: {
    eyebrow: 'Not ready yet?',
    title: 'Take the first rep with you.',
    intro: 'You do not have to decide today. Take the standard I start every client on and use it.',
    offer: 'A free training & nutrition primer — the exact foundations, no fluff.',
    emailLabel: 'Email',
    emailPrompt: 'you@example.com',
    submitLabel: 'Send it to me',
    confirmation: {
      title: 'It is on its way.',
      detail: 'Check your inbox. When you are ready for the real thing, you know where to find me.',
    },
    privacy:
      'One useful email, and only when I have something worth your time. Unsubscribe anytime.',
  } satisfies LeadCaptureFlow,

  /**
   * EXPRESS / MULTI-MOMENT CTAs (review §6.5/§8.1 — "multiple motivated conversion
   * moments, not one; an express path that lets high-intent users skip to action; a
   * low-commitment lead capture for the 95%"). The words for the persistent dock
   * chunk 5 renders across the film. Terse visible labels with complete accessible
   * names; second person / the coach's first person, matching `apply`/`leadCapture`.
   *
   * Exactly TWO controls — no invented CTAs: the high-intent `apply` skip-to-apply and
   * the low-commitment "not ready yet" lead path. Both route into the EXISTING
   * conversion surface (see `express-cta` for the intent mapping); this slot adds copy
   * only, touching nothing above it.
   */
  express: {
    ariaLabel: 'Get started',
    apply: {
      label: 'Apply',
      ariaLabel: 'Apply to train with me',
    },
    lead: {
      label: 'Not ready yet?',
      ariaLabel: 'Not ready to apply? Take the free training primer',
    },
  } satisfies ExpressCtaSet,

  /**
   * INFORMATION SURFACE (roadmap §M4 — "Rational-brain content: clear program
   * breakdown, process ('what happens after you apply'), and pricing/positioning —
   * accessible without the full journey"; acceptance — "program/pricing/process are
   * findable"; review §3.3 "a ready-to-buy visitor literally cannot find out what
   * they'd be buying", §4.2 "how does anyone find programs … without scrubbing the
   * whole film", §6.5 "accessible, honest program/process/pricing info"). Chunk 6.
   *
   * The rational-brain words made reachable at ANY point — NOT a new fact set. The
   * info surface renders the EXISTING `process` (what happens after you apply),
   * `content.programs` (the program breakdown, M3), and `investment` (positioning in
   * the surface's shared header via `headerForIntent('info')`, and the honest
   * placeholder-first figure note in the body). This slot therefore adds ONLY the two
   * strings those slots don't cover — the persistent trigger's copy and the two body
   * section headings — inventing no sections and duplicating no fact.
   */
  info: {
    trigger: {
      label: 'The details',
      ariaLabel: 'See the program, process, and investment — without scrolling the whole film',
    },
    processTitle: 'What happens after you apply',
    programsTitle: 'How we could work together',
  } satisfies InfoSurfaceCopy,
} as const;

export type ConversionContent = typeof conversion;
