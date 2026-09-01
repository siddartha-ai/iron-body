'use client';

import { useId, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { conversion } from '@/content/conversion';
import { useAppStore } from '@/stores/app-store';
import { validateLeadEmail } from '@/components/conversion/validate-lead';
import { submitLead } from '@/components/conversion/submit-lead';

/**
 * ConversionLeadForm (roadmap §M4 — "Lead capture for the 95%: low-commitment offer
 * (free assessment / guide) + email capture"; chunk 4). The not-ready path, rendered
 * INSIDE the existing ConversionSurface body region for the `email` intent — not a
 * new modal, overlay, or scroll system. The surface still owns the frame, header
 * (`headerForIntent('email')` already resolves to the lead-capture words, chunk 2),
 * dismissal, focus trap, motion, and z-index; this component owns only the body.
 *
 * SEPARATE FROM THE APPLICATION FLOW: it is a single low-commitment email in
 * exchange for the free primer, not the full application. So it has its own form,
 * its own validator (`validate-lead`), and its own submission seam (`submit-lead`).
 * The application form is untouched and continues to render for `apply`/`consult`.
 *
 * SOURCE OF TRUTH: it renders `conversion.leadCapture` (chunk 1, locked) and invents
 * no offer, label, prompt, submit label, confirmation, or privacy string of its own
 * (architecture §10 — "copy lives in content, not JSX"). The only string authored
 * here is the unavoidable "Sending…" busy label and a defensive retry line — the
 * same class of UI-state microcopy the shell and apply form already own.
 *
 * VALIDATION is delegated to the pure, node-tested `validate-lead` module (which
 * reuses the one `isValidEmail` primitive); SUBMISSION goes through the isolated
 * placeholder `submit-lead` seam — no real ESP/CRM/email/retargeting. On success the
 * form shows the locked `conversion.leadCapture.confirmation`.
 *
 * ACCESSIBILITY (architecture §12) mirrors the apply form exactly: a real
 * `<label htmlFor>`, a visible required mark + a screen-reader "(required)" +
 * `aria-required`; an invalid control sets `aria-invalid` and points
 * `aria-describedby` at a `role="alert"` message; a failed submit moves focus to the
 * email field, and a successful one moves focus to the confirmation. The surface's
 * existing Tab trap re-queries focusables live, so this field joins it with no change
 * to the surface.
 *
 * STYLING: structural styles are inline `CSSProperties`; interactive pseudo-states
 * live in a scoped `<style>` block namespaced under `.atlas-lead` so nothing leaks
 * and the M0-locked `globals.css` is untouched. It is a small, intentional echo of
 * the apply form's field/submit rules (kept independent so neither form can break the
 * other), with no select/textarea rules since the lead path is a single email field.
 */

type Status = 'idle' | 'submitting' | 'success' | 'error';

const lead = conversion.leadCapture;

export function ConversionLeadForm() {
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [status, setStatus] = useState<Status>('idle');

  // Stable, unique id roots so label/input/error associate correctly.
  const rootId = useId();
  const fieldId = `${rootId}-email`;
  const errorId = `${rootId}-email-error`;

  const emailRef = useRef<HTMLInputElement | null>(null);
  const confirmationRef = useRef<HTMLDivElement | null>(null);

  const setEmailValue = (value: string) => {
    setEmail(value);
    // Once the visitor has tried to submit, re-validate live so a corrected address
    // clears its error immediately — the same calmer loop as the application form.
    if (attempted) setError(validateLeadEmail(value, lead.emailLabel));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'submitting') return;

    const message = validateLeadEmail(email, lead.emailLabel);
    setAttempted(true);
    setError(message);

    if (message) {
      // Block the submit and move focus to the field, keeping focus inside the panel
      // so the surface's trap is preserved.
      const el = emailRef.current;
      if (el) {
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
      }
      return;
    }

    setStatus('submitting');
    try {
      const result = await submitLead(email.trim());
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
          className="atlas-lead"
          style={confirmationStyle}
        >
          <span aria-hidden style={confirmationRuleStyle} />
          <h3 style={confirmationTitleStyle}>{lead.confirmation.title}</h3>
          <p style={confirmationDetailStyle}>{lead.confirmation.detail}</p>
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
        className="atlas-lead"
        style={formStyle}
        onSubmit={onSubmit}
        aria-busy={submitting}
        noValidate
      >
        {/* The low-commitment offer — what the email is exchanged for. */}
        <div style={offerStyle}>
          <span aria-hidden style={offerMarkerStyle} />
          <p style={offerTextStyle}>{lead.offer}</p>
        </div>

        <div style={fieldRowStyle}>
          <label htmlFor={fieldId} style={labelStyle}>
            <span>{lead.emailLabel}</span>
            <span aria-hidden="true" style={requiredMarkStyle}>
              *
            </span>
            <span style={srOnlyStyle}> (required)</span>
          </label>

          <input
            ref={emailRef}
            id={fieldId}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            className="atlas-lead-field"
            placeholder={lead.emailPrompt}
            required
            aria-required
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            disabled={submitting}
            value={email}
            onChange={(e) => setEmailValue(e.target.value)}
          />

          {error && (
            <span id={errorId} role="alert" style={errorTextStyle}>
              {error}
            </span>
          )}
        </div>

        {status === 'error' && (
          <p role="alert" style={errorTextStyle}>
            Something went wrong sending that. Please try again.
          </p>
        )}

        <div style={actionsStyle}>
          <button type="submit" className="atlas-lead-submit" disabled={submitting}>
            {submitting ? 'Sending…' : lead.submitLabel}
          </button>
          <p style={privacyStyle}>{lead.privacy}</p>
        </div>
      </form>
    </>
  );
}

// --- Scoped interactive-state styles (pseudo-selectors inline styles can't do) -
// Namespaced under `.atlas-lead*`; the error tint is derived from the crimson token
// via color-mix so the message/border clear the WCAG contrast floor on the near-black
// panel. Transitions are zeroed by the global reduced-motion media query in
// globals.css. No select/textarea rules — the lead path is a single email field.
const LEAD_FORM_CSS = `
.atlas-lead-field {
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
.atlas-lead-field::placeholder { color: var(--color-ink-muted); opacity: 1; }
.atlas-lead-field:hover:not(:focus-visible):not([disabled]) {
  border-color: rgba(201, 162, 75, 0.4);
}
.atlas-lead-field:focus-visible {
  outline: none;
  border-color: var(--color-gold);
  box-shadow: 0 0 0 3px rgba(201, 162, 75, 0.24);
}
.atlas-lead-field[aria-invalid="true"] {
  border-color: color-mix(in srgb, var(--color-crimson) 72%, #ffffff 28%);
}
.atlas-lead-field[aria-invalid="true"]:focus-visible {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-crimson) 40%, transparent);
}
.atlas-lead-field[disabled] { opacity: 0.55; cursor: not-allowed; }
.atlas-lead-submit {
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
.atlas-lead-submit:hover:not([disabled]) {
  background: linear-gradient(180deg, rgba(228, 192, 106, 0.26), rgba(201, 162, 75, 0.12));
  border-color: rgba(228, 192, 106, 0.7);
}
.atlas-lead-submit:focus-visible {
  outline: none;
  border-color: var(--color-gold-bright);
  box-shadow: 0 0 0 3px rgba(201, 162, 75, 0.3);
}
.atlas-lead-submit[disabled] { opacity: 0.6; cursor: progress; }
`;

function StyleBlock() {
  return <style>{LEAD_FORM_CSS}</style>;
}

// --- Structural styles (inline, matching the repo idiom) --------------------
const formStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 'clamp(1.1rem, 3vw, 1.5rem)',
};

// The offer callout — a faint gold-wash panel with a thin gold marker rule so the
// low-commitment exchange reads as a gift, not another form field.
const offerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: '0.9rem',
  padding: '1rem 1.15rem',
  background: 'linear-gradient(180deg, rgba(201,162,75,0.09), rgba(201,162,75,0.03))',
  border: '1px solid rgba(201,162,75,0.2)',
  borderRadius: '11px',
};

const offerMarkerStyle: CSSProperties = {
  flex: '0 0 auto',
  alignSelf: 'stretch',
  width: '2px',
  borderRadius: '2px',
  background: 'linear-gradient(180deg, rgba(228,192,106,0.9), rgba(201,162,75,0.25))',
};

const offerTextStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '0.95rem',
  lineHeight: 1.6,
  color: 'var(--color-ink-silver)',
  margin: 0,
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
// "(required)" cue to assistive tech without adding visual noise to the label.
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
