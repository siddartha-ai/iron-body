import type { SiteContent } from '@/content/schema';

/**
 * The site content instance (architecture §10).
 *
 * Placeholder-first for MEDIA: every `MediaRef.id` below is registered in
 * `content/manifest.ts` and resolves (per tier) through `resolve-asset.ts`. The
 * real Arrival hero plate is wired (M7 asset integration); the remaining chapter
 * plates are honest stand-ins until their processed masters are produced.
 *
 * FAITHFUL for COPY (M7 long-form): the `longForm` surface and the practice
 * facts (`programs`, `credentials`, `contact`) are transcribed verbatim from the
 * coach's own site. Nothing is invented — every price, count and inclusion is
 * exactly as stated.
 *
 * A DELIBERATE ABSENCE: `transformations` and `testimonials` are intentionally
 * EMPTY. The previous milestones seeded fabricated client names, before/after
 * metrics and quotes as placeholders; those are retired here rather than
 * replaced with new fakes. No real client imagery or client proof is available,
 * so the trust slots stay honestly empty (their consumers are guarded and render
 * nothing) until genuine, consented client material exists. The coach's own
 * photos are never presented as client transformations.
 */
export const content: SiteContent = {
  chapters: [
    {
      // Ch1 — ARRIVAL (M1, locked). Video-ONLY hero: the uploaded production reveal
      // (coach.MOV) is the sole visual media for the whole Arrival experience. The
      // 2.5D photo plate below is retained ONLY as the prefers-reduced-motion still
      // is derived from the video (see `poster`) — it does NOT appear during normal
      // video playback and there is no video→photo cross-dissolve (product decision,
      // 2026-08-24). The plate set stays declared so the codebase/manifest are intact.
      id: 'arrival',
      heroLayers: [
        {
          id: 'coach-hero',
          color: { id: 'coach-hero.color', alt: 'The coach, emerging from shadow' },
          depth: { id: 'coach-hero.depth', alt: 'Depth map for the coach hero plate' },
          mask: { id: 'coach-hero.mask', alt: 'Subject separation mask for the coach hero plate' },
        },
      ],
      video: { id: 'hero-reveal.video', alt: 'Cinematic reveal of the coach in the gym' },
      // A frame FROM the reveal (video-derived): the loading visual shown under the
      // video and the reduced-motion still. Never the old side-profile photograph.
      poster: { id: 'hero-reveal.poster', alt: 'The coach mid-session in the gym' },
    },
    {
      // Ch2 — DISCIPLINE. Scroll-scrubbed training over a real-time 2.5D plate of
      // the work itself (architecture §6 — "Ch2 training = scroll-scrubbed video").
      id: 'discipline',
      heroLayers: [
        {
          id: 'discipline-training',
          color: { id: 'discipline-training.color', alt: 'The coach mid-set under hard light' },
          depth: { id: 'discipline-training.depth', alt: 'Depth map for the training plate' },
          mask: {
            id: 'discipline-training.mask',
            alt: 'Subject separation mask for the training plate',
          },
        },
      ],
      video: {
        id: 'discipline-training.video',
        alt: 'Scroll-scrubbed training: controlled, unglamorous reps',
      },
    },
    {
      // Ch3 — TRANSFORMATION (core mechanic). No FIXED hero layer, and the
      // `transformations` pairs below are intentionally empty (no fabricated
      // client before/afters). The chapter runs entirely on its second-person
      // narrative mechanic (content/narrative.ts) — the visitor is the subject —
      // so it needs no invented client imagery to function.
      id: 'transformation',
      heroLayers: [],
    },
    {
      // Ch4 — LEGACY. DOM/UI over a light 3D backdrop plate (architecture §6). The
      // coach's philosophy/method (his voice) lives in narrative.legacy; the
      // credibility strip reads `credentials` below. Client `testimonials` are
      // intentionally empty and their render is guarded to nothing.
      id: 'legacy',
      heroLayers: [
        {
          id: 'legacy-portrait',
          color: { id: 'legacy-portrait.color', alt: 'The coach, considered and still' },
          depth: { id: 'legacy-portrait.depth', alt: 'Depth map for the legacy portrait' },
          mask: {
            id: 'legacy-portrait.mask',
            alt: 'Subject separation mask for the legacy portrait',
          },
        },
      ],
    },
    {
      // Ch5 — DECISION. Direct-gaze close, real-time 2.5D (architecture §6),
      // bookending the Arrival motifs. Single confident CTA lives in
      // narrative.decision; the flow is wired at M4.
      id: 'decision',
      heroLayers: [
        {
          id: 'decision-portrait',
          color: { id: 'decision-portrait.color', alt: 'The coach, meeting your eyes directly' },
          depth: { id: 'decision-portrait.depth', alt: 'Depth map for the decision portrait' },
          mask: {
            id: 'decision-portrait.mask',
            alt: 'Subject separation mask for the decision portrait',
          },
        },
      ],
    },
  ],

  /**
   * Ch3 before/after pairs — INTENTIONALLY EMPTY. Real, consented client
   * before/after imagery does not exist yet; rather than fabricate it (the prior
   * placeholder clients are retired), the slot stays honestly empty. The
   * Transformation chapter's mechanic does not depend on this array.
   */
  transformations: [],

  /**
   * Client stories — INTENTIONALLY EMPTY. No genuine client testimonials are
   * available, so this trust slot is left empty rather than seeded with invented
   * names/quotes. The Legacy chapter's testimonial render is guarded and shows
   * nothing while this is empty; the credibility below carries the standard.
   */
  testimonials: [],

  /**
   * Coaching offerings — the two REAL ways to work together, consumed by the M4
   * information surface (`conversion-info-panel`). Prices/terms are authoritative
   * in `longForm.pricing`; these summaries stay copy-only to avoid duplication.
   */
  programs: [
    {
      id: 'program-core',
      name: 'Core Coaching',
      summary:
        'The essential weekly system, and the best place to start: custom training, a personalized nutrition plan, a supplement protocol, weekly text/voice check-ins, a 30-minute weekly video call, and email support.',
    },
    {
      id: 'program-fsop',
      name: 'Full Scope Optimization Protocol (FSOP)',
      summary:
        'Private 1:1 coaching for the top 10%. Everything in Core plus all fifteen pillars — training, nutrition, hormones, recovery, mindset, life structure, relationships and personality — engineered together, not stacked. Application only.',
    },
  ],

  /**
   * Credibility markers — SUPPORT content for the Legacy chapter's standard beat.
   * These are transcribed practice facts, NOT invented certifications (the prior
   * fabricated "IFBB Pro / MSc / Precision Nutrition" labels are removed). Each
   * line is directly supported by the coach's own material.
   */
  credentials: [
    { id: 'credential-years', label: '10+ years in the game' },
    { id: 'credential-direct', label: '1:1 — coached directly, no hand-offs' },
    { id: 'credential-roster', label: 'Veterans & Active Duty on the roster' },
    { id: 'credential-base', label: 'Chiang Mai · clients worldwide' },
  ],

  /**
   * Contact + socials — the REAL destinations from the coach's apply section.
   * The Instagram URL is the canonical profile for the stated handle (@rndnmotion).
   */
  contact: {
    email: 'randy2lowe@gmail.com',
    socials: [{ platform: 'Instagram', url: 'https://www.instagram.com/rndnmotion' }],
  },

  /**
   * M7 LONG-FORM — the real business content, transcribed faithfully from the
   * coach's site. Consumed by the three informational chapters (pillars/offer/
   * coach) rendered in the ATLAS visual language.
   */
  longForm: {
    // "10 YEARS, DISTILLED" — the credibility strip folded into the Pillars intro.
    credibility: {
      eyebrow: 'Ten years, distilled',
      headline: 'Every protocol I run on myself — handed to you.',
      lede: "A decade of training, competing, coaching, filming, building companies and living on the road — condensed into one system you don't have to reverse-engineer.",
      stats: [
        { id: 'stat-years', value: '10+', label: 'Years in the game' },
        { id: 'stat-pillars', value: '15', label: 'Pillars covered' },
        { id: 'stat-coached', value: '1:1', label: 'Coached by me' },
        { id: 'stat-minimum', value: '3 mo', label: 'Minimum commitment' },
      ],
    },

    // "THE FIFTEEN PILLARS — One protocol. Every lever."
    pillars: {
      eyebrow: 'The fifteen pillars',
      headline: 'One protocol. Every lever.',
      lede: 'Every lever that moves a physique — and a life — engineered together, not stacked.',
      items: [
        {
          number: '01',
          title: 'Fitness & Training Architecture',
          description:
            'Periodized strength, hypertrophy, conditioning, mobility and body-composition — programmed around your schedule, injury history, sport and travel. Rebuilt weekly, not templated.',
        },
        {
          number: '02',
          title: 'Nutrition & Fueling',
          description:
            'Macro targets, meal architecture, hydration, gut health, fasting windows and travel/restaurant playbooks. Bloodwork-guided, not guesswork.',
        },
        {
          number: '03',
          title: 'Supplementation Strategy',
          description:
            'Foundational, performance and situational stacks — dosed and timed against your labs, training load and life season.',
        },
        {
          number: '04',
          title: 'Hormone & Advanced Protocols',
          description:
            'Education and coaching on hormone optimization, peptide strategy and modern longevity protocols — reviewed alongside your prescribing physician.',
        },
        {
          number: '05',
          title: 'Nootropics & Cognition',
          description:
            'Focus, deep-work, memory and stress-load stacks. Built for founders, operators, creatives and anyone whose income depends on their brain.',
        },
        {
          number: '06',
          title: 'Sleep & Recovery',
          description:
            'Sleep architecture, HRV, breath work, cold, heat, sauna, red light, jet-lag protocols and the full recovery playbook.',
        },
        {
          number: '07',
          title: 'Mental, Mindset & Life OS',
          description:
            'Weekly life coaching — identity, discipline, purpose, emotional regulation and mental resilience. 10 years of veteran-to-athlete-to-entrepreneur transitions.',
        },
        {
          number: '08',
          title: 'Environment & Rituals',
          description:
            'Morning and evening rituals, sunlight, movement snacks, phone hygiene, deep-work blocks, home and travel setup — the daily architecture that quietly compounds.',
        },
        {
          number: '09',
          title: 'Aesthetics & Presence',
          description:
            'Posing, on-camera presence, wardrobe, skin, hair and grooming — how you show up when the physique matters visually. Actor and stage-tested.',
        },
        {
          number: '10',
          title: 'Business & Wealth Alignment',
          description:
            "How to run a body that runs a business. Energy management, calendar architecture and travel schedules that don't destroy the physique.",
        },
        {
          number: '11',
          title: 'Metrics & Testing',
          description:
            'Quarterly bloodwork, DEXA/InBody, HRV, sleep, glucose and lift benchmarks. Every input is measured; every measurement drives the next block.',
        },
        {
          number: '12',
          title: 'Direct Access',
          description:
            'Private thread with me. Weekly check-ins, monthly deep-dives, and calls when the moment calls for it. No hand-offs, no assistant coaches.',
        },
        {
          number: '13',
          title: 'Life Structure & Systems',
          description:
            'Calendar design, accountability loops, decision frameworks, travel systems and the habits that make discipline automatic.',
        },
        {
          number: '14',
          title: 'Female Relationships & Social Dynamics',
          description:
            'How you relate, lead and communicate. Boundary work, masculine-feminine polarity, dating strategy, relationship repair and social calibration.',
        },
        {
          // Pillar 15 — the pillar GRID screenshots were cropped at 14, so this
          // card's own wording was not directly captured. Its title and
          // description are reconstructed from two corroborating on-site sources:
          // the "What's included" line "Personality optimization — voice,
          // presence, charisma, storytelling" and the FSOP hero, which names
          // "personality" as an engineered dimension. Flagged `unverified` so the
          // reconstruction is surfaced honestly, never presented as captured text.
          number: '15',
          title: 'Personality Optimization',
          description: 'Voice, presence, charisma and storytelling.',
          unverified: true,
        },
      ],
    },

    // "WHAT'S INCLUDED — Everything the work requires." (the FSOP inclusion list).
    included: {
      eyebrow: "What's included",
      headline: 'Everything the work requires.',
      lede: 'Everything the FSOP protocol includes, in full.',
      items: [
        {
          id: 'inc-01',
          label: '1:1 onboarding call + full intake (training age, labs, lifestyle, goals, roles)',
        },
        { id: 'inc-02', label: 'Custom training program, updated weekly to match travel and load' },
        { id: 'inc-03', label: 'Personalized nutrition, hydration and travel-eating protocols' },
        {
          id: 'inc-04',
          label: 'Full supplementation stack — foundational, performance and situational',
        },
        {
          id: 'inc-05',
          label: 'Hormone, peptide and longevity protocol education (reviewed with your physician)',
        },
        { id: 'inc-06', label: 'Nootropic and cognition stack for deep-work seasons' },
        { id: 'inc-07', label: 'Sleep, HRV, breath, cold, heat and jet-lag recovery playbooks' },
        {
          id: 'inc-08',
          label: 'Weekly life-coaching check-ins — identity, discipline, relationships',
        },
        {
          id: 'inc-09',
          label: 'Life structure audit — calendar, habits, accountability, decision frameworks',
        },
        { id: 'inc-10', label: 'Female relationships & social-dynamics coaching' },
        {
          id: 'inc-11',
          label: 'Personality optimization — voice, presence, charisma, storytelling',
        },
        { id: 'inc-12', label: 'Monthly 60-min strategy call' },
        { id: 'inc-13', label: 'Private message channel — direct to me, not a team' },
        { id: 'inc-14', label: 'Quarterly bloodwork interpretation and full recalibration' },
        { id: 'inc-15', label: 'Travel, competition, shoot and stage prep support' },
        {
          id: 'inc-16',
          label: 'The complete 10-year knowledge vault — every protocol I use on myself',
        },
      ],
    },

    // "WHO IT'S FOR — Built for people who lead."
    audiences: {
      eyebrow: "Who it's for",
      headline: 'Built for people who lead.',
      lede: 'A small, deliberate roster — not a group program.',
      items: [
        {
          id: 'aud-founders',
          title: 'Founders, executives & operators',
          detail: "who can't afford to run at 70%",
        },
        {
          id: 'aud-veterans',
          title: 'Veterans & Active Duty',
          detail: 'leveling up post-service',
        },
        {
          id: 'aud-athletes',
          title: 'Athletes & public-facing clients',
          detail: 'preparing for a stage, shoot or season',
        },
        {
          id: 'aud-performers',
          title: 'High performers',
          detail: "who've outgrown group programs and template coaching",
        },
      ],
    },

    // "Two ways to work together." — routes through the ONE existing conversion
    // system: Core → consult ("prefer to talk first"), FSOP → apply (top 10%).
    pricing: {
      eyebrow: 'Ways to work together',
      headline: 'Two ways to work together.',
      lede: 'Core Coaching is the essential weekly system — the best place to start. FSOP is the full transformation for clients ready to optimize every lever of their life.',
      note: 'Seats are limited by design — I only take clients I can move the needle for.',
      tiers: [
        {
          id: 'tier-core',
          name: 'Core Coaching',
          priceUsd: '$200',
          priceThb: '฿6,900',
          cadence: 'per month',
          commitment: 'Monthly · cancel anytime',
          summary: 'The essential weekly system — the best place to start.',
          inclusions: [
            'Custom workout plan updated monthly',
            'Personalized nutrition plan',
            'Supplement protocol',
            'Weekly check-ins via text/voice',
            '1 video call per week (30 min)',
            'Email support',
          ],
          ctaLabel: 'Start Core Coaching',
          ctaIntent: 'consult',
        },
        {
          id: 'tier-fsop',
          name: 'Full Scope Optimization Protocol',
          tag: 'Application only',
          priceUsd: '$2,000',
          priceThb: '฿69,000',
          cadence: 'per month',
          commitment: '3-month minimum commitment',
          summary: 'The full transformation — every lever of your life, engineered together.',
          inclusions: [
            'Everything in Core Coaching',
            'All 15 FSOP pillars',
            'Monthly 60-min strategy call',
            'Direct private thread',
            'Quarterly bloodwork interpretation',
            'Travel, prep & competition support',
          ],
          ctaLabel: 'Apply for FSOP',
          ctaIntent: 'apply',
          featured: true,
        },
      ],
    },

    // "YOUR COACH — Coached by Randy, personally."
    coach: {
      eyebrow: 'Your coach',
      bio: {
        name: 'Randy',
        location: 'Chiang Mai',
        roleLine: 'Bodybuilder · Personal Trainer · Life Coach · Entrepreneur',
        paragraphs: [
          'Bodybuilder, personal trainer, life coach and entrepreneur — based in Chiang Mai, working with clients around the world. FSOP is coached by me directly. No hand-offs, no assistant coaches.',
          "A meaningful share of my roster is Veterans and Active Duty. If that's you — say so in your application.",
        ],
      },
    },

    // "INSTANT DOWNLOAD — Start today — $30 / ฿999 each."
    ebooks: {
      eyebrow: 'Instant download',
      headline: 'Start today — $30 / ฿999 each.',
      lede: 'Buy in one click, get the PDF instantly. No application, no waiting.',
      items: [
        {
          id: 'ebook-shredded',
          title: 'Get Shredded',
          subtitle: 'The Complete Fat Loss Blueprint',
          priceUsd: '$30',
          priceThb: '฿999',
          points: [
            'Step-by-step sustainable fat loss system',
            'Nutrition, training, cardio and mindset',
            'Quick-start checklist + full protocols',
          ],
        },
        {
          id: 'ebook-lean-bulk',
          title: 'The Lean Bulk Blueprint',
          subtitle: 'Build Muscle Without Losing Your Abs',
          priceUsd: '$30',
          priceThb: '฿999',
          points: [
            'Lean gaining without the sloppy bulk',
            'Progressive training + surplus nutrition',
            'The insulin sensitivity work most people skip',
          ],
        },
      ],
    },
  },
};
