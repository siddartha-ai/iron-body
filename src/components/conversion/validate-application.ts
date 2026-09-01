import type { ApplyField } from '@/content/conversion';

/**
 * Application-form validation (M4 chunk 3, "Application / Consultation Flow").
 *
 * PURE, framework-free logic — no React, no DOM. It is extracted from the form
 * component for the same reason `conversion-intent-copy` was in chunk 2: the rules
 * that decide whether an application is valid are the part most worth testing, and
 * keeping them DOM-free lets the offline smoke exercise the REAL rules in node
 * (`scripts/m4-apply-smoke.cjs`) without a browser. The form owns only presentation
 * and focus; correctness lives here.
 *
 * The field SCHEMA is the locked `conversion.apply.fields` (chunk 1) — this module
 * validates AGAINST that schema and invents no field of its own, so adding or
 * changing a field in the content layer changes validation with zero edits here.
 */

/** A field-id → current-string-value map (the form's controlled state). */
export type ApplicationValues = Record<string, string>;

/** A field-id → error-message map. A field is valid when absent from this map. */
export type ApplicationErrors = Record<string, string>;

// A deliberately conservative client-side shape check: `something@something.tld`
// with no whitespace. The authoritative check is the server's when the real
// submit seam is wired — this only spares the visitor an obviously bad address.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Whether a string looks like a valid email address (trimmed). */
export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

/**
 * Validate a single field's current value. Returns an empty string when valid, or
 * a human, second-person-friendly error message when not. Order of checks:
 *   1. required + empty  → "<Label> is required."
 *   2. optional + empty  → valid (nothing more to check)
 *   3. email shape       → must look like an address
 *   4. select membership → value must be one of the offered options
 */
export function validateField(field: ApplyField, rawValue: string | undefined): string {
  const value = (rawValue ?? '').trim();

  if (value.length === 0) {
    return field.required ? `${field.label} is required.` : '';
  }

  if (field.type === 'email' && !isValidEmail(value)) {
    return 'Enter a valid email address.';
  }

  if (field.type === 'select' && field.options && !field.options.includes(value)) {
    return `Choose one of the options for “${field.label}”.`;
  }

  return '';
}

/**
 * Validate the whole application against the field schema. Returns a map holding
 * ONLY the fields that failed, so `Object.keys(errors).length === 0` means valid.
 */
export function validateApplication(
  fields: readonly ApplyField[],
  values: ApplicationValues,
): ApplicationErrors {
  const errors: ApplicationErrors = {};
  for (const field of fields) {
    const message = validateField(field, values[field.id]);
    if (message) errors[field.id] = message;
  }
  return errors;
}
