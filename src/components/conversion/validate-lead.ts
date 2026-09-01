import { isValidEmail } from '@/components/conversion/validate-application';

/**
 * Lead-capture validation (M4 chunk 4, "Lead capture for the ~95%").
 *
 * PURE, framework-free logic — no React, no DOM — extracted for exactly the reason
 * `validate-application` (chunk 3) and `conversion-intent-copy` (chunk 2) were: the
 * rule that decides whether a lead email is acceptable is the part most worth
 * testing, and keeping it DOM-free lets the offline smoke exercise the REAL rule in
 * node (`scripts/m4-lead-smoke.cjs`) without a browser. The lead form owns only
 * presentation and focus; correctness lives here.
 *
 * The lead path is deliberately kept SEPARATE from the application flow (they are
 * different asks: a whole application vs. a single low-commitment email), so it has
 * its own validator rather than reusing `validateApplication`. It does, however,
 * reuse the ONE email-shape primitive `isValidEmail` from `validate-application`, so
 * there is a single source of truth for what "looks like an email" means across the
 * whole conversion system — duplicating that regex would be two sources of truth.
 */

/**
 * Validate the lead-capture email. Returns an empty string when valid, or a human,
 * second-person-friendly message when not. Order of checks mirrors `validateField`:
 *   1. required + empty → "<Label> is required."
 *   2. email shape      → must look like an address
 *
 * `label` is the content-layer email label (`conversion.leadCapture.emailLabel`), so
 * the required message stays in sync with the copy with zero strings invented here.
 */
export function validateLeadEmail(rawValue: string | undefined, label: string): string {
  const value = (rawValue ?? '').trim();

  if (value.length === 0) {
    return `${label} is required.`;
  }

  if (!isValidEmail(value)) {
    return 'Enter a valid email address.';
  }

  return '';
}
