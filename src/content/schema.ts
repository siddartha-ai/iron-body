import type { ChapterId } from '@/story/schema';
import type { ConversionIntent } from '@/stores/conversion-store';

/**
 * Content slot schema (architecture §10 — "typed schema + manifest, fully
 * separate from presentation"). Real assets arrive later; the site is built
 * around these typed SLOTS so photos, logo, colors, and copy drop in without
 * touching logic. M0 defines the types + an empty, valid content object.
 *
 * M7 (long-form) ADDS the `longForm` surface below — the real business content
 * of the coaching practice (the premise/standard voice lives in
 * `content/narrative.ts`; the dense, structured facts — the fifteen pillars,
 * what's included, who it's for, the two pricing tiers, the coach bio, and the
 * ebooks — live here as typed slots, so the three new informational chapters
 * read data, never hard-coded marketing copy). Every string here is transcribed
 * faithfully from the coach's own material; no number, price, or offer is
 * invented, and no fabricated client proof appears anywhere in this file.
 */

/** A reference to a media asset resolved through the manifest/loader. */
export interface MediaRef {
  /** Stable id used to look the asset up in the per-chapter manifest. */
  readonly id: string;
  /** Human-readable alt/description for accessibility. */
  readonly alt: string;
}

/** A 2.5D PhotoLayer asset set (color + depth + mask [+ normal]). */
export interface PhotoLayerSlot {
  readonly id: string;
  readonly color: MediaRef;
  readonly depth: MediaRef;
  readonly mask: MediaRef;
  readonly normal?: MediaRef;
}

/** A before/after transformation pair (Chapter 3). */
export interface TransformationPair {
  readonly id: string;
  readonly before: PhotoLayerSlot;
  readonly after: PhotoLayerSlot;
  readonly clientName: string;
  readonly caption: string;
}

/** A client testimonial / result story (load-bearing trust content). */
export interface Testimonial {
  readonly id: string;
  readonly clientName: string;
  readonly quote: string;
  readonly result: string;
  readonly portrait?: MediaRef;
}

/** A coaching program / offering. */
export interface Program {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
}

/** A certification / achievement (support content). */
export interface Credential {
  readonly id: string;
  readonly label: string;
}

/** Contact + social links. */
export interface ContactInfo {
  readonly email: string;
  readonly socials: readonly { readonly platform: string; readonly url: string }[];
}

/* ------------------------------------------------------------------------- *
 * M7 long-form business content (typed slots).
 *
 * These carry the CONTENT DEPTH of the real coaching practice into the ATLAS
 * cinematic shell. They are pure data: the three new informational chapters
 * (`pillars`, `offer`, `coach`) read from these slots and render them in the
 * site's own visual language — never a copied grid, card, or navbar. Nothing
 * here is fabricated: every price, count, and inclusion is transcribed from the
 * coach's own material, and no client proof of any kind lives in this schema.
 * ------------------------------------------------------------------------- */

/** A single headline statistic in the credibility strip (e.g. "10+" / "Years"). */
export interface CredibilityStat {
  readonly id: string;
  /** The figure itself, exactly as stated — never rounded or invented. */
  readonly value: string;
  /** What the figure counts. */
  readonly label: string;
}

/**
 * One of the fifteen pillars ("One protocol. Every lever."). Faithful to the
 * coach's own list: a two-digit ordinal, the pillar's title, and its description
 * exactly as presented.
 */
export interface Pillar {
  /** Zero-padded ordinal, e.g. "01".."15", exactly as presented. */
  readonly number: string;
  readonly title: string;
  readonly description: string;
  /**
   * True when the pillar's exact wording could not be verified from source and
   * is a documented best-effort reconstruction (surfaced honestly, never hidden).
   */
  readonly unverified?: boolean;
}

/** A single line item in the "What's included" checklist. */
export interface IncludedItem {
  readonly id: string;
  readonly label: string;
}

/** One audience segment in "Who it's for" (positioning voice — no invented facts). */
export interface AudienceSegment {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
}

/**
 * A way to work together. Prices are carried as pre-formatted strings so they
 * render byte-for-byte as stated (USD + local THB), never re-computed or rounded.
 * The CTA routes through the ONE existing conversion system via `ctaIntent`
 * (mirrors `ConversionIntent`) — this schema defines no second apply/lead flow.
 */
export interface PricingTier {
  readonly id: string;
  readonly name: string;
  /** Short tag shown alongside the name (e.g. the protocol's initials). */
  readonly tag?: string;
  /** Price in USD, exactly as stated (e.g. "$200", "$2,000"). */
  readonly priceUsd: string;
  /** Price in Thai baht, exactly as stated (e.g. "฿6,900", "฿69,000"). */
  readonly priceThb: string;
  /** Billing cadence, e.g. "per month". */
  readonly cadence: string;
  /** Commitment / availability terms, exactly as stated. */
  readonly commitment: string;
  /** One-line positioning for the tier. */
  readonly summary: string;
  readonly inclusions: readonly string[];
  readonly ctaLabel: string;
  /** Which existing conversion intent this tier's CTA opens. */
  readonly ctaIntent: ConversionIntent;
  /** True for the flagship tier (rendered with the most emphasis). */
  readonly featured?: boolean;
}

/** The coach's own bio (transcribed; role line + faithful paragraphs). */
export interface CoachBio {
  readonly name: string;
  /** Where the coach is based, only if explicitly supported by source. */
  readonly location: string;
  /** The stacked role descriptors (e.g. "Bodybuilder · Personal Trainer · …"). */
  readonly roleLine: string;
  readonly paragraphs: readonly string[];
}

/** A purchasable ebook (instant download). */
export interface Ebook {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly priceUsd: string;
  readonly priceThb: string;
  readonly points: readonly string[];
}

/** A section header shared by the informational chapters (eyebrow + headline + lede). */
export interface SectionHeading {
  readonly eyebrow: string;
  readonly headline: string;
  readonly lede: string;
}

/**
 * The long-form business surface, grouped by the content beats it feeds. Each
 * group is consumed by exactly one place in the informational chapters, so the
 * data stays close to how it reads.
 */
export interface LongFormContent {
  readonly credibility: SectionHeading & { readonly stats: readonly CredibilityStat[] };
  readonly pillars: SectionHeading & { readonly items: readonly Pillar[] };
  readonly included: SectionHeading & { readonly items: readonly IncludedItem[] };
  readonly audiences: SectionHeading & { readonly items: readonly AudienceSegment[] };
  readonly pricing: SectionHeading & {
    readonly note: string;
    readonly tiers: readonly PricingTier[];
  };
  readonly coach: { readonly eyebrow: string; readonly bio: CoachBio };
  readonly ebooks: SectionHeading & { readonly items: readonly Ebook[] };
}

/** Per-chapter media bundle. */
export interface ChapterContent {
  readonly id: ChapterId;
  readonly heroLayers: readonly PhotoLayerSlot[];
  readonly video?: MediaRef;
  /**
   * A still frame derived FROM `video`, shown under the reveal while it buffers
   * (so the hero is never blank) and used as the prefers-reduced-motion still (the
   * calm hero — the video is not mounted at all under reduced motion). Video-
   * derived by design; it is never a separate photograph.
   */
  readonly poster?: MediaRef;
}

/** The complete typed content surface for the site. */
export interface SiteContent {
  readonly chapters: readonly ChapterContent[];
  readonly transformations: readonly TransformationPair[];
  readonly testimonials: readonly Testimonial[];
  readonly programs: readonly Program[];
  readonly credentials: readonly Credential[];
  readonly contact: ContactInfo;
  /** M7 long-form business content (real practice facts, faithfully transcribed). */
  readonly longForm: LongFormContent;
}
