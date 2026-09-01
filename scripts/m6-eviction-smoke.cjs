/* eslint-disable */
// Offline runtime smoke for M6 — Performance, Accessibility & Cross-Device
// Hardening (roadmap §M6), CHUNK 1: "per-chapter texture EVICTION and memory
// hardening (R3)" (roadmap L190; architecture §7 "LRU-style eviction of off-screen
// chapter textures", §8 "off-screen textures are evicted", register R3 mobile GPU
// texture-memory cap).
//
// Same require-hook technique as the m1–m5 smokes: transpile the real @/ modules on
// the fly so we exercise the ACTUAL planner + the ACTUAL manifest footprints + the
// ACTUAL composed chapter order — not a copy. The renderer-side effect (calling
// texture.dispose(), streaming plate sets at scroll thresholds) needs the real GPU
// and is a SEPARATE later M6 chunk verified on the user's Mac. What is node-testable
// — and what this closes — are the deterministic CONTRACTS of the pure eviction
// policy this chunk introduces:
//
//   - On-screen is sacred: the ACTIVE chapter is ALWAYS resident (every chapter ×
//     every direction), never evicted — even when it alone exceeds the cap.
//   - Bounded: withinCap ⇒ residentMb ≤ cap, and residentMb == Σ resident footprints
//     exactly (no accounting drift).
//   - Partition: resident ⊍ evict == the manifested chapters (disjoint, no dupes).
//   - Predictive bias (§7): the neighbour in the direction of travel is admitted
//     before the neighbour behind (viewing N going down keeps N+1 over N-1).
//   - Proximity: when a window must be trimmed, the FARTHEST off-screen chapters are
//     the ones evicted (LRU-for-spatial-locality).
//   - Honest at the real cap: at MOBILE_TEXTURE_MEMORY_CAP_MB with real footprints
//     the whole placeholder film fits, so NOTHING is evicted — eviction is real logic
//     for heavier M7 assets / a tighter cap, not theatre on data that already fits.
//   - Total & pure: never throws for hostile input (null/unknown active, non-positive
//     or infinite cap, single/empty order); deterministic; mutates no input.
//   - Single source of truth: order ← story/compose, footprints ← content/manifest,
//     cap ← config/performance; the module is framework-free (no three/react/dispose).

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
// CODE, not prose — the same lesson from the M4 + M5 smokes.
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
      } else if (c === '`') s = 'code';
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

// --- Imports (the real, pure planner — no DOM/React/three, safe in node) --------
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
const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
const asSet = (arr) => new Set(arr);
const eqArray = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const sameMembers = (a, b) => {
  const sa = asSet(a),
    sb = asSet(b);
  if (sa.size !== a.length) return false; // no dupes in a
  if (sb.size !== b.length) return false; // no dupes in b
  if (sa.size !== sb.size) return false;
  for (const x of sa) if (!sb.has(x)) return false;
  return true;
};
function partitionOk(plan, order) {
  const both = plan.resident.filter((c) => plan.evict.includes(c));
  const union = [...plan.resident, ...plan.evict];
  return (
    both.length === 0 &&
    union.length === order.length &&
    sameMembers(union, order) &&
    asSet(plan.resident).size === plan.resident.length &&
    asSet(plan.evict).size === plan.evict.length
  );
}
const uniform = (mb) => () => mb; // synthetic footprint: every chapter costs `mb`

console.log('\nM6 · CHUNK 1 — per-chapter texture eviction & memory hardening (R3)\n');

// =====================================================================
// PART 1 — chapter order + footprint accounting (single source of truth)
// =====================================================================
console.log('PART 1 — order + footprint accounting');

assert(
  eqArray(ORDER, ['arrival', 'discipline', 'transformation', 'legacy', 'decision']),
  'CHAPTER_ORDER is the five chapters in exact scroll order',
);
assert(
  eqArray(
    ORDER,
    CHAPTER_SEQUENCE.map((c) => c.id),
  ),
  'CHAPTER_ORDER is derived from the composed timeline (no second source)',
);
for (const id of ORDER) {
  const m = manifests[id];
  assert(!!m && Number.isFinite(m.estimatedMemoryMb), `${id} has a manifest footprint`);
  assert(
    T.chapterMemoryMb(id) === m.estimatedMemoryMb && m.estimatedMemoryMb > 0,
    `chapterMemoryMb(${id}) == manifest estimatedMemoryMb (${m.estimatedMemoryMb}MB)`,
  );
}
assert(T.chapterMemoryMb('nonexistent-chapter') === 0, 'chapterMemoryMb(unknown) fails safe to 0');
const REAL_TOTAL = sum(ORDER, T.chapterMemoryMb);
assert(
  REAL_TOTAL > 0 && Number.isFinite(REAL_TOTAL),
  `real total footprint is finite (${REAL_TOTAL}MB)`,
);

// =====================================================================
// PART 2 — active is ALWAYS resident + partition + exact accounting
// (swept across every chapter × direction × a range of caps)
// =====================================================================
console.log('\nPART 2 — active always resident · partition · exact accounting (full sweep)');

const CAPS = [0, -5, 1, 10, 19, 25, 38, 57, 114, 256, Infinity];
let sweepCount = 0;
let activeResidentOk = true;
let partitionAllOk = true;
let accountingOk = true;
let withinCapConsistent = true;
let neverThrew = true;
for (const active of ORDER) {
  for (const direction of DIRECTIONS) {
    for (const capMb of CAPS) {
      sweepCount++;
      let plan;
      try {
        plan = T.planResidentChapters({ active, direction, capMb });
      } catch (e) {
        neverThrew = false;
        continue;
      }
      if (!plan.resident.includes(active) || plan.evict.includes(active)) activeResidentOk = false;
      if (!partitionOk(plan, ORDER)) partitionAllOk = false;
      if (plan.residentMb !== sum(plan.resident, T.chapterMemoryMb)) accountingOk = false;
      const within = plan.residentMb <= capMb;
      if (plan.withinCap !== within) withinCapConsistent = false;
    }
  }
}
assert(
  sweepCount === ORDER.length * DIRECTIONS.length * CAPS.length,
  `swept ${sweepCount} scenarios`,
);
assert(neverThrew, 'planResidentChapters never throws across the full sweep');
assert(activeResidentOk, 'active chapter is resident (and never evicted) in EVERY scenario');
assert(partitionAllOk, 'resident ⊍ evict == all chapters (disjoint, no dupes) in EVERY scenario');
assert(accountingOk, 'residentMb == Σ resident footprints exactly in EVERY scenario');
assert(withinCapConsistent, 'withinCap flag matches (residentMb ≤ cap) in EVERY scenario');

// =====================================================================
// PART 3 — honest at the REAL cap: the whole placeholder film fits,
// so nothing is evicted (eviction is not theatre)
// =====================================================================
console.log('\nPART 3 — honest at the real 256MB cap (nothing evicted; the film fits)');

assert(MOBILE_TEXTURE_MEMORY_CAP_MB === 256, 'R3 cap is the documented 256MB');
assert(
  REAL_TOTAL <= MOBILE_TEXTURE_MEMORY_CAP_MB,
  `all five real footprints (${REAL_TOTAL}MB) fit under the 256MB cap`,
);
for (const active of ORDER) {
  for (const direction of DIRECTIONS) {
    const plan = T.planResidentChapters({ active, direction }); // default = real cap
    assert(
      plan.evict.length === 0 && plan.resident.length === ORDER.length && plan.withinCap,
      `real cap · active=${active} · ${direction}: all resident, none evicted`,
    );
  }
}

// =====================================================================
// PART 4 — eviction ACTUALLY happens under a tighter cap, and it is the
// FARTHEST off-screen chapters (proximity) with a direction tie-break.
// Uniform synthetic footprints (10MB each) decouple this from manifest values.
// =====================================================================
console.log('\nPART 4 — real eviction: proximity window + direction bias');

const U = uniform(10);
const T_IDX = ORDER.indexOf('transformation'); // center chapter, index 2

// (a) Symmetric window: cap fits active + both dist-1 neighbours (30) but not dist-2
//     (40). The two FARTHEST chapters (arrival, decision) are evicted.
{
  const plan = T.planResidentChapters({
    active: 'transformation',
    direction: 'down',
    capMb: 35,
    footprintMb: U,
  });
  assert(
    sameMembers(plan.resident, ['discipline', 'transformation', 'legacy']),
    'tight cap keeps the contiguous dist-≤1 window {discipline,transformation,legacy}',
  );
  assert(
    sameMembers(plan.evict, ['arrival', 'decision']),
    'tight cap evicts the two farthest (dist-2) chapters {arrival,decision}',
  );
  assert(plan.residentMb === 30 && plan.withinCap, 'window footprint 30MB ≤ 35MB cap');
}

// (b) One-neighbour window (cap fits active + exactly one neighbour): DIRECTION
//     decides which neighbour survives — forward when going down, backward when up.
{
  const down = T.planResidentChapters({
    active: 'transformation',
    direction: 'down',
    capMb: 25,
    footprintMb: U,
  });
  assert(
    sameMembers(down.resident, ['transformation', 'legacy']),
    'down + 1-slot: keeps the FORWARD neighbour (legacy = N+1), evicts discipline',
  );
  const up = T.planResidentChapters({
    active: 'transformation',
    direction: 'up',
    capMb: 25,
    footprintMb: U,
  });
  assert(
    sameMembers(up.resident, ['discipline', 'transformation']),
    'up + 1-slot: keeps the BACKWARD neighbour (discipline = N-1), evicts legacy',
  );
  const idle = T.planResidentChapters({
    active: 'transformation',
    direction: 'idle',
    capMb: 25,
    footprintMb: U,
  });
  assert(
    sameMembers(idle.resident, ['transformation', 'legacy']),
    'idle + 1-slot: forward-biased like down (keeps legacy = N+1)',
  );
  assert(
    down.evict.length === 3 && up.evict.length === 3,
    'a 1-slot window evicts the other three',
  );
}

// (c) Proximity holds at the edges too (active at index 0 fans only forward).
{
  const plan = T.planResidentChapters({
    active: 'arrival',
    direction: 'down',
    capMb: 25,
    footprintMb: U,
  });
  assert(
    sameMembers(plan.resident, ['arrival', 'discipline']),
    'edge active (arrival) keeps itself + nearest forward neighbour',
  );
}

// =====================================================================
// PART 5 — fail-safe, degenerate caps, determinism, no mutation
// =====================================================================
console.log('\nPART 5 — fail-safe · degenerate caps · purity');

// active null / unknown → keep ONLY the critical first chapter (arrival), evict rest.
for (const bad of [null, 'not-a-chapter']) {
  const plan = T.planResidentChapters({ active: bad, direction: 'down' });
  assert(
    eqArray(plan.resident, ['arrival']) && plan.resident.length === 1,
    `active=${bad === null ? 'null' : bad} → resident is exactly [arrival] (critical set)`,
  );
  assert(
    sameMembers(plan.evict, ['discipline', 'transformation', 'legacy', 'decision']),
    `active=${bad === null ? 'null' : bad} → the rest are evicted`,
  );
}

// cap 0 and negative → only the active is resident (on-screen never evicted),
// withinCap=false as a signal to drop to a lighter texture tier.
for (const capMb of [0, -5]) {
  const plan = T.planResidentChapters({ active: 'legacy', direction: 'down', capMb });
  assert(
    eqArray(plan.resident, ['legacy']) && plan.withinCap === false,
    `cap=${capMb}: only the active chapter stays resident, withinCap=false`,
  );
  assert(
    plan.residentMb === T.chapterMemoryMb('legacy'),
    `cap=${capMb}: residentMb is the active footprint`,
  );
}

// cap Infinity → everything resident (the desktop path).
{
  const plan = T.planResidentChapters({ active: 'legacy', direction: 'down', capMb: Infinity });
  assert(
    plan.resident.length === ORDER.length && plan.evict.length === 0 && plan.withinCap,
    'cap=Infinity keeps every chapter resident (desktop / unconstrained path)',
  );
}

// single-chapter and empty orders → total, no throw.
{
  const one = T.planResidentChapters({ active: 'arrival', direction: 'down', order: ['arrival'] });
  assert(
    eqArray(one.resident, ['arrival']) && one.evict.length === 0,
    'single-chapter order resolves to that one chapter resident',
  );
  const none = T.planResidentChapters({ active: 'arrival', direction: 'down', order: [] });
  assert(
    none.resident.length === 0 &&
      none.evict.length === 0 &&
      none.residentMb === 0 &&
      none.withinCap,
    'empty order → empty plan, residentMb 0, withinCap true (no throw)',
  );
}

// Determinism + no input mutation.
{
  const order = ORDER.slice();
  const input = { active: 'discipline', direction: 'down', capMb: 40, order };
  const a = T.planResidentChapters(input);
  const b = T.planResidentChapters(input);
  assert(
    eqArray(a.resident, b.resident) && eqArray(a.evict, b.evict) && a.residentMb === b.residentMb,
    'same input → identical plan (deterministic)',
  );
  assert(eqArray(order, ORDER), 'the caller-supplied order array is not mutated');
  assert(a.resident !== b.resident, 'each call returns fresh arrays (no shared mutable state)');
}

// =====================================================================
// PART 6 — the module is the PURE planner (framework-free, single sources)
// =====================================================================
console.log('\nPART 6 — pure planner: framework-free + single sources of truth');

const codeRaw = read('lib/texture-budget.ts');
const code = stripComments(codeRaw);
assert(
  code.includes('MOBILE_TEXTURE_MEMORY_CAP_MB') && code.includes("from '@/config/performance'"),
  'cap comes from config/performance (no hardcoded duplicate)',
);
assert(
  code.includes('CHAPTER_SEQUENCE') && code.includes("from '@/story/compose'"),
  'chapter order comes from story/compose (no hardcoded duplicate)',
);
assert(
  code.includes('manifests') && code.includes("from '@/content/manifest'"),
  'footprints come from content/manifest (no hardcoded duplicate)',
);
assert(
  !/\bfrom '@?react/.test(code) && !/\breact\b/.test(code),
  'no React import — pure logic, off the render path',
);
assert(!/three|@react-three/.test(code), 'no three.js / R3F import — holds no GPU handle');
assert(
  !/\.dispose\s*\(/.test(code),
  'no dispose() here — the GPU effect is a later chunk that CONSUMES this plan',
);
assert(
  code.includes('export function planResidentChapters') &&
    code.includes('export function chapterMemoryMb') &&
    code.includes('export const CHAPTER_ORDER'),
  'exposes the planner + footprint accessor + order the loader chunk will consume',
);

// --- Tally -----------------------------------------------------------------------
console.log('');
if (failures === 0) {
  console.log('ALL M6 CHUNK-1 EVICTION SMOKE ASSERTIONS PASSED');
  process.exit(0);
} else {
  console.error(`${failures} assertion(s) FAILED`);
  process.exit(1);
}
