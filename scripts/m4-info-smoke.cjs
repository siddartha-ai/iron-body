/* eslint-disable */
// Offline runtime smoke for the M4 INFORMATION SURFACE (roadmap §M4 — "Rational-brain
// content: clear program breakdown, process ('what happens after you apply'), and
// pricing/positioning — accessible without the full journey"; acceptance —
// "program/pricing/process are findable"; Awwwards review §3.3 "a ready-to-buy visitor
// literally cannot find out what they'd be buying", §4.2 "how does anyone find programs
// … without scrubbing the whole film", §6.5 "accessible, honest program/process/pricing
// info"), chunk 6. Same require-hook technique as the m1/m2/m3/m4 smokes: transpile the
// real @/ modules on the fly so we exercise the ACTUAL info-CTA policy + the ACTUAL
// conversion store + the ACTUAL intent-copy header against the ACTUAL locked content.
//
// The trigger (conversion-info-trigger.tsx) and the body (conversion-info-panel.tsx) are
// DOM/React and are verified interactively on the user's Mac per the chunk report's
// checklist. What is node-testable, and what this closes, is the INFORMATION SURFACE'S
// CONTRACT:
//   - the chunk-6 `conversion.info` slot adds EXACTLY the strings the other slots don't
//     own (the trigger copy + the two body section headings) and NO invented sections;
//   - the trigger opens the EXISTING surface with the 'info' intent (proven by driving
//     the REAL useConversionStore) — no new flow, no competing modal;
//   - the "findable at any point" VISIBILITY rule is exact + exhaustive (hidden through
//     the arrival reveal; present Discipline→Legacy; retired in the Decision chapter);
//   - the three spec-named sections REUSE the existing facts (process, content.programs,
//     investment) and duplicate none of them into the info slot;
//   - the surface header for 'info' is UNCHANGED (still resolves to investment), so the
//     positioning is carried by the header and the chunk-2 surface contract is intact.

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
  shouldShowInfoTrigger,
  INFO_INTENT,
} = require('@/components/conversion/info-cta');
const { conversion } = require('@/content/conversion');
const { content } = require('@/content');
const { headerForIntent } = require('@/components/conversion/conversion-intent-copy');

const info = conversion.info;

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

// --- 1. Info slot shape — copy present, and ONLY the strings it should own ---
console.log('Info slot holds the trigger copy + the two section headings (no invented sections):');
assert(
  nonEmpty(info.trigger.label) && nonEmpty(info.trigger.ariaLabel),
  'the trigger has a visible label + a complete accessible name',
);
assert(
  nonEmpty(info.processTitle) && nonEmpty(info.programsTitle),
  'the two body section headings (process + programs) are present',
);
const infoKeys = Object.keys(info).sort();
assert(
  infoKeys.length === 3 &&
    infoKeys[0] === 'processTitle' &&
    infoKeys[1] === 'programsTitle' &&
    infoKeys[2] === 'trigger',
  'conversion.info holds EXACTLY trigger + processTitle + programsTitle — no invented content',
);
const triggerKeys = Object.keys(info.trigger).sort();
assert(
  triggerKeys.length === 2 && triggerKeys[0] === 'ariaLabel' && triggerKeys[1] === 'label',
  'the trigger holds exactly a label + an ariaLabel (terse label, complete accessible name)',
);
// The accessible name must carry the full ask (the visible label alone is terse).
assert(
  info.trigger.ariaLabel.length > info.trigger.label.length,
  'the trigger accessible name is more descriptive than the terse visible label',
);

// --- 2. Intent routing — the trigger opens the EXISTING 'info' surface ------
console.log('\nThe info trigger routes into the existing conversion store + the info intent:');
assert(INFO_INTENT === 'info', 'the info trigger targets the rational-brain (info) intent');

try {
  const { useConversionStore } = require('@/stores/conversion-store');

  useConversionStore.getState().closeConversion();
  useConversionStore.getState().openConversion(INFO_INTENT);
  let s = useConversionStore.getState();
  assert(
    s.open === true && s.intent === 'info',
    'the trigger opens the SAME surface with the info intent (no new modal/flow)',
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

// --- 3. "Findable at any point" visibility rule (exhaustive, chapter-aware) --
// Same policy shape as the chunk-5 express dock, over the exact ChapterId union.
console.log(
  '\nFindable-at-any-point visibility (hidden through the reveal; present mid-film; retires at the close):',
);
const CHAPTERS = ['arrival', 'discipline', 'transformation', 'legacy', 'decision'];

assert(
  CHAPTERS.every((id) => shouldShowInfoTrigger(false, id) === false) &&
    shouldShowInfoTrigger(false, null) === false,
  'hidden before the arrival reveal completes (introComplete=false), in every chapter',
);
assert(
  shouldShowInfoTrigger(true, null) === false,
  'hidden before the first scroll sample (activeId=null), even once the intro is complete',
);
assert(
  ['arrival', 'discipline', 'transformation', 'legacy'].every(
    (id) => shouldShowInfoTrigger(true, id) === true,
  ),
  'findable once revealed across arrival → Discipline → Transformation → Legacy (accessible without the full journey)',
);
assert(
  shouldShowInfoTrigger(true, 'decision') === false,
  'retires in the Decision chapter so it never competes with the single confident close',
);

// --- 4. The three spec-named sections REUSE existing facts (no duplication) --
// The panel renders process + content.programs + investment.note. Prove those sources
// are present + well-formed, and that the info slot did NOT copy them (one source of truth).
console.log('\nThe surface reuses the existing process / programs / investment (not duplicated):');
const proc = conversion.process;
assert(
  Array.isArray(proc) && proc.length >= 3 && proc.every((p) => nonEmpty(p.title) && nonEmpty(p.detail)),
  'process ("what happens after you apply") is present + well-formed (reused by the panel)',
);
assert(
  Array.isArray(content.programs) &&
    content.programs.length >= 1 &&
    content.programs.every((p) => nonEmpty(p.name) && nonEmpty(p.summary)),
  'content.programs (the M3 program breakdown) is present + well-formed (reused, not copied)',
);
assert(
  nonEmpty(conversion.investment.note) && /consult|fit/i.test(conversion.investment.note),
  'investment.note (the honest placeholder-first pricing close) is present (reused by the panel)',
);
assert(
  !('process' in info) && !('programs' in info) && !('investment' in info) && !('note' in info),
  'the info slot does NOT duplicate process / programs / investment — one source of truth for each fact',
);

// --- 5. Surface header for 'info' is UNCHANGED (still investment) ------------
// Chunk 2 owns the header; chunk 6 leaves it be, so the positioning is carried by the
// header and m4-surface-smoke stays green. Prove the mapping still resolves to investment.
console.log('\nThe surface header for the info intent is unchanged (still carries the positioning):');
try {
  const header = headerForIntent('info');
  const inv = conversion.investment;
  assert(
    header.eyebrow === inv.eyebrow && header.title === inv.headline && header.intro === inv.detail,
    "headerForIntent('info') still resolves to the investment positioning (chunk-2 contract intact)",
  );
} catch (err) {
  assert(false, 'the intent-copy header loads + resolves without throwing (' + (err && err.message) + ')');
}

// --- 6. Isolation cross-check (locked content intact) -----------------------
console.log('\nIsolation (locked content still loads; nothing above chunk 6 disturbed):');
try {
  const { narrative } = require('@/content/narrative');
  assert(nonEmpty(narrative.decision.cta), 'M3 narrative.decision.cta untouched (locked content intact)');
  assert(nonEmpty(conversion.express.apply.label), 'chunk-5 express copy intact (conversion.express present)');
} catch (err) {
  assert(false, 'locked content modules still load (' + (err && err.message) + ')');
}

console.log(
  '\n' +
    (failures === 0
      ? 'ALL M4 INFORMATION-SURFACE SMOKE ASSERTIONS PASSED ✅'
      : failures + ' ASSERTION(S) FAILED ❌'),
);
process.exit(failures === 0 ? 0 : 1);
