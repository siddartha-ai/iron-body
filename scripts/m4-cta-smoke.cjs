/* eslint-disable */
// Offline runtime smoke for the M4 EXPRESS / MULTI-MOMENT CTAs (roadmap §M4 — "Persistent
// + express CTA everywhere; high-intent 'Apply/Book' reachable without finishing the
// film"; acceptance — "convert within seconds at any point; high-intent users have a
// skip-to-apply path; not-ready users can leave an email"; Awwwards review §6.5/§8.1),
// chunk 5. Same require-hook technique as the m1/m2/m3/m4 smokes: transpile the real
// @/ modules on the fly so we exercise the ACTUAL express-CTA policy + the ACTUAL
// conversion store against the ACTUAL locked content.
//
// The dock itself (conversion-express-dock.tsx — rendering, the ATLAS pill/link styling,
// focus/hover states, the fade/lift, reduced-motion) is DOM/browser behaviour, verified
// interactively on the user's Mac per the chunk report's checklist. What is node-testable,
// and what this closes, is the CTA LAYER'S CONTRACT:
//   - the dock defines EXACTLY the two CTAs the spec names (apply + lead) and no others;
//   - each control's copy is present in the content layer (no invented strings in JSX);
//   - the two express CTAs route to the CORRECT existing intents (apply → application,
//     "not ready" → lead capture), proven by driving the REAL useConversionStore;
//   - the multi-moment VISIBILITY rule is exact and exhaustive (hidden through the
//     arrival reveal; present Discipline→Legacy; retired in the Decision chapter);
//   - the M1 "Begin" pill copy is intact and distinct (the dock is not a redesign of it).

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
  shouldShowExpressDock,
  EXPRESS_APPLY_INTENT,
  EXPRESS_LEAD_INTENT,
} = require('@/components/conversion/express-cta');
const { conversion } = require('@/content/conversion');
const { copy } = require('@/content/copy');

const express = conversion.express;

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

// --- 1. Exactly the two CTAs the spec names — no invented CTAs ---------------
console.log('Express dock defines exactly the two spec CTAs (apply + lead), no more:');
const ctaKeys = Object.keys(express)
  .filter((k) => k !== 'ariaLabel')
  .sort();
assert(
  ctaKeys.length === 2 && ctaKeys[0] === 'apply' && ctaKeys[1] === 'lead',
  'conversion.express holds exactly two CTA entries — apply + lead (no invented CTAs)',
);

// --- 2. Copy coverage (what the dock renders — source of truth, no JSX strings) -
console.log('\nDock copy lives in the content layer (terse label + complete aria name):');
assert(nonEmpty(express.ariaLabel), 'the dock has an accessible landmark name');
assert(
  nonEmpty(express.apply.label) && nonEmpty(express.apply.ariaLabel),
  'the Apply CTA has a visible label + a complete accessible name',
);
assert(
  nonEmpty(express.lead.label) && nonEmpty(express.lead.ariaLabel),
  'the lead CTA has a visible label + a complete accessible name',
);

// --- 3. Intent routing — each CTA opens the CORRECT existing flow ------------
// Constants first (the mapping the dock imports), then drive the REAL store with them
// to prove they open the existing surface with the right intent — no new flow.
console.log('\nEach express CTA routes into the existing conversion store + intent:');
assert(EXPRESS_APPLY_INTENT === 'apply', 'the Apply CTA targets the application intent');
assert(EXPRESS_LEAD_INTENT === 'email', 'the lead CTA targets the lead-capture (email) intent');
assert(
  EXPRESS_APPLY_INTENT !== EXPRESS_LEAD_INTENT,
  'the two express CTAs are distinct paths (high-intent vs low-commitment)',
);

try {
  const { useConversionStore } = require('@/stores/conversion-store');

  useConversionStore.getState().closeConversion();
  useConversionStore.getState().openConversion(EXPRESS_APPLY_INTENT);
  let s = useConversionStore.getState();
  assert(
    s.open === true && s.intent === 'apply',
    'the Apply CTA opens the SAME surface with the application intent (chunk-3 flow)',
  );

  useConversionStore.getState().closeConversion();
  useConversionStore.getState().openConversion(EXPRESS_LEAD_INTENT);
  s = useConversionStore.getState();
  assert(
    s.open === true && s.intent === 'email',
    'the lead CTA opens the SAME surface with the lead-capture intent (chunk-4 flow)',
  );

  useConversionStore.getState().closeConversion();
  s = useConversionStore.getState();
  assert(s.open === false && s.intent === null, 'closing returns the store to rest');
} catch (err) {
  assert(
    false,
    'the conversion store loads + routes without throwing (' + (err && err.message) + ')',
  );
}

// --- 4. Multi-moment visibility rule (exhaustive, chapter-aware) ------------
// The exact ChapterId union (story/schema) — the truth table must cover every chapter.
console.log(
  '\nMulti-moment visibility (hidden through the reveal; present mid-film; retires at the close):',
);
const CHAPTERS = ['arrival', 'discipline', 'transformation', 'legacy', 'decision'];

assert(
  CHAPTERS.every((id) => shouldShowExpressDock(false, id) === false) &&
    shouldShowExpressDock(false, null) === false,
  'hidden before the arrival reveal completes (introComplete=false), in every chapter',
);
assert(
  shouldShowExpressDock(true, null) === false,
  'hidden before the first scroll sample (activeId=null), even once the intro is complete',
);
assert(
  ['arrival', 'discipline', 'transformation', 'legacy'].every(
    (id) => shouldShowExpressDock(true, id) === true,
  ),
  'present once revealed across arrival → Discipline → Transformation → Legacy (the multiple moments)',
);
assert(
  shouldShowExpressDock(true, 'decision') === false,
  'retires in the Decision chapter so it never competes with the single confident close',
);

// --- 5. Relationship to the M1 Begin pill (untouched + distinct) ------------
console.log('\nRelationship to the existing Begin pill (not redesigned, not duplicated):');
assert(nonEmpty(copy.hero.cta), 'the M1 Begin pill copy (copy.hero.cta) is intact');
assert(
  express.apply.label.toLowerCase() !== copy.hero.cta.toLowerCase(),
  'the express Apply label is distinct from the ceremonial "Begin" (a new moment, not a redesign)',
);

console.log(
  '\n' +
    (failures === 0
      ? 'ALL M4 EXPRESS-CTA SMOKE ASSERTIONS PASSED ✅'
      : failures + ' ASSERTION(S) FAILED ❌'),
);
process.exit(failures === 0 ? 0 : 1);
