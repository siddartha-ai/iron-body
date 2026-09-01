/* eslint-disable */
// Offline runtime smoke for the M4 APPLICATION / CONSULTATION FLOW (roadmap §M4 —
// "Application / consultation booking flow … with graceful, on-brand forms"),
// chunk 3. Same require-hook technique as the m1/m2/m3/m4 smokes: transpile the
// real @/ modules on the fly so we exercise the ACTUAL validation rules and the
// ACTUAL placeholder submit seam against the ACTUAL locked field schema.
//
// The FORM itself (rendering, focus-first-invalid, ARIA wiring, reduced-motion,
// the scoped focus/placeholder styles) is DOM/browser behaviour — verified
// interactively on the user's Mac per the chunk report's checklist. What is
// node-testable, and what this closes, is the FLOW'S CORRECTNESS CONTRACT:
//   - required fields block an empty application; every schema field is covered;
//   - email shape + select-membership are enforced;
//   - a fully-valid application produces zero errors;
//   - the isolated submit seam resolves { ok: true } and actually receives the
//     submitted values (no real CRM/email/scheduler/DB/API is touched).
//
// Force a non-production env so the seam's dev-only trace fires deterministically
// (that trace is how we assert the values reach the seam).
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
const {
  isValidEmail,
  validateField,
  validateApplication,
} = require('@/components/conversion/validate-application');
const { submitApplication } = require('@/components/conversion/submit-application');
const { conversion } = require('@/content/conversion');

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

// Build a fully-valid value map straight from the LOCKED schema, so the test can
// never drift from the real fields/options.
function buildValidValues() {
  const v = {};
  for (const f of apply.fields) {
    if (f.type === 'email') v[f.id] = 'ada@example.com';
    else if (f.type === 'select') v[f.id] = f.options[0];
    else v[f.id] = 'I will show up every week and do the work.';
  }
  return v;
}

function emptyValues() {
  const v = {};
  for (const f of apply.fields) v[f.id] = '';
  return v;
}

// --- 1. Email shape check ---------------------------------------------------
console.log('isValidEmail (client-side shape guard):');
assert(isValidEmail('ada@example.com'), 'accepts a well-formed address');
assert(!isValidEmail('ada@example'), 'rejects a missing TLD');
assert(!isValidEmail('adaexample.com'), 'rejects a missing @');
assert(!isValidEmail('ada @example.com'), 'rejects embedded whitespace');
assert(!isValidEmail(''), 'rejects empty');

// --- 2. Required fields block an empty application --------------------------
console.log('\nvalidateApplication — required fields (the schema is the source of truth):');
const emptyErrors = validateApplication(apply.fields, emptyValues());
const requiredIds = apply.fields.filter((f) => f.required).map((f) => f.id);
assert(requiredIds.length > 0, 'the schema actually marks some fields required');
assert(
  requiredIds.every((id) => typeof emptyErrors[id] === 'string' && emptyErrors[id].length > 0),
  'every required field reports an error when empty (' + requiredIds.join(', ') + ')',
);
assert(
  Object.keys(emptyErrors).length === requiredIds.length,
  'no field errors beyond the required ones on an empty form',
);

// --- 3. Full, valid application → zero errors -------------------------------
console.log('\nA complete, valid application clears validation:');
const validValues = buildValidValues();
const validErrors = validateApplication(apply.fields, validValues);
assert(Object.keys(validErrors).length === 0, 'a fully, validly filled application has no errors');

// --- 4. Email shape enforced within the form flow ---------------------------
console.log('\nField-level rules inside the flow:');
const badEmail = { ...validValues, email: 'not-an-email' };
const badEmailErrors = validateApplication(apply.fields, badEmail);
assert(
  Object.keys(badEmailErrors).length === 1 && typeof badEmailErrors.email === 'string',
  'a malformed email is the only error when everything else is valid',
);

// --- 5. Select membership enforced ------------------------------------------
const selectField = apply.fields.find((f) => f.type === 'select');
assert(selectField && Array.isArray(selectField.options), 'the schema has a select with options');
assert(
  validateField(selectField, 'a value that is not an option') !== '',
  'a select value outside its options is rejected',
);
assert(validateField(selectField, selectField.options[0]) === '', 'a real option is accepted');

// --- 6. Textarea required behaviour -----------------------------------------
const textareaField = apply.fields.find((f) => f.type === 'textarea');
assert(textareaField, 'the schema has a textarea field');
assert(validateField(textareaField, '   ') !== '', 'a whitespace-only textarea fails required');
assert(validateField(textareaField, 'Real answer.') === '', 'a filled textarea passes');

// --- 7. Optional-empty branch (defensive; schema may add optional later) ----
const optionalField = { id: 'note', label: 'Note', prompt: '', type: 'text', required: false };
assert(validateField(optionalField, '') === '', 'an optional empty field is valid');

// --- 8. Schema coverage (what the form must render) -------------------------
console.log('\nSchema coverage the form renders:');
const ids = apply.fields.map((f) => f.id);
assert(new Set(ids).size === ids.length, 'all field ids are unique');
assert(
  apply.fields.some((f) => f.type === 'email') &&
    apply.fields.some((f) => f.type === 'textarea') &&
    apply.fields.filter((f) => f.type === 'select').length >= 2,
  'schema includes an email, a textarea, and at least two selects',
);
assert(
  typeof apply.submitLabel === 'string' &&
    apply.confirmation &&
    typeof apply.confirmation.title === 'string' &&
    typeof apply.privacy === 'string',
  'submit label, confirmation, and privacy copy exist for the flow',
);

// --- 9. The isolated placeholder submit seam --------------------------------
console.log('\nPlaceholder submit seam (no real backend — resolves + receives values):');
(async () => {
  const logs = [];
  const origInfo = console.info;
  console.info = (...args) => {
    logs.push(args);
  };

  let result;
  try {
    result = await submitApplication(validValues);
  } finally {
    console.info = origInfo;
  }

  assert(result && result.ok === true, 'submitApplication resolves { ok: true }');

  const trace = logs.find(
    (a) => typeof a[0] === 'string' && a[0].indexOf('placeholder seam') !== -1,
  );
  assert(
    trace && trace[1] && trace[1].values && trace[1].values.email === validValues.email,
    'the submitted values reach the seam (observable in dev, no network)',
  );

  console.log(
    '\n' +
      (failures === 0
        ? 'ALL M4 APPLICATION-FLOW SMOKE ASSERTIONS PASSED ✅'
        : failures + ' ASSERTION(S) FAILED ❌'),
  );
  process.exit(failures === 0 ? 0 : 1);
})();
