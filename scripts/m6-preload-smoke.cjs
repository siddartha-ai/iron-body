/* eslint-disable */
// Offline runtime smoke for M6 — Performance, Accessibility & Cross-Device
// Hardening (roadmap §M6), CHUNK 2: the PREDICTIVE PRELOADER (architecture §7
// "Predictive preload: while viewing chapter N, background-fetch chapter N+1's
// assets, triggered by scroll progress thresholds … never block first paint;
// stream progressively"; roadmap L191 "Loading/predictive-preload polish").
//
// Same require-hook technique as the m1–m6-ch1 smokes: transpile the real @/
// modules on the fly so we exercise the ACTUAL preload planner, the ACTUAL Chunk-1
// eviction policy it is bounded by, the ACTUAL composed chapter order, and the
// ACTUAL manifest — not copies. The DOM effect (creating <img>/<video> elements,
// subscribing to the scroll store, gating on `loaded`) needs a real browser and is
// verified on the user's Mac; a static scan here pins its wiring. What IS node-
// testable — and what this closes — are the deterministic CONTRACTS of the pure
// preload policy this chunk introduces:
//
//   - Bounded by residency: warmNext ⊆ target, and target == the Chunk-1 eviction
//     policy's resident set for the same inputs — preload can never warm a chapter
//     that memory policy would evict (the two policies provably agree).
//   - On-screen first: the ACTIVE chapter is the top preload priority when not yet
//     warm, regardless of threshold.
//   - Threshold-gated look-ahead (§7): below the threshold only the active chapter
//     is offered; at/above it the neighbour in the direction of travel is offered
//     next (entering a chapter does not instantly fetch the next; crossing its
//     midpoint does).
//   - Direction bias: down warms N+1 before N-1; up warms N-1 before N+1; idle
//     reads forward — matching the eviction admission bias.
//   - Fail-safe: unknown/absent active → warm only the critical [arrival],
//     unconditionally.
//   - Convergence & purity: already-warm chapters are dropped (warmNext empties);
//     never throws; mutates no input; deterministic; framework-free.
//   - Single source of truth: order + residency ← lib/texture-budget (Chunk 1),
//     threshold is one exported constant shared with the DOM driver.

const path = require('path');
const fs = require('fs');
const Module = require('module');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');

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

// Strip comments (but KEEP string/template literals) so static source scans test
// CODE, not prose — the same lesson from the M4/M5/M6-ch1 smokes.
function stripComments(src) {
  let out = '';
  let s = 'code'; // code | line | block | sq | dq | tpl
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const n = src[i + 1];
    if (s === 'code') {
      if (c === '/' && n === '/') {
        s = 'line';
        i++;
      } else if (c === '/' && n === '*') {
        s = 'block';
        i++;
      } else if (c === "'") {
        s = 'sq';
        out += c;
      } else if (c === '"') {
        s = 'dq';
        out += c;
      } else if (c === '`') {
        s = 'tpl';
        out += c;
      } else out += c;
    } else if (s === 'line') {
      if (c === '\n') {
        s = 'code';
        out += c;
      }
    } else if (s === 'block') {
      if (c === '*' && n === '/') {
        s = 'code';
        i++;
      }
    } else if (s === 'sq') {
      out += c;
      if (c === '\\') {
        out += src[i + 1] || '';
        i++;
      } else if (c === "'") s = 'code';
    } else if (s === 'dq') {
      out += c;
      if (c === '\\') {
        out += src[i + 1] || '';
        i++;
      } else if (c === '"') s = 'code';
    } else if (s === 'tpl') {
      out += c;
      if (c === '\\') {
        out += src[i + 1] || '';
        i++;
      } else if (c === '`') s = 'code';
    }
  }
  return out;
}

const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

// --- Imports (the real, pure planner + the real Chunk-1 policy it consumes) ------
const P = require('@/lib/preload-plan');
const T = require('@/lib/texture-budget');
const { manifests } = require('@/content/manifest');
const { CHAPTER_SEQUENCE } = require('@/story/compose');
const { MOBILE_TEXTURE_MEMORY_CAP_MB } = require('@/config/performance');

let failures = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error('  ✗ ' + msg);
    failures++;
  } else {
    console.log('  ✓ ' + msg);
  }
}

// --- Local helpers --------------------------------------------------------------
const DIRECTIONS = ['down', 'up', 'idle'];
const ORDER = T.CHAPTER_ORDER;
const THRESH = P.PREDICTIVE_PRELOAD_THRESHOLD;
const asSet = (arr) => new Set(arr);
const eqArray = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const subset = (a, b) => {
  const sb = asSet(b);
  return a.every((x) => sb.has(x));
};
const sameMembers = (a, b) => {
  const sa = asSet(a),
    sb = asSet(b);
  if (sa.size !== a.length || sb.size !== b.length || sa.size !== sb.size) return false;
  for (const x of sa) if (!sb.has(x)) return false;
  return true;
};
const uniform = (mb) => () => mb;
// The eviction policy's resident set for the same inputs (the residency bound).
const residentFor = (active, direction, extra) =>
  T.planResidentChapters(Object.assign({ active, direction }, extra || {})).resident;

console.log('\nM6 · CHUNK 2 — predictive preloader (§7 loading, threshold look-ahead)\n');

// =====================================================================
// PART 1 — module surface + shared single sources
// =====================================================================
console.log('PART 1 — module surface + single sources');

assert(typeof P.planPreload === 'function', 'planPreload is exported as a function');
assert(
  typeof THRESH === 'number' && THRESH > 0 && THRESH < 1,
  `PREDICTIVE_PRELOAD_THRESHOLD is a fraction in (0,1) [=${THRESH}]`,
);
assert(
  eqArray(ORDER, ['arrival', 'discipline', 'transformation', 'legacy', 'decision']),
  'chapter order (shared from Chunk 1) is the five chapters in scroll order',
);
assert(
  eqArray(
    ORDER,
    CHAPTER_SEQUENCE.map((c) => c.id),
  ),
  'order still derives from the composed timeline (no second source)',
);

// =====================================================================
// PART 2 — bounded by residency: warmNext ⊆ target == Chunk-1 resident set
// (swept across every chapter × direction × cap × a below/above-threshold pair)
// =====================================================================
console.log('\nPART 2 — bounded by the Chunk-1 residency policy (full sweep)');

const CAPS = [undefined, 0, 1, 19, 25, 38, 57, 256, Infinity];
const LOCALS = [0, THRESH - 0.01, THRESH, 1];
let sweep = 0;
let targetMatchesResident = true;
let warmNextSubsetTarget = true;
let neverThrew = true;
let neverWarmsWarmed = true;
for (const active of ORDER) {
  for (const direction of DIRECTIONS) {
    for (const capMb of CAPS) {
      for (const chapterLocalProgress of LOCALS) {
        sweep++;
        let plan;
        try {
          plan = P.planPreload({ active, direction, chapterLocalProgress, warmed: [], capMb });
        } catch (e) {
          neverThrew = false;
          continue;
        }
        const resident = residentFor(active, direction, { capMb });
        if (!sameMembers(plan.target, resident)) targetMatchesResident = false;
        if (!subset(plan.warmNext, plan.target)) warmNextSubsetTarget = false;
        // With warmed=[everything in target], warmNext must be empty (convergence).
        const conv = P.planPreload({
          active,
          direction,
          chapterLocalProgress,
          warmed: plan.target,
          capMb,
        });
        if (conv.warmNext.length !== 0) neverWarmsWarmed = false;
      }
    }
  }
}
assert(
  sweep === ORDER.length * DIRECTIONS.length * CAPS.length * LOCALS.length,
  `swept ${sweep} scenarios`,
);
assert(neverThrew, 'planPreload never throws across the full sweep');
assert(targetMatchesResident, 'target == Chunk-1 resident set in EVERY scenario (policies agree)');
assert(
  warmNextSubsetTarget,
  'warmNext ⊆ target in EVERY scenario (never warms an evicted chapter)',
);
assert(neverWarmsWarmed, 'when the whole target is already warm, warmNext is empty (convergence)');

// =====================================================================
// PART 3 — on-screen first + threshold-gated look-ahead (§7)
// =====================================================================
console.log('\nPART 3 — active-first + threshold look-ahead');

// Below threshold, nothing warm: only the ACTIVE chapter is offered.
for (const active of ORDER) {
  const below = P.planPreload({
    active,
    direction: 'down',
    chapterLocalProgress: THRESH - 0.01,
    warmed: [],
  });
  assert(
    below.warmNext.length === 1 && below.warmNext[0] === active,
    `below threshold · active=${active}: warmNext is exactly [${active}] (no look-ahead yet)`,
  );
}

// Below threshold, active already warm: warmNext is EMPTY (entering a chapter does
// not instantly fetch the next one).
{
  const p = P.planPreload({
    active: 'transformation',
    direction: 'down',
    chapterLocalProgress: THRESH - 0.01,
    warmed: ['transformation'],
  });
  assert(
    p.warmNext.length === 0,
    'below threshold + active warm: warmNext empty (no premature N+1)',
  );
}

// At the threshold exactly: look-ahead ARMS (>= is committed).
{
  const at = P.planPreload({
    active: 'transformation',
    direction: 'down',
    chapterLocalProgress: THRESH,
    warmed: ['transformation'],
  });
  assert(
    at.warmNext[0] === 'legacy',
    'at threshold (>=): look-ahead arms — next is the forward neighbour (legacy = N+1)',
  );
}

// Above threshold, active warm: the forward neighbour leads the fetch queue.
{
  const above = P.planPreload({
    active: 'transformation',
    direction: 'down',
    chapterLocalProgress: 0.9,
    warmed: ['transformation'],
  });
  assert(
    above.warmNext[0] === 'legacy',
    'above threshold: forward neighbour (legacy) is warmed first',
  );
  assert(
    !above.warmNext.includes('transformation'),
    'the already-warm active chapter is not re-offered',
  );
}

// =====================================================================
// PART 4 — direction bias (which neighbour is warmed first)
// =====================================================================
console.log('\nPART 4 — direction bias of the look-ahead');

{
  const base = { active: 'transformation', chapterLocalProgress: 0.8, warmed: ['transformation'] };
  const down = P.planPreload(Object.assign({}, base, { direction: 'down' }));
  const up = P.planPreload(Object.assign({}, base, { direction: 'up' }));
  const idle = P.planPreload(Object.assign({}, base, { direction: 'idle' }));
  assert(
    down.warmNext.indexOf('legacy') < down.warmNext.indexOf('discipline'),
    'down: forward neighbour legacy (N+1) warms before discipline (N-1)',
  );
  assert(
    up.warmNext.indexOf('discipline') < up.warmNext.indexOf('legacy'),
    'up: backward neighbour discipline (N-1) warms before legacy (N+1)',
  );
  assert(
    idle.warmNext.indexOf('legacy') < idle.warmNext.indexOf('discipline'),
    'idle: forward-biased like down (legacy before discipline)',
  );
}

// Edge chapter fans only the one available way.
{
  const p = P.planPreload({
    active: 'arrival',
    direction: 'down',
    chapterLocalProgress: 0.8,
    warmed: ['arrival'],
  });
  assert(
    p.warmNext[0] === 'discipline',
    'edge active (arrival) look-ahead is the only forward neighbour (discipline)',
  );
}

// =====================================================================
// PART 5 — tight-cap agreement, fail-safe, real cap, purity
// =====================================================================
console.log('\nPART 5 — tight-cap agreement · fail-safe · purity');

// Tight cap + uniform synthetic footprints: preload is confined to exactly the
// chapters Chunk 1 keeps resident (never warms what would be evicted).
{
  const U = uniform(10);
  const down = P.planPreload({
    active: 'transformation',
    direction: 'down',
    chapterLocalProgress: 1,
    warmed: [],
    capMb: 25,
    footprintMb: U,
  });
  assert(
    sameMembers(down.warmNext, ['transformation', 'legacy']),
    'tight cap (down): warms only {transformation, legacy} — the resident window',
  );
  assert(
    !down.warmNext.includes('arrival') &&
      !down.warmNext.includes('discipline') &&
      !down.warmNext.includes('decision'),
    'tight cap (down): the evicted chapters are never offered for preload',
  );
  const up = P.planPreload({
    active: 'transformation',
    direction: 'up',
    chapterLocalProgress: 1,
    warmed: [],
    capMb: 25,
    footprintMb: U,
  });
  assert(
    sameMembers(up.warmNext, ['transformation', 'discipline']),
    'tight cap (up): warms only {transformation, discipline} — the resident window',
  );
}

// Fail-safe: unknown/absent active → warm ONLY the critical [arrival],
// unconditionally (even at localProgress 0, below any threshold).
for (const bad of [null, 'not-a-chapter']) {
  const p = P.planPreload({ active: bad, direction: 'down', chapterLocalProgress: 0, warmed: [] });
  assert(
    eqArray(p.warmNext, ['arrival']),
    `active=${bad === null ? 'null' : bad} → warmNext is exactly [arrival] (critical set, unconditional)`,
  );
  const warm = P.planPreload({
    active: bad,
    direction: 'down',
    chapterLocalProgress: 0,
    warmed: ['arrival'],
  });
  assert(
    warm.warmNext.length === 0,
    `active=${bad === null ? 'null' : bad} + arrival warm → nothing to warm`,
  );
}

// Real cap: the whole film is the target; a full forward pass warms every chapter
// exactly once, forward-neighbour-first.
{
  assert(MOBILE_TEXTURE_MEMORY_CAP_MB === 256, 'R3 cap is the documented 256MB (shared)');
  const p = P.planPreload({
    active: 'arrival',
    direction: 'down',
    chapterLocalProgress: 1,
    warmed: ['arrival'],
  });
  assert(sameMembers(p.target, ORDER), 'at the real cap the preload target is the whole film');
  assert(
    p.warmNext[0] === 'discipline',
    'from arrival, the first look-ahead fetch is discipline (N+1)',
  );
  assert(
    subset(p.warmNext, ORDER) && !p.warmNext.includes('arrival'),
    'warmNext covers upcoming chapters only',
  );
}

// Determinism + no input mutation.
{
  const warmed = ['arrival'];
  const order = ORDER.slice();
  const input = {
    active: 'discipline',
    direction: 'down',
    chapterLocalProgress: 0.9,
    warmed,
    order,
  };
  const a = P.planPreload(input);
  const b = P.planPreload(input);
  assert(
    eqArray(a.warmNext, b.warmNext) && sameMembers(a.target, b.target),
    'same input → identical plan (deterministic)',
  );
  assert(
    eqArray(warmed, ['arrival']) && eqArray(order, ORDER),
    'caller-supplied arrays are not mutated',
  );
  assert(a.warmNext !== b.warmNext, 'each call returns fresh arrays (no shared mutable state)');
}

// =====================================================================
// PART 6 — pure planner + driver wiring (static scans)
// =====================================================================
console.log('\nPART 6 — pure planner + driver wiring (static)');

const planCode = stripComments(read('lib/preload-plan.ts'));
assert(
  planCode.includes('planResidentChapters') && planCode.includes("from '@/lib/texture-budget'"),
  'preload-plan consumes the Chunk-1 eviction policy (single residency source)',
);
assert(
  planCode.includes('CHAPTER_ORDER') && !/const\s+ORDER\s*[:=]/.test(planCode),
  'preload-plan reuses the shared CHAPTER_ORDER (no hardcoded second order)',
);
assert(
  !/\bfrom '@?react/.test(planCode) && !/three|@react-three/.test(planCode),
  'preload-plan is framework-free (no react / three)',
);
assert(
  !/\b(fetch|XMLHttpRequest|Image|document|window)\b/.test(planCode) &&
    !/\.dispose\s*\(/.test(planCode),
  'preload-plan touches no DOM/network/GPU — pure decision only',
);
assert(
  planCode.includes('export function planPreload') &&
    planCode.includes('export const PREDICTIVE_PRELOAD_THRESHOLD'),
  'preload-plan exposes the planner + the shared threshold constant',
);

const drvRaw = read('systems/predictive-preloader.tsx');
const drv = stripComments(drvRaw);
assert(drvRaw.trimStart().startsWith("'use client'"), 'driver is a client component');
assert(
  drv.includes('planPreload') && drv.includes("from '@/lib/preload-plan'"),
  'driver decides what to warm via the pure planner (no inline policy)',
);
assert(
  drv.includes('PREDICTIVE_PRELOAD_THRESHOLD'),
  'driver imports the shared threshold (no duplicated magic number for the guard)',
);
assert(
  drv.includes('resolveAssetUrl') && drv.includes("from '@/content/resolve-asset'"),
  'driver resolves URLs through the existing asset-resolution seam',
);
assert(
  drv.includes('useScrollStore') && /subscribe\s*\(/.test(drv),
  'driver observes scroll state via a transient subscription (off the render path)',
);
assert(
  /if\s*\(\s*!\s*loaded\s*\)/.test(drv),
  'driver gates on `loaded` — never blocks first paint (§7)',
);
assert(
  !/@\/systems\/asset-loader/.test(drv),
  'driver does NOT import the locked M1 critical loader (mirrors, not forks)',
);
assert(drv.includes('return null'), 'driver renders nothing (pure DOM-side I/O controller)');
assert(
  /role === 'video'/.test(drv) && /role === 'audio'/.test(drv),
  'driver warms by asset role (image vs media), matching the manifest roles',
);

// The driver only mounts where the other DOM controllers live (single runtime seam).
const dom = stripComments(read('components/layout/dom-controllers.tsx'));
assert(
  dom.includes('PredictivePreloader') && dom.includes("from '@/systems/predictive-preloader'"),
  'PredictivePreloader is mounted in DomControllers alongside the other controllers',
);

// --- Tally -----------------------------------------------------------------------
console.log('');
if (failures === 0) {
  console.log('ALL M6 CHUNK-2 PREDICTIVE-PRELOAD SMOKE ASSERTIONS PASSED');
  process.exit(0);
} else {
  console.error(`${failures} assertion(s) FAILED`);
  process.exit(1);
}
