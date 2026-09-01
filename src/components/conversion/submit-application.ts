import type { ApplicationValues } from '@/components/conversion/validate-application';

/**
 * The application submission SEAM (M4 chunk 3).
 *
 * ⛔ PLACEHOLDER-FIRST — this deliberately does NOT touch a real CRM, email
 * service, database, scheduler, or any external API. It is the single, isolated
 * boundary the future backend integration will replace: a later milestone swaps
 * the body of `submitApplication` for a real network call (e.g. POST to a
 * scheduler/CRM endpoint) WITHOUT the form having to change, because the form only
 * knows this contract — give it the values, get back a result.
 *
 * Keeping the seam here (beside the form, not in `src/lib` which architecture §11
 * reserves for engine infrastructure — loaders, gpu-detect, math) mirrors the
 * chunk-2 precedent of colocating conversion logic, and keeps it node-testable.
 */

/** What the seam is handed on submit — the raw field-id → value map, plus a stamp. */
export interface ApplicationSubmission {
  readonly values: ApplicationValues;
  /** ISO timestamp of when the visitor submitted (client clock; informational). */
  readonly submittedAt: string;
}

/** The seam's result. `ok:false` lets the form surface a retry state later. */
export interface SubmitResult {
  readonly ok: boolean;
}

// A small simulated latency so the form's "submitting" state is real and testable
// on localhost — NOT a network call. Removed when the real endpoint lands.
const PLACEHOLDER_LATENCY_MS = 650;

/**
 * Submit an application. Placeholder implementation: it logs the submission in
 * development (so "the valid submission reached the seam" is observable in the
 * browser console) and resolves `{ ok: true }` after a short simulated delay.
 */
export async function submitApplication(values: ApplicationValues): Promise<SubmitResult> {
  const submission: ApplicationSubmission = {
    values,
    submittedAt: new Date().toISOString(),
  };

  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line no-console
    console.info('[atlas] application submitted (placeholder seam — no backend yet):', submission);
  }

  await new Promise<void>((resolve) => {
    setTimeout(resolve, PLACEHOLDER_LATENCY_MS);
  });

  return { ok: true };
}
