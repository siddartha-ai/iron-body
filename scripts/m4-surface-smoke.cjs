/* eslint-disable */
// Offline runtime smoke for the M4 CONVERSION SURFACE SHELL (roadmap §M4 —
// "Conversion System"), chunk 2. Same require-hook technique as the m1/m2/m3/m4
// smokes: transpile the real @/ modules on the fly so we exercise the ACTUAL
// `headerForIntent` mapping and the ACTUAL `useConversionStore`, not a copy.
//
// The surface itself (focus trap, ESC/backdrop dismiss, reduced-motion, ARIA
// dialog, data-lenis-prevent) is DOM/browser behaviour — that is verified
// interactively on the user's Mac, per the checklist in the chunk report. What is
// node-testable, and what this closes, is the SHELL'S CONTENT CONTRACT:
//   - `headerForIntent` returns real, non-empty header copy for every intent;
//   - it reads from the correct locked `conversion` slot per intent (apply/consult
//     → apply, email → leadCapture, info → investment), inventing no strings;
//   - a null/unknown intent falls back to `apply` so the surface always has words;
//   - the store transition the `atlas:begin` seam relies on — openConversion('apply')
//     → open+intent, closeConversion() → reset — actually flips state.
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

// --- Imports (the real modules) --------------------------------------------
// conversion-intent-copy is pure .ts (no JSX, no React) — safe to require in node.
const { headerForIntent } = require('@/components/conversion/conversion-intent-copy');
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
const fullHeader = (h) => h && nonEmpty(h.eyebrow) && nonEmpty(h.title) && nonEmpty(h.intro);

// --- 1. headerForIntent — every intent yields real header copy -------------
console.log('headerForIntent (intent-routed surface header — reads locked conversion copy):');
for (const intent of ['apply', 'consult', 'email', 'info']) {
  assert(
    fullHeader(headerForIntent(intent)),
    `intent "${intent}" resolves a full eyebrow + title + intro`,
  );
}
assert(
  fullHeader(headerForIntent(null)),
  'a null intent still resolves a full header (safe fallback)',
);

// --- 2. Correct slot per intent (no invented strings) ----------------------
console.log('\nEach intent reads the correct locked content slot (single source of truth):');
const applyH = headerForIntent('apply');
assert(
  applyH.eyebrow === conversion.apply.eyebrow &&
    applyH.title === conversion.apply.title &&
    applyH.intro === conversion.apply.intro,
  'apply → conversion.apply (eyebrow/title/intro verbatim)',
);
const consultH = headerForIntent('consult');
assert(
  consultH.eyebrow === conversion.apply.eyebrow &&
    consultH.title === conversion.apply.title &&
    consultH.intro === conversion.apply.intro,
  'consult → shares conversion.apply for now (high-intent ask)',
);
const emailH = headerForIntent('email');
assert(
  emailH.eyebrow === conversion.leadCapture.eyebrow &&
    emailH.title === conversion.leadCapture.title &&
    emailH.intro === conversion.leadCapture.intro,
  'email → conversion.leadCapture (the ~95% path)',
);
const infoH = headerForIntent('info');
assert(
  infoH.eyebrow === conversion.investment.eyebrow &&
    infoH.title === conversion.investment.headline &&
    infoH.intro === conversion.investment.detail,
  'info → conversion.investment (headline→title, detail→intro)',
);

// --- 3. Fallback identity --------------------------------------------------
console.log('\nFallback:');
const fallbackH = headerForIntent(null);
assert(
  fallbackH.title === conversion.apply.title,
  'null/unknown intent falls back to the apply header',
);

// --- 4. Store transition the atlas:begin seam depends on -------------------
console.log('\nConversion store transition (what the atlas:begin wiring drives):');
try {
  const { useConversionStore } = require('@/stores/conversion-store');
  const s0 = useConversionStore.getState();
  assert(s0.open === false && s0.intent === null, 'store starts closed with a null intent');

  // atlas:begin → openConversion('apply'); the surface header then routes to apply.
  useConversionStore.getState().openConversion('apply');
  const sOpen = useConversionStore.getState();
  assert(
    sOpen.open === true && sOpen.intent === 'apply',
    "openConversion('apply') opens with intent 'apply' (the atlas:begin result)",
  );
  assert(
    headerForIntent(sOpen.intent).title === conversion.apply.title,
    'the open surface would show the apply header for that intent',
  );

  useConversionStore.getState().closeConversion();
  const sClosed = useConversionStore.getState();
  assert(
    sClosed.open === false && sClosed.intent === null,
    'closeConversion() resets open + intent (dismiss/close path)',
  );
} catch (err) {
  assert(
    false,
    'conversion store loads + exercises without throwing (' + (err && err.message) + ')',
  );
}

console.log(
  '\n' +
    (failures === 0
      ? 'ALL M4 CONVERSION-SURFACE-SHELL SMOKE ASSERTIONS PASSED ✅'
      : failures + ' ASSERTION(S) FAILED ❌'),
);
process.exit(failures === 0 ? 0 : 1);
