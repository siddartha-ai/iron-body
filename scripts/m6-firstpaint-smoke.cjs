/* eslint-disable */
// Offline runtime smoke for M6 — Performance, Accessibility & Cross-Device
// Hardening (roadmap §M6), CHUNK 3: FIRST-PAINT / TTI OPTIMIZATION (architecture
// §7 Asset Loading — critical set is "coach hero color+depth+mask, hero fonts,
// minimal fog/env, intro audio … Everything needed for the first meaningful frame
// — nothing more" + "Never block first paint; stream progressively"; the review's
// "exceed ~3–5s to meaningful content and you bounce mobile users"; roadmap L191
// "first-paint + TTI optimization").
//
// Same require-hook technique as the m1–m6-ch1/ch2 smokes: transpile the real @/
// modules on the fly so we exercise the ACTUAL first-paint policy and the ACTUAL
// manifest — not copies. The DOM effect (creating <img>/<video>/<audio> elements,
// writing the app store, the 1400ms emergence beat) needs a real browser and is
// verified on the user's Mac; a static scan here pins the loader's wiring. What IS
// node-testable — and what this closes — are the deterministic CONTRACTS of the
// pure first-paint policy this chunk introduces:
//
//   - Partition: planFirstPaint(manifest) splits the chapter's assets into
//     { blocking, deferred } whose union is exactly the manifest's assets, with no
//     asset dropped, duplicated, or invented, and none in both.
//   - Order-preserving: both lists keep the manifest's declared asset order.
//   - Audio is NEVER blocking (the core TTI fix): the muted intro audio — which
//     cannot sound until the enter ceremony — can never sit on the first-paint
//     critical path, so a stalled optional fetch can never delay emergence / TTI.
//   - Visible arrival layers are always blocking: color+depth+mask (the plate the
//     PhotoSystem dissolves up) and the reveal video (visible at scroll 0 on every
//     tier, and the hero on the low tier) stay on the critical path.
//   - Total & pure: absent/empty manifest → empty lists; never throws; never
//     mutates its input; returns fresh arrays; framework-free (no DOM/network/GPU).
//   - Single source of truth: the loader derives its blocking set from exactly the
//     exported FIRST_PAINT_CRITICAL_ROLES via planFirstPaint (no inline duplicate).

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
// CODE, not prose — the same lesson from the M4/M5/M6-ch1/ch2 smokes.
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

// --- Imports (the real, pure policy + the real manifest it classifies) -----------
const FP = require('@/lib/first-paint');
const { manifests } = require('@/content/manifest');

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
const ids = (list) => list.map((a) => a.id);
const roles = (list) => list.map((a) => a.role);
const asSet = (arr) => new Set(arr);
const eqArray = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const sameMembers = (a, b) => {
  const sa = asSet(a),
    sb = asSet(b);
  if (sa.size !== a.length || sb.size !== b.length || sa.size !== sb.size) return false;
  for (const x of sa) if (!sb.has(x)) return false;
  return true;
};
const disjoint = (a, b) => {
  const sb = asSet(b);
  return a.every((x) => !sb.has(x));
};

console.log('\nM6 · CHUNK 3 — first-paint / TTI (critical-path partition)\n');

// =====================================================================
// PART 1 — module surface + the exported critical-role set
// =====================================================================
console.log('PART 1 — module surface + single source of truth');

assert(typeof FP.planFirstPaint === 'function', 'planFirstPaint is exported as a function');
assert(typeof FP.isFirstPaintCritical === 'function', 'isFirstPaintCritical is exported');
assert(
  Array.isArray(FP.FIRST_PAINT_CRITICAL_ROLES),
  'FIRST_PAINT_CRITICAL_ROLES is exported array',
);
assert(
  eqArray(FP.FIRST_PAINT_CRITICAL_ROLES, ['color', 'depth', 'mask', 'video']),
  'critical roles are exactly the visible-frame roles [color, depth, mask, video]',
);
assert(
  !FP.FIRST_PAINT_CRITICAL_ROLES.includes('audio'),
  'audio is NOT a first-paint-critical role (the core TTI fix)',
);

// =====================================================================
// PART 2 — the REAL arrival manifest partition (the contract that matters)
// =====================================================================
console.log('\nPART 2 — the arrival manifest partitions correctly');

const arrival = manifests.arrival;
const arrivalIds = ids(arrival.assets);
const plan = FP.planFirstPaint(arrival);

// VIDEO-ONLY hero revision (2026-08-24): the arrival manifest gained hero-reveal.poster
// (role 'color') — the video-derived still that backs the reveal while it buffers and IS
// the hero under reduced motion. Being role 'color' it is correctly first-paint-BLOCKING
// (it must paint before the hero can show), so it joins the blocking set after the video.
// The kept coach-hero color/depth/mask plates still ship (M7 real-asset deliverable) and
// still block. Nothing visible is deferred; only the muted audio defers (the core TTI fix).
assert(
  eqArray(ids(plan.blocking), [
    'coach-hero.color',
    'coach-hero.depth',
    'coach-hero.mask',
    'hero-reveal.video',
    'hero-reveal.poster',
  ]),
  'blocking = [coach-hero color+depth+mask, hero-reveal.video, hero-reveal.poster] in manifest order',
);
assert(
  roles(plan.blocking).every((r) => FP.isFirstPaintCritical(r)) &&
    sameMembers([...new Set(roles(plan.blocking))], ['color', 'depth', 'mask', 'video']),
  'every blocking role is a visible-frame role (two color plates now: the plate + the video-derived poster)',
);
assert(
  eqArray(ids(plan.deferred), ['heartbeat.audio']),
  'deferred = [heartbeat.audio] — the muted intro audio streams in after first paint',
);
assert(
  eqArray(roles(plan.deferred), ['audio']),
  'the ONLY deferred arrival asset is the audio (nothing visible is deferred)',
);
// Union == all arrival assets; disjoint; nothing invented or dropped.
assert(
  sameMembers([...ids(plan.blocking), ...ids(plan.deferred)], arrivalIds),
  'blocking ∪ deferred == every arrival asset (none dropped or invented)',
);
assert(
  disjoint(ids(plan.blocking), ids(plan.deferred)),
  'blocking and deferred are disjoint (no asset classified twice)',
);
assert(
  plan.blocking.length + plan.deferred.length === arrival.assets.length,
  'the two lists exactly account for the manifest (partition, no overlap)',
);
// The core TTI fix, stated directly: audio is never on the blocking path.
assert(
  !roles(plan.blocking).includes('audio'),
  'the arrival intro audio is NEVER on the first-paint blocking path',
);
assert(
  ids(plan.deferred).includes('heartbeat.audio'),
  'the arrival intro audio IS still fetched (deferred, not dropped — §7 keeps it in cache)',
);
// The visible reveal video stays blocking (visible at scroll 0 / hero on low tier).
assert(
  ids(plan.blocking).includes('hero-reveal.video'),
  'the reveal video stays blocking (it carries the first frame on every tier)',
);

// =====================================================================
// PART 3 — partition invariants across EVERY manifest (sweep)
// =====================================================================
console.log('\nPART 3 — partition invariants across every chapter manifest');

const critical = new Set(FP.FIRST_PAINT_CRITICAL_ROLES);
let swept = 0;
let unionOk = true;
let disjointOk = true;
let orderOk = true;
let audioNeverBlocking = true;
let visibleAlwaysBlocking = true;
let nonCriticalAlwaysDeferred = true;
for (const key of Object.keys(manifests)) {
  const m = manifests[key];
  if (!m) continue;
  swept++;
  const p = FP.planFirstPaint(m);
  const all = ids(m.assets);
  // Union + disjoint + accounting.
  if (!sameMembers([...ids(p.blocking), ...ids(p.deferred)], all)) unionOk = false;
  if (!disjoint(ids(p.blocking), ids(p.deferred))) disjointOk = false;
  if (p.blocking.length + p.deferred.length !== m.assets.length) unionOk = false;
  // Order-preserving: filtering the manifest by (non-)critical role must reproduce
  // each list exactly, in order.
  const expectBlocking = m.assets.filter((a) => critical.has(a.role));
  const expectDeferred = m.assets.filter((a) => !critical.has(a.role));
  if (!eqArray(ids(p.blocking), ids(expectBlocking))) orderOk = false;
  if (!eqArray(ids(p.deferred), ids(expectDeferred))) orderOk = false;
  // Role guarantees.
  if (roles(p.blocking).includes('audio')) audioNeverBlocking = false;
  for (const a of m.assets) {
    if (critical.has(a.role) && !ids(p.blocking).includes(a.id)) visibleAlwaysBlocking = false;
    if (!critical.has(a.role) && !ids(p.deferred).includes(a.id)) nonCriticalAlwaysDeferred = false;
  }
}
assert(swept >= 5, `swept every defined manifest [${swept} chapters]`);
assert(unionOk, 'every manifest: blocking ∪ deferred == its assets (exact accounting)');
assert(disjointOk, 'every manifest: blocking and deferred are disjoint');
assert(orderOk, 'every manifest: both lists preserve the manifest asset order');
assert(audioNeverBlocking, 'every manifest: no audio asset is ever blocking');
assert(visibleAlwaysBlocking, 'every manifest: every color/depth/mask/video asset is blocking');
assert(nonCriticalAlwaysDeferred, 'every manifest: every non-critical asset is deferred');

// =====================================================================
// PART 4 — totality, purity, membership, override
// =====================================================================
console.log('\nPART 4 — totality · purity · membership · override');

// Absent / empty manifest → empty lists, no throw.
{
  let ok = true;
  let empty;
  try {
    empty = FP.planFirstPaint(undefined);
  } catch (e) {
    ok = false;
  }
  assert(
    ok && empty && empty.blocking.length === 0 && empty.deferred.length === 0,
    'undefined manifest → { blocking: [], deferred: [] } (never throws)',
  );
  const none = FP.planFirstPaint({ chapter: 'x', assets: [], estimatedMemoryMb: 0 });
  assert(
    none.blocking.length === 0 && none.deferred.length === 0,
    'empty-assets manifest → empty lists',
  );
}

// Hostile / unfamiliar roles: only color/depth/mask/video are critical; unknown
// (but valid) roles like hdri/font stream after; order preserved.
{
  const mixed = {
    chapter: 'synthetic',
    estimatedMemoryMb: 0,
    assets: [
      { id: 'z.hdri', role: 'hdri', colorSpace: 'linear', variants: [] },
      { id: 'f.font', role: 'font', colorSpace: 'srgb', variants: [] },
      { id: 'a.audio', role: 'audio', colorSpace: 'srgb', variants: [] },
      { id: 'c.color', role: 'color', colorSpace: 'srgb', variants: [] },
      { id: 'd.depth', role: 'depth', colorSpace: 'linear', variants: [] },
    ],
  };
  const p = FP.planFirstPaint(mixed);
  assert(
    eqArray(ids(p.blocking), ['c.color', 'd.depth']),
    'mixed roles: only color+depth are blocking (in order), hdri/font/audio are not',
  );
  assert(
    eqArray(ids(p.deferred), ['z.hdri', 'f.font', 'a.audio']),
    'mixed roles: hdri, font, and audio all defer, preserving manifest order',
  );
}

// No input mutation; fresh arrays each call.
{
  const snapshot = ids(arrival.assets).slice();
  const a = FP.planFirstPaint(arrival);
  const b = FP.planFirstPaint(arrival);
  assert(
    eqArray(ids(arrival.assets), snapshot),
    'planFirstPaint does not mutate the manifest asset order',
  );
  assert(
    a.blocking !== b.blocking && a.deferred !== b.deferred,
    'each call returns fresh arrays (no shared mutable state)',
  );
  assert(
    a.blocking !== arrival.assets && a.deferred !== arrival.assets,
    'the returned lists are not aliases of the manifest assets array',
  );
}

// isFirstPaintCritical membership + injected override.
assert(
  FP.isFirstPaintCritical('color') &&
    FP.isFirstPaintCritical('depth') &&
    FP.isFirstPaintCritical('mask') &&
    FP.isFirstPaintCritical('video'),
  'isFirstPaintCritical: color/depth/mask/video are critical',
);
assert(
  !FP.isFirstPaintCritical('audio') &&
    !FP.isFirstPaintCritical('font') &&
    !FP.isFirstPaintCritical('hdri') &&
    !FP.isFirstPaintCritical('normal'),
  'isFirstPaintCritical: audio/font/hdri/normal are NOT critical',
);
assert(
  FP.isFirstPaintCritical('audio', ['audio']) && !FP.isFirstPaintCritical('color', ['audio']),
  'isFirstPaintCritical honors an injected critical-role override',
);
{
  // planFirstPaint threads the override through (flips the arrival partition).
  const flipped = FP.planFirstPaint(arrival, { criticalRoles: ['audio'] });
  assert(
    eqArray(ids(flipped.blocking), ['heartbeat.audio']),
    'planFirstPaint override: criticalRoles=[audio] makes only the audio blocking',
  );
  assert(
    flipped.deferred.length === arrival.assets.length - 1 &&
      !ids(flipped.deferred).includes('heartbeat.audio'),
    'planFirstPaint override: every visible asset defers under the flipped set (audio-only critical)',
  );
}

// =====================================================================
// PART 5 — pure policy + loader wiring (static scans)
// =====================================================================
console.log('\nPART 5 — pure policy + loader wiring (static)');

const fpCode = stripComments(read('lib/first-paint.ts'));
assert(
  !/\bfrom '@?react/.test(fpCode) && !/three|@react-three/.test(fpCode),
  'first-paint is framework-free (no react / three)',
);
assert(
  !/\b(fetch|XMLHttpRequest|Image|document|window)\b/.test(fpCode) &&
    !/\.dispose\s*\(/.test(fpCode),
  'first-paint touches no DOM/network/GPU — pure decision only',
);
assert(
  fpCode.includes('export function planFirstPaint') &&
    fpCode.includes('export const FIRST_PAINT_CRITICAL_ROLES') &&
    fpCode.includes('export function isFirstPaintCritical'),
  'first-paint exposes the planner, the role set, and the membership test',
);
{
  const m = fpCode.match(/FIRST_PAINT_CRITICAL_ROLES[^=]*=\s*\[([^\]]*)\]/);
  assert(
    m && /color/.test(m[1]) && /video/.test(m[1]) && !/audio/.test(m[1]),
    "the critical-roles literal lists the visible roles and omits 'audio' (static)",
  );
}

const alRaw = read('systems/asset-loader.tsx');
const al = stripComments(alRaw);
assert(alRaw.trimStart().startsWith("'use client'"), 'asset-loader is still a client component');
assert(
  al.includes('planFirstPaint') && al.includes("from '@/lib/first-paint'"),
  'loader partitions via the pure planFirstPaint policy (no inline critical list)',
);
assert(
  /\{\s*blocking\s*,\s*deferred\s*\}\s*=\s*planFirstPaint/.test(al),
  'loader destructures { blocking, deferred } from the plan',
);
assert(
  /done >= blocking\.length/.test(al),
  'loader gates `loaded`/emergence on the BLOCKING count (not the full manifest)',
);
assert(
  al.includes('blocking.length === 0'),
  'loader has the empty-blocking fast path (first paint is immediate when nothing is critical)',
);
assert(
  /for\s*\(const asset of deferred\)\s*void warmAsset/.test(al),
  'loader warms deferred assets fire-and-forget (void — never awaited, no progress bump)',
);
assert(
  /for\s*\(const asset of blocking\)\s*\{[\s\S]*warmAsset\([^)]*\)\.then\(bump\)/.test(al),
  'loader awaits ONLY the blocking assets for progress (each .then(bump))',
);
assert(
  al.includes('loadImage') && al.includes('loadMedia') && al.includes('resolveAssetUrl'),
  'loader preserves the existing Image/media primitives + asset-resolution seam',
);
assert(al.includes('MEDIA_TIMEOUT_MS = 8000'), 'loader preserves the 8s media timeout fallback');
assert(
  !/@\/systems\/predictive-preloader/.test(al),
  'loader does NOT fold in the predictive preloader (Ch2 stays a separate system)',
);

// --- Tally -----------------------------------------------------------------------
console.log('');
if (failures === 0) {
  console.log('ALL M6 CHUNK-3 FIRST-PAINT SMOKE ASSERTIONS PASSED');
  process.exit(0);
} else {
  console.error(`${failures} assertion(s) FAILED`);
  process.exit(1);
}
