/* eslint-disable */
// Offline runtime smoke for the M4 LEAD CAPTURE flow (roadmap §M4 — "Lead capture
// for the 95%: low-commitment offer (free assessment / guide) + email capture"),
// chunk 4. Same require-hook technique as the m1/m2/m3/m4 smokes: transpile the real
// @/ modules on the fly so we exercise the ACTUAL lead validator and the ACTUAL
// placeholder submit seam against the ACTUAL locked lead-capture content.
//
// The lead FORM itself (rendering, focus-first-invalid, ARIA wiring, reduced-motion,
// the scoped focus/placeholder styles) is DOM/browser behaviour — verified
// interactively on the user's Mac per the chunk report's checklist. What is
// node-testable, and what this closes, is the LEAD FLOW'S CORRECTNESS CONTRACT:
//   - an empty / whitespace-only email is blocked with the content's own label;
//   - a malformed email is rejected and a well-formed one accepted (reusing the one
//     shared email-shape primitive, so the lead and application flows agree);
//   - the lead path is structurally SEPARATE from the application flow;
//   - the isolated submit seam resolves { ok: true } and actually receives the
//     captured email (no real ESP / CRM / email / retargeting is touched).
//
// Force a non-production env so the seam's dev-only trace fires deterministically
// (that trace is how we assert the email reaches the seam).
process.env.NODE_ENV = 'development';

const path = require('path');
const fs = require('fs');
const Module = require('module');
const ts = require('typescript');

const SRC = path.resolve(__dirname, '..', 'src');

function resolveAlias(request) {
  if (!request.startsWith('@/')) return null;
  const base = path.join(SRC, request.slice(2));
  const cands = [base + '.ts', base + '.tsx', path.join(base, 'index.ts'), base];
  for (const c of cands) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  return null;
}

const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  const aliased = resolveAlias(request);
  if (aliased) return aliased;
  return origResolve.call(this, request, parent, isMain, options);
};

function compileTs(module, filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const out = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
      jsx: ts.JsxEmit.ReactJSX,
    },
    fileName: filename,
  });
  module._compile(out.outputText, filename);
}
require.extensions['.ts'] = compileTs;
require.extensions['.tsx'] = compileTs;

// --- Imports (the real, pure modules — no JSX/DOM, safe in node) ------------
const { validateLeadEmail } = require('@/components/conversion/validate-lead');
const { submitLead } = require('@/components/conversion/submit-lead');
const { isValidEmail } = require('@/components/conversion/validate-application');
const { conversion } = require('@/content/conversion');

const lead = conversion.leadCapture;
const apply = conversion.apply;

let failures = 0;
const assert = (cond, msg) => {
  if (!cond) {
    failures++;
    console.error('  ✗ ' + msg);
  } else {
    console.log('  ✓ ' + msg);
  }
};

// --- 1. Required: an empty / whitespace-only email is blocked ---------------
console.log('validateLeadEmail — required (message stays in sync with the content label):');
const requiredMsg = `${lead.emailLabel} is required.`;
assert(
  validateLeadEmail('', lead.emailLabel) === requiredMsg,
  'empty email → "<Label> is required."',
);
assert(
  validateLeadEmail('   ', lead.emailLabel) === requiredMsg,
  'whitespace-only email → required (trimmed before checking)',
);
assert(
  validateLeadEmail(undefined, lead.emailLabel) === requiredMsg,
  'undefined email → required (defensive: validator accepts string | undefined)',
);
assert(
  validateLeadEmail('', lead.emailLabel).startsWith(lead.emailLabel),
  'the required message is built from the content label, inventing no string',
);

// --- 2. Email shape: reject malformed, accept well-formed -------------------
console.log('\nvalidateLeadEmail — email shape:');
assert(
  validateLeadEmail('ada@example.com', lead.emailLabel) === '',
  'a well-formed address is valid',
);
assert(
  validateLeadEmail('ada@example', lead.emailLabel) === 'Enter a valid email address.',
  'a missing TLD → "Enter a valid email address."',
);
assert(
  validateLeadEmail('adaexample.com', lead.emailLabel) === 'Enter a valid email address.',
  'a missing @ is rejected',
);
assert(
  validateLeadEmail('ada @example.com', lead.emailLabel) === 'Enter a valid email address.',
  'an embedded space is rejected',
);
assert(
  validateLeadEmail('  ada@example.com  ', lead.emailLabel) === '',
  'surrounding whitespace is trimmed, so a padded-but-valid address passes',
);

// --- 3. Shared email-shape source of truth ----------------------------------
// The lead validator must agree with the one `isValidEmail` primitive the
// application flow uses — a single source of truth for "looks like an email".
console.log('\nShared email primitive (lead + application agree on shape):');
const shapeCases = ['ada@example.com', 'ada@example', 'adaexample.com', 'ada @example.com'];
assert(
  shapeCases.every((c) => (validateLeadEmail(c, lead.emailLabel) === '') === isValidEmail(c)),
  'validateLeadEmail’s shape verdicts match isValidEmail for every case',
);

// --- 4. Content coverage (what the lead form renders) -----------------------
console.log('\nLead-capture content the form renders (source of truth, no invented copy):');
const strFields = [
  'eyebrow',
  'title',
  'intro',
  'offer',
  'emailLabel',
  'emailPrompt',
  'submitLabel',
  'privacy',
];
assert(
  strFields.every((k) => typeof lead[k] === 'string' && lead[k].length > 0),
  'eyebrow, title, intro, offer, emailLabel, emailPrompt, submitLabel, privacy are all non-empty strings',
);
assert(
  lead.confirmation &&
    typeof lead.confirmation.title === 'string' &&
    lead.confirmation.title.length > 0 &&
    typeof lead.confirmation.detail === 'string' &&
    lead.confirmation.detail.length > 0,
  'the success confirmation has a non-empty title and detail',
);

// --- 5. Separation from the application flow --------------------------------
// The lead path is a SINGLE low-commitment email — a flat `offer` string, NOT the
// application's `ApplyField[]` schema. Proving both shapes coexist confirms the two
// funnels are distinct rather than one reskinned into the other.
console.log('\nLead capture is structurally separate from the application flow:');
assert(typeof lead.offer === 'string', 'lead capture exposes a single flat `offer` string');
assert(
  lead.fields === undefined,
  'lead capture has NO ApplyField[] schema (it is not the application form reskinned)',
);
assert(
  Array.isArray(apply.fields) && apply.fields.length > 0,
  'the application flow still owns its own field schema (untouched, distinct funnel)',
);

// --- 6. The isolated placeholder submit seam --------------------------------
console.log(
  '\nPlaceholder lead seam (no real ESP/CRM/email/retargeting — resolves + receives email):',
);
(async () => {
  const email = 'ada@example.com';
  const logs = [];
  const origInfo = console.info;
  console.info = (...args) => {
    logs.push(args);
  };

  let result;
  try {
    result = await submitLead(email);
  } finally {
    console.info = origInfo;
  }

  assert(result && result.ok === true, 'submitLead resolves { ok: true }');

  const trace = logs.find(
    (a) => typeof a[0] === 'string' && a[0].indexOf('placeholder seam') !== -1,
  );
  assert(
    trace && trace[1] && trace[1].email === email,
    'the captured email reaches the seam (observable in dev, no network)',
  );

  console.log(
    '\n' +
      (failures === 0
        ? 'ALL M4 LEAD-CAPTURE SMOKE ASSERTIONS PASSED ✅'
        : failures + ' ASSERTION(S) FAILED ❌'),
  );
  process.exit(failures === 0 ? 0 : 1);
})();
