import { env } from '@/lib/env';
import { featureFlags } from '@/config/feature-flags';
import type { AnalyticsEvent } from '@/analytics/events';

/**
 * The analytics provider SEAM (roadmap §M4 chunk 8; M0 §"error tracking +
 * analytics/consent scaffolding").
 *
 * This is the small, isolated architectural boundary the whole chunk is built
 * around: UI/observer code only ever calls `track(event)`. WHERE those events go
 * lives entirely in `emit` below, so a real provider (GA4 / Plausible / a first-
 * party endpoint — chosen in a FUTURE milestone) can be dropped in by rewriting a
 * single function body, with no change to any component. No provider is named by
 * the spec, so none is invented here and NO credentials are fabricated.
 *
 * Two gates guard every emission — analytics is dormant unless BOTH pass:
 *
 *  1. PROVIDER CONFIGURED — the M0 seam `featureFlags.analytics`
 *     (= `env.analyticsId.length > 0`, from `NEXT_PUBLIC_ANALYTICS_ID`). With no
 *     id configured (the default), analytics is a complete no-op. This is what
 *     makes it "easy to disable in dev/test" and safe "when the provider/config is
 *     unavailable" — the unavailable state IS the default and it simply does
 *     nothing, without error.
 *  2. CONSENT GRANTED — opt-IN, default `false`. Nothing is tracked until consent
 *     is explicitly granted via `setAnalyticsConsent(true)`. This is the
 *     "consent-compliant" requirement satisfied by construction: the privacy-first
 *     default is OFF, and the M8 cookie/analytics-consent banner (roadmap §M8) is
 *     the caller that will flip it. Chunk 8 provides the seam, not the banner UI.
 *
 * The placeholder SINK is deliberately first-party and side-effect-minimal: a
 * bounded in-memory event log plus a dev-only console line (mirroring the
 * submit-application / submit-lead placeholder-logging idiom). It sets NO cookie,
 * writes NO localStorage, makes NO network request, and loads NO third-party
 * script or retargeting pixel — so even once consent is granted, nothing leaves
 * the device until a real provider is wired. Emission can NEVER throw into the
 * experience (the sink is wrapped): analytics must not be able to break the film.
 */

/**
 * The pure gate — the single source of truth for "may we emit right now?". Both
 * dimensions must be true. Kept pure + exported so the offline smoke can prove the
 * full truth table (no provider ⇒ never emits; no consent ⇒ never emits) without
 * spinning up a browser or a second process.
 */
export function shouldEmitAnalytics(providerConfigured: boolean, consentGranted: boolean): boolean {
  return providerConfigured && consentGranted;
}

// --- Consent (opt-in, runtime, nothing persisted). ---------------------------
// Module-level flag only: no cookie, no localStorage, no persistent identifier.
// The M8 consent banner is the intended caller of setAnalyticsConsent.
let consentGranted = false;

// --- First-party in-memory sink (bounded). -----------------------------------
// The placeholder destination. A real provider replaces the body of `emit`; this
// buffer stays available for a first-party dashboard and for the smoke.
const MAX_BUFFERED_EVENTS = 50;
const recordedEvents: AnalyticsEvent[] = [];

/** Grant or revoke analytics consent (the M8 banner's seam). Opt-in by default. */
export function setAnalyticsConsent(granted: boolean): void {
  consentGranted = granted === true;
}

/** The current consent state. */
export function getAnalyticsConsent(): boolean {
  return consentGranted;
}

/**
 * Whether analytics may emit right now: a provider is configured (M0
 * `featureFlags.analytics`) AND consent is granted.
 */
export function isAnalyticsEnabled(): boolean {
  return shouldEmitAnalytics(featureFlags.analytics, consentGranted);
}

/**
 * Read a copy of the first-party event log — for a future first-party dashboard
 * and for offline verification. Returns a shallow copy so callers cannot mutate
 * the buffer.
 */
export function getRecordedAnalyticsEvents(): readonly AnalyticsEvent[] {
  return recordedEvents.slice();
}

/** Reset consent + buffer. Utility/test seam; not used by the running experience. */
export function resetAnalytics(): void {
  consentGranted = false;
  recordedEvents.length = 0;
}

/**
 * The single provider SINK. Swap this body for a real provider SDK call in a
 * future milestone — nothing else in the app changes. Wrapped so a sink failure
 * can NEVER propagate into the experience.
 */
function emit(event: AnalyticsEvent): void {
  try {
    recordedEvents.push(event);
    if (recordedEvents.length > MAX_BUFFERED_EVENTS) {
      recordedEvents.shift();
    }
    if (env.isDevelopment) {
      // eslint-disable-next-line no-console
      console.info('[atlas][analytics]', event);
    }
  } catch {
    // Analytics must never throw into the experience. Swallow deliberately.
  }
}

/**
 * Record a discrete analytics event. A complete no-op unless a provider is
 * configured AND consent is granted. Never throws.
 */
export function track(event: AnalyticsEvent): void {
  if (!isAnalyticsEnabled()) {
    return;
  }
  emit(event);
}
