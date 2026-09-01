/* eslint-disable */
// Offline runtime smoke for the M4 CONVERSION FOUNDATION (roadmap §M4 —
// "Conversion System"), chunk 1: the conversion CONTENT module + the conversion
// STATE store. Same require-hook technique as m1/m2/m3 smoke: transpile the real
// @/ modules on the fly so we exercise the ACTUAL `conversion` content instance and
// the ACTUAL `useConversionStore`, not a copy.
//
// tsc proves the SHAPES compile; it cannot prove the content reads on-brand /
// second person, that field ids are unique, that there's an email field to capture,
// or that the store's open/close actions actually flip state. This closes those
// gaps now, before any UI chunk consumes them.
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
    },
    fileName: filename,
  });
  module._compile(out.outputText, filename);
}
require.extensions['.ts'] = compileTs;
require.extensions['.tsx'] = compileTs;

// --- Imports (the real modules) --------------------------------------------
const { conversion } = require('@/content/conversion');

let failures = 0;
const assert = (cond, msg) => {
  if (!cond) {
    failures++;
    console.error('  ✗ ' + msg);
  } else {
    console.log('  ✓ ' + msg);
  }
};

const nonEmpty = (s) => typeof s === 'string' && s.trim().length > 0;
const secondPerson = (s) => /\byou\b|\byour\b/i.test(s);

// --- 1. process — "what happens after you apply" (review §3) ---------------
console.log('Process ("what happens after you apply" — ordered, second person):');
const proc = conversion.process;
assert(Array.isArray(proc) && proc.length >= 3, 'process has at least three steps');
let stepsOrdered = true;
let stepsFilled = true;
proc.forEach((s, i) => {
  if (s.step !== i + 1) stepsOrdered = false;
  if (!nonEmpty(s.title) || !nonEmpty(s.detail)) stepsFilled = false;
});
assert(stepsOrdered, 'process steps are 1-based and strictly in order (1..n)');
assert(stepsFilled, 'every process step has a non-empty title + detail');
assert(
  proc.some((s) => secondPerson(s.title + ' ' + s.detail)),
  'process speaks to the visitor in second person',
);

// --- 2. investment — pricing / positioning (placeholder-first) -------------
console.log('\nInvestment (positioning present; figure is placeholder-first):');
const inv = conversion.investment;
assert(
  nonEmpty(inv.eyebrow) && nonEmpty(inv.headline) && nonEmpty(inv.detail),
  'investment has an eyebrow, headline, and positioning detail',
);
assert(
  nonEmpty(inv.note) && /consult|fit/i.test(inv.note),
  'investment explains WHY no figure is shown yet (placeholder-first: shared in consultation)',
);

// --- 3. apply — the high-intent application flow (field schema) ------------
console.log('\nApply flow (the review\'s headline fix — a real, on-brand application):');
const apply = conversion.apply;
assert(nonEmpty(apply.eyebrow) && nonEmpty(apply.title) && nonEmpty(apply.intro), 'apply has eyebrow + title + intro');
assert(secondPerson(apply.intro), 'apply intro is second person');
assert(Array.isArray(apply.fields) && apply.fields.length >= 3, 'apply has at least three fields');
const FIELD_TYPES = new Set(['text', 'email', 'select', 'textarea']);
let fieldsWellFormed = true;
for (const f of apply.fields) {
  if (!nonEmpty(f.id) || !nonEmpty(f.label) || !FIELD_TYPES.has(f.type)) fieldsWellFormed = false;
  if (typeof f.required !== 'boolean') fieldsWellFormed = false;
  if (f.type === 'select' && (!Array.isArray(f.options) || f.options.length === 0)) fieldsWellFormed = false;
}
assert(fieldsWellFormed, 'every apply field has id + label + a valid type + boolean required (+ options for selects)');
const ids = apply.fields.map((f) => f.id);
assert(new Set(ids).size === ids.length, 'apply field ids are unique');
assert(apply.fields.some((f) => f.type === 'email'), 'apply captures an email (there is an email-type field)');
assert(nonEmpty(apply.submitLabel), 'apply has a submit label');
assert(
  nonEmpty(apply.confirmation.title) && nonEmpty(apply.confirmation.detail),
  'apply has a post-submit confirmation (title + detail)',
);
assert(nonEmpty(apply.privacy), 'apply reassures how details are handled (privacy line)');

// --- 4. leadCapture — the ~95% path (review §3) ----------------------------
console.log('\nLead capture (for the ~95% who are not ready to apply):');
const lead = conversion.leadCapture;
assert(nonEmpty(lead.eyebrow) && nonEmpty(lead.title) && nonEmpty(lead.intro), 'leadCapture has eyebrow + title + intro');
assert(nonEmpty(lead.offer), 'leadCapture states the low-commitment offer (free primer/guide)');
assert(nonEmpty(lead.emailLabel) && nonEmpty(lead.emailPrompt), 'leadCapture has an email label + prompt');
assert(nonEmpty(lead.submitLabel), 'leadCapture has a submit label');
assert(
  nonEmpty(lead.confirmation.title) && nonEmpty(lead.confirmation.detail),
  'leadCapture has a post-submit confirmation (title + detail)',
);
assert(nonEmpty(lead.privacy), 'leadCapture reassures + offers unsubscribe (privacy line)');

// --- 5. conversion store — open/close + intent contract --------------------
console.log('\nConversion store (state spine: open/close + intent):');
try {
  const { useConversionStore } = require('@/stores/conversion-store');
  const s0 = useConversionStore.getState();
  assert(s0.open === false && s0.intent === null, 'store starts closed with a null intent');
  assert(
    typeof s0.openConversion === 'function' && typeof s0.closeConversion === 'function',
    'store exposes openConversion + closeConversion actions',
  );

  // Every intent opens the surface and records itself.
  const INTENTS = ['apply', 'consult', 'email', 'info'];
  let intentsWork = true;
  for (const intent of INTENTS) {
    useConversionStore.getState().openConversion(intent);
    const s = useConversionStore.getState();
    if (s.open !== true || s.intent !== intent) intentsWork = false;
  }
  assert(intentsWork, "openConversion(intent) opens the surface + records the intent, for every intent");

  useConversionStore.getState().closeConversion();
  const sc = useConversionStore.getState();
  assert(sc.open === false && sc.intent === null, 'closeConversion() closes the surface + clears the intent');
} catch (err) {
  assert(false, 'conversion store loads + exercises without throwing (' + (err && err.message) + ')');
}

// --- 6. Isolation cross-checks (dependencies intact; nothing locked touched) ---
console.log('\nIsolation (M3 content lock intact; info-surface dependencies present):');
try {
  const { content } = require('@/content');
  const { narrative } = require('@/content/narrative');
  assert(content.programs.length >= 1, 'content.programs still present (the info surface reuses it — not duplicated here)');
  assert(nonEmpty(content.contact.email), 'content.contact still present (paired with conversion copy later)');
  assert(nonEmpty(narrative.decision.cta), 'M3 narrative.decision.cta untouched (locked content intact)');
} catch (err) {
  assert(false, 'locked content modules still load (' + (err && err.message) + ')');
}

console.log(
  '\n' +
    (failures === 0
      ? 'ALL M4 CONVERSION-FOUNDATION SMOKE ASSERTIONS PASSED ✅'
      : failures + ' ASSERTION(S) FAILED ❌'),
);
process.exit(failures === 0 ? 0 : 1);
