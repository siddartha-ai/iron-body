'use client';

import { useId, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { conversion, type ApplyField } from '@/content/conversion';
import { useAppStore } from '@/stores/app-store';
import {
  validateApplication,
  type ApplicationErrors,
  type ApplicationValues,
} from '@/components/conversion/validate-application';
import { submitApplication } from '@/components/conversion/submit-application';

/**
 * ConversionApplyForm (roadmap §M4 — "Application / consultation booking flow …
 * with graceful, on-brand forms"; chunk 3). The high-intent ask, rendered INSIDE
 * the existing ConversionSurface body region — not a new modal, overlay, or scroll
 * system. The surface still owns the frame, header, dismissal, focus trap, motion,
 * and z-index; this component owns only what lives in the body.
 *
 * SOURCE OF TRUTH: it renders `conversion.apply.fields` (chunk 1, locked) and
 * invents no field, label, prompt, option, submit label, confirmation, or privacy
 * string of its own (architecture §10 — "copy lives in content, not JSX"). The
 * only strings authored here are unavoidable UI-state affordances (a "Sending…"
 * busy label and a defensive retry message), the same class of microcopy the shell
 * already owns (its "Close" label).
 *
 * VALIDATION is delegated to the pure, node-tested `validate-application` module;
 * SUBMISSION goes through the isolated placeholder `submit-application` seam — no
 * real CRM/email/scheduler/DB/API. On success the form shows the locked
 * `conversion.apply.confirmation`.
 *
 * ACCESSIBILITY (architecture §12 — contrast/focus/keyboard/ARIA are acceptance
 * criteria): every control has a real `<label htmlFor>`, required fields carry a
 * visible mark + a screen-reader "(required)" + `aria-required`; invalid controls
 * set `aria-invalid` and point `aria-describedby` at a `role="alert"` message;
 * a failed submit moves focus to the first invalid control, and a successful one
 * moves focus to the confirmation. The surface's existing Tab trap re-queries
 * focusables live, so these controls join it with no change to the surface.
 *
 * STYLING: structural/layout styles are inline `CSSProperties`, matching the
 * repo's idiom. Interactive pseudo-states that inline styles cannot express
 * (`::placeholder`, `:focus-visible`, `:hover`, `:disabled`) live in a scoped
 * `<style>` block below, namespaced under `.atlas-apply` so nothing leaks — this
 * avoids editing the M0-locked `globals.css`. Motion respects reduced-motion via
 * both the global CSS media query and the `reducedMotion` flag used for scrolling
 * an invalid field into view.
 */

type Status = 'idle' | 'submitting' | 'success' | 'error';

const apply = conversion.apply;

/** A fresh, fully-keyed empty value map for the current schema. */
function emptyValues(fields: readonly ApplyField[]): ApplicationValues {
  const out: ApplicationValues = {};
  for (const field of fields) out[field.id] = '';
  return out;
}

export function ConversionApplyForm() {
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  const [values, setValues] = useState<ApplicationValues>(() => emptyValues(apply.fields));
  const [errors, setErrors] = useState<ApplicationErrors>({});
  const [attempted, setAttempted] = useState(false);
  const [status, setStatus] = useState<Status>('idle');

  // Stable, unique id roots so labels/inputs/errors associate correctly even if the
  // surface ever hosted more than one form (SSR-safe; the surface is client-only).
  const rootId = useId();
  const fieldId = (id: string) => `${rootId}-${id}`;
  const errorId = (id: string) => `${rootId}-${id}-error`;

  // Direct refs to the controls (keyed by field id) so focusing the first invalid
  // field needs no fragile querySelector escaping of useId's ":"-bearing ids.
  const controlRefs = useRef<Record<string, HTMLElement | null>>({});
  const confirmationRef = useRef<HTMLDivElement | null>(null);

  const setValue = (id: string, value: string) => {
    const next = { ...values, [id]: value };
    setValues(next);
    // Once the visitor has tried to submit, re-validate live so a corrected field
    // clears its error immediately (and a newly-broken one shows) — a calmer,
    // less punishing loop than only re-checking on the next submit.
    if (attempted) setErrors(validateApplication(apply.fields, next));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'submitting') return;

    const nextErrors = validateApplication(apply.fields, values);
    setAttempted(true);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      // Block the submit and move focus to the first invalid control in source
      // order, keeping focus inside the panel so the surface's trap is preserved.
      const firstInvalid = apply.fields.find((field) => nextErrors[field.id]);
      const el = firstInvalid ? controlRefs.current[firstInvalid.id] : null;
      if (el) {
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
      }
      return;
    }

    setStatus('submitting');
    try {
      const result = await submitApplication(values);
      if (result.ok) {
        setStatus('success');
        // Send focus to the confirmation so assistive tech lands on the outcome.
        requestAnimationFrame(() => confirmationRef.current?.focus());
      } else {
        setStatus('error');
      }
    } catch {
      setStatus('error');
    }
  };

  // --- Success: the locked post-submit confirmation --------------------------
  if (status === 'success') {
    return (
      <>
        <StyleBlock />
        <div
          ref={confirmationRef}
          tabIndex={-1}
          role="status"
          aria-live="polite"
          className="atlas-apply"
          style={confirmationStyle}
        >
          <span aria-hidden style={confirmationRuleStyle} />
          <h3 style={confirmationTitleStyle}>{apply.confirmation.title}</h3>
          <p style={confirmationDetailStyle}>{apply.confirmation.detail}</p>
        </div>
      </>
    );
  }

  const submitting = status === 'submitting';

  // --- The form --------------------------------------------------------------
  return (
    <>
      <StyleBlock />
      <form
        className="atlas-apply"
        style={formStyle}
        onSubmit={onSubmit}
        aria-busy={submitting}
        noValidate
      >
        {apply.fields.map((field) => {
          const error = errors[field.id];
          const describedBy = error ? errorId(field.id) : undefined;
          return (
            <div key={field.id} style={fieldRowStyle}>
              <label htmlFor={fieldId(field.id)} style={labelStyle}>
                <span>{field.label}</span>
                {field.required && (
                  <>
                    <span aria-hidden="true" style={requiredMarkStyle}>
                      *
                    </span>
                    <span style={srOnlyStyle}> (required)</span>
                  </>
                )}
              </label>

              <ApplyControl
                field={field}
                value={values[field.id] ?? ''}
                inputId={fieldId(field.id)}
                describedBy={describedBy}
                invalid={Boolean(error)}
                disabled={submitting}
                onChange={(v) => setValue(field.id, v)}
                registerRef={(el) => {
                  controlRefs.current[field.id] = el;
                }}
              />

              {error && (
                <span id={errorId(field.id)} role="alert" style={errorTextStyle}>
                  {error}
                </span>
              )}
            </div>
          );
        })}

        {status === 'error' && (
          <p role="alert" style={errorTextStyle}>
            Something went wrong sending that. Please try again.
          </p>
        )}

        <div style={actionsStyle}>
          <button type="submit" className="atlas-apply-submit" disabled={submitting}>
            {submitting ? 'Sending…' : apply.submitLabel}
          </button>
          <p style={privacyStyle}>{apply.privacy}</p>
        </div>
      </form>
    </>
  );
}

/** Renders the right control for a field type; forwards a11y + ref plumbing. */
function ApplyControl(props: {
  field: ApplyField;
  value: string;
  inputId: string;
  describedBy: string | undefined;
  invalid: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
  registerRef: (el: HTMLElement | null) => void;
}) {
  const { field, value, inputId, describedBy, invalid, disabled, onChange, registerRef } = props;

  // Shared a11y + control plumbing every field type carries.
  const common = {
    id: inputId,
    name: field.id,
    required: field.required,
    'aria-required': field.required,
    'aria-invalid': invalid,
    'aria-describedby': describedBy,
    disabled,
    value,
  };

  if (field.type === 'textarea') {
    return (
      <textarea
        {...common}
        ref={registerRef}
        className="atlas-apply-field atlas-apply-textarea"
        rows={4}
        placeholder={field.prompt}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  if (field.type === 'select') {
    return (
      <select
        {...common}
        ref={registerRef}
        className="atlas-apply-field atlas-apply-select"
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="" disabled>
          {field.prompt}
        </option>
        {(field.options ?? []).map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  }

  return (
    <input
      {...common}
      ref={registerRef}
      className="atlas-apply-field"
      type={field.type === 'email' ? 'email' : 'text'}
      inputMode={field.type === 'email' ? 'email' : undefined}
      autoComplete={field.type === 'email' ? 'email' : field.id === 'name' ? 'name' : undefined}
      placeholder={field.prompt}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

// --- Scoped interactive-state styles (pseudo-selectors inline styles can't do) -
// Namespaced under `.atlas-apply*`; the error tint is derived from the crimson
// token via color-mix so the message/border clear the WCAG contrast floor on the
// near-black panel (the raw --color-crimson is too dark for text). Transitions are
// zeroed by the global reduced-motion media query in globals.css.
const APPLY_FORM_CSS = `
.atlas-apply-field {
  width: 100%;
  box-sizing: border-box;
  appearance: none;
  font-family: var(--font-sans);
  font-size: 0.95rem;
  line-height: 1.5;
  color: var(--color-ink);
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(138, 141, 146, 0.28);
  border-radius: 9px;
  padding: 0.72rem 0.9rem;
  transition: border-color 220ms ease, box-shadow 220ms ease, background-color 220ms ease;
}
.atlas-apply-field::placeholder { color: var(--color-ink-muted); opacity: 1; }
.atlas-apply-field:hover:not(:focus-visible):not([disabled]) {
  border-color: rgba(201, 162, 75, 0.4);
}
.atlas-apply-field:focus-visible {
  outline: none;
  border-color: var(--color-gold);
  box-shadow: 0 0 0 3px rgba(201, 162, 75, 0.24);
}
.atlas-apply-field[aria-invalid="true"] {
  border-color: color-mix(in srgb, var(--color-crimson) 72%, #ffffff 28%);
}
.atlas-apply-field[aria-invalid="true"]:focus-visible {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-crimson) 40%, transparent);
}
.atlas-apply-field[disabled] { opacity: 0.55; cursor: not-allowed; }
.atlas-apply-textarea { resize: vertical; min-height: 5.5rem; }
.atlas-apply-select {
  cursor: pointer;
  padding-right: 2.6rem;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8' fill='none'%3E%3Cpath d='M1 1L6 6L11 1' stroke='%23c9a24b' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 1rem center;
}
.atlas-apply-select:invalid { color: var(--color-ink-muted); }
.atlas-apply-submit {
  appearance: none;
  cursor: pointer;
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.95rem 2.1rem;
  color: var(--color-ink);
  background: linear-gradient(180deg, rgba(201, 162, 75, 0.18), rgba(201, 162, 75, 0.07));
  border: 1px solid rgba(201, 162, 75, 0.55);
  border-radius: 999px;
  font-family: var(--font-sans);
  font-size: 0.8rem;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  transition: border-color 220ms ease, box-shadow 220ms ease, background-color 220ms ease,
    opacity 220ms ease;
}
.atlas-apply-submit:hover:not([disabled]) {
  background: linear-gradient(180deg, rgba(228, 192, 106, 0.26), rgba(201, 162, 75, 0.12));
  border-color: rgba(228, 192, 106, 0.7);
}
.atlas-apply-submit:focus-visible {
  outline: none;
  border-color: var(--color-gold-bright);
  box-shadow: 0 0 0 3px rgba(201, 162, 75, 0.3);
}
.atlas-apply-submit[disabled] { opacity: 0.6; cursor: progress; }
`;

function StyleBlock() {
  return <style>{APPLY_FORM_CSS}</style>;
}

// --- Structural styles (inline, matching the repo idiom) --------------------
const formStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 'clamp(1.1rem, 3vw, 1.5rem)',
};

const fieldRowStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.45rem',
};

const labelStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'baseline',
  fontFamily: 'var(--font-sans)',
  fontSize: '0.74rem',
  letterSpacing: '0.16em',
  textTransform: 'uppercase',
  color: 'var(--color-ink-silver)',
};

const requiredMarkStyle: CSSProperties = {
  marginLeft: '0.3em',
  color: 'var(--color-gold)',
};

const errorTextStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '0.78rem',
  lineHeight: 1.4,
  letterSpacing: '0.01em',
  color: 'color-mix(in srgb, var(--color-crimson) 72%, #ffffff 28%)',
  margin: 0,
};

const actionsStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.9rem',
  marginTop: '0.3rem',
};

const privacyStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '0.72rem',
  lineHeight: 1.55,
  color: 'var(--color-ink-muted)',
  textAlign: 'center',
  margin: 0,
};

const confirmationStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  textAlign: 'center',
  gap: '1rem',
  padding: '1.5rem 0 0.5rem',
  outline: 'none',
};

const confirmationRuleStyle: CSSProperties = {
  display: 'block',
  width: '3.5rem',
  height: '1px',
  background: 'linear-gradient(90deg, transparent, rgba(201,162,75,0.65), transparent)',
};

const confirmationTitleStyle: CSSProperties = {
  fontFamily: 'var(--font-display)',
  fontSize: 'clamp(1.4rem, 3.5vw, 1.9rem)',
  lineHeight: 1.15,
  fontWeight: 400,
  color: 'var(--color-ink)',
  margin: 0,
};

const confirmationDetailStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '1rem',
  lineHeight: 1.65,
  color: 'var(--color-ink-silver)',
  maxWidth: '34ch',
  margin: 0,
};

// Visually-hidden but screen-reader-available (standard clip pattern) — carries the
// "(required)" cue to assistive tech without adding visual noise to every label.
const srOnlyStyle: CSSProperties = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  padding: 0,
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
};
