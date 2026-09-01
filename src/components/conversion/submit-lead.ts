/**
 * The lead-capture submission SEAM (M4 chunk 4).
 *
 * ⛔ PLACEHOLDER-FIRST — like the chunk-3 `submit-application` seam it mirrors, this
 * deliberately does NOT touch a real email provider, ESP, CRM, database, or any
 * external API, and it fires NO retargeting pixel. Roadmap §M4 names "email capture
 * + retargeting hooks" for the not-ready 95%; those integrations are a FUTURE step.
 * This function is the single, isolated boundary that later work will replace: the
 * body of `submitLead` is swapped for a real network call (e.g. POST to an ESP list
 * / a retargeting-audience hook) WITHOUT the lead form having to change, because the
 * form only knows this contract — give it an email, get back a result.
 *
 * Kept beside the form (not in `src/lib`, which architecture §11 reserves for engine
 * infrastructure — loaders, gpu-detect, math), mirroring the chunk-2/chunk-3
 * colocation precedent, and kept node-testable. It is a SEPARATE seam from
 * `submit-application` on purpose: the lead path and the application path are
 * distinct funnels that will point at different systems.
 */

/** What the seam is handed on submit — the captured email, plus a client stamp. */
export interface LeadSubmission {
  readonly email: string;
  /** ISO timestamp of when the visitor submitted (client clock; informational). */
  readonly submittedAt: string;
}

/** The seam's result. `ok:false` lets the form surface a retry state. */
export interface LeadSubmitResult {
  readonly ok: boolean;
}

// A small simulated latency so the form's "submitting" state is real and testable
// on localhost — NOT a network call. Removed when the real endpoint lands.
const PLACEHOLDER_LATENCY_MS = 550;

/**
 * Capture a lead email. Placeholder implementation: it logs the submission in
 * development (so "the valid submission reached the seam" is observable in the
 * browser console) and resolves `{ ok: true }` after a short simulated delay. No
 * email is sent, no list is joined, and no retargeting audience is touched yet.
 */
export async function submitLead(email: string): Promise<LeadSubmitResult> {
  const submission: LeadSubmission = {
    email,
    submittedAt: new Date().toISOString(),
  };

  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line no-console
    console.info(
      '[atlas] lead captured (placeholder seam — no email provider / retargeting yet):',
      submission,
    );
  }

  await new Promise<void>((resolve) => {
    setTimeout(resolve, PLACEHOLDER_LATENCY_MS);
  });

  return { ok: true };
}
