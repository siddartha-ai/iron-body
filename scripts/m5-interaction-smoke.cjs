/* eslint-disable */
// Offline runtime smoke for M5 — Interaction & Motion Polish (roadmap §M5), CHUNK 1:
// "Physical interaction + input reactivity" — magnetic buttons (metal/light response),
// refined cursor-light, coach mouse/gyro reactivity (2–3% cap, no uncanny). R7's
// mitigation is "cap at 2–3%; plane-tilt/parallax, not literal head-turn."
//
// Same require-hook technique as the m1/m2/m3/m4 smokes: transpile the real @/ modules
// on the fly so we exercise the ACTUAL interaction math, not a copy. The DOM/canvas feel
// (the rAF transforms, the shader parallax, hover/focus, gyro) is browser behaviour,
// verified interactively on the user's Mac per the chunk report's checklist. What is
// node-testable — and what this closes — is the CONTRACT that keeps the interaction
// honest and on-spec:
//   - the coach reactivity is PROVABLY within the 2–3% cap (the headline R7 risk), and
//     the cap is DERIVED from the shader constants, not asserted by hand;
//   - the magnetic pull is tiny, capped, and always TOWARD the cursor (the usability
//     inversion of the review's "magnetic buttons hurt usability" critique);
//   - the shared look→pixel mapping is correct (mouse + gyro parity via one abstraction);
//   - the three consumers reuse @/lib/math `damp` (weight/inertia, no duplicate easing),
//     attach NO second pointer listener (no second input system), honor reduced motion,
//     and the cursor-light never hides the native cursor.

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

// Strip comments (but KEEP string/template literals) so static source scans test CODE,
// not prose — the same lesson learned in the M4 chunk-7/8 smokes.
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

// --- Imports (the real, pure interaction module — no DOM/React, safe in node) --
const R = require('@/interaction/reactivity');

let failures = 0;
const assert = (cond, msg) => {
  if (!cond) {
    failures++;
    console.error('  ✗ ' + msg);
  } else {
    console.log('  ✓ ' + msg);
  }
};
const approx = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const mag = (v) => Math.hypot(v.x, v.y);

// ─────────────── 1. Coach reactivity cap — the headline R7 guarantee ───────────────
console.log('Coach reactivity is provably within the roadmap 2–3% cap (R7 "no uncanny"):');
assert(R.COACH_REACTIVITY_CAP === 0.03, 'the hard ceiling is 3% (top of the 2–3% band)');
assert(
  R.COACH_REACTIVITY_TARGET >= 0.02 && R.COACH_REACTIVITY_TARGET < R.COACH_REACTIVITY_CAP,
  'the tuned target sits inside the band with margin (≥2%, strictly < the 3% ceiling)',
);
assert(
  approx(R.COACH_LOOK_TO_DISP, R.COACH_PARALLAX_WORLD * R.COACH_DEPTH_MAX_MULT),
  'look→displacement factor mirrors the shader math (uParallax · (0.4+depthMax))',
);
assert(
  approx(
    R.COACH_MAX_LOOK,
    (R.COACH_REACTIVITY_TARGET * R.COACH_PLANE_HEIGHT) / R.COACH_LOOK_TO_DISP,
  ),
  'COACH_MAX_LOOK is DERIVED from the cap + shader constants, not a magic number',
);
assert(approx(R.COACH_MAX_LOOK, 0.7, 1e-6), 'the derived max look magnitude is 0.7');

// The binding case (all displacement on the x-axis) and the corner case.
assert(
  R.coachDisplacementFraction({ x: 1, y: 0 }) <= R.COACH_REACTIVITY_CAP + 1e-9,
  'a full pure-x look, after capping, stays ≤ the 3% cap (the binding axis)',
);
assert(
  R.coachDisplacementFraction({ x: 1, y: 1 }) <= R.COACH_REACTIVITY_CAP + 1e-9,
  'a full diagonal look (magnitude √2), after capping, stays ≤ the 3% cap',
);
assert(
  approx(R.coachDisplacementFraction({ x: 1, y: 1 }), R.COACH_REACTIVITY_TARGET, 1e-6),
  'at the extreme the coach displacement lands exactly on the tuned target (2.8%)',
);
// Proof the cap is doing real work: UNCAPPED, a magnitude-1 look exceeds the ceiling.
assert(
  R.coachDisplacementFraction({ x: 1, y: 0 }, false) > R.COACH_REACTIVITY_CAP,
  'WITHOUT the cap a magnitude-1 look would exceed 3% (≈4%) — so the cap is load-bearing',
);
assert(
  R.coachDisplacementFraction({ x: 1, y: 0 }, false) >
    R.coachDisplacementFraction({ x: 1, y: 0 }, true),
  'capping strictly reduces the extreme displacement',
);
// Exhaustive sweep across an over-range look field — never exceeds the cap.
let capBreaches = 0;
for (let x = -1.5; x <= 1.5; x += 0.1) {
  for (let y = -1.5; y <= 1.5; y += 0.1) {
    if (R.coachDisplacementFraction({ x, y }) > R.COACH_REACTIVITY_CAP + 1e-9) capBreaches++;
  }
}
assert(capBreaches === 0, 'across a 900-point look sweep the capped displacement never breaks 3%');

// ─────────────── 2. clampMagnitude / capCoachLook — direction-preserving cap ───────────────
console.log('\nThe magnitude clamp preserves small motions and direction, only trimming extremes:');
assert(
  (() => {
    const v = R.clampMagnitude({ x: 0.3, y: 0.4 }, 0.7);
    return approx(v.x, 0.3) && approx(v.y, 0.4);
  })(),
  'a vector already within the cap passes through unchanged (full 1:1 for normal motion)',
);
assert(
  approx(mag(R.clampMagnitude({ x: 3, y: 4 }, 0.7)), 0.7),
  'an over-length vector is clamped to exactly the max length',
);
assert(
  (() => {
    const v = R.clampMagnitude({ x: 0, y: 0 }, 0.7);
    return v.x === 0 && v.y === 0;
  })(),
  'the zero vector clamps to zero (no divide-by-zero / NaN)',
);
assert(
  (() => {
    const v = R.capCoachLook({ x: 1, y: 1 });
    return approx(v.x, v.y); // 45° preserved
  })(),
  'capCoachLook preserves direction when it clamps (a 45° look stays 45°)',
);
assert(
  (() => {
    const v = R.capCoachLook({ x: 0.1, y: -0.2 });
    return approx(v.x, 0.1) && approx(v.y, -0.2);
  })(),
  'capCoachLook is identity for a small look (the coach tracks normal pointer motion 1:1)',
);

// ─────────────── 3. Magnetic geometry — tiny, capped, always toward the cursor ───────────────
console.log('\nMagnetic pull is tiny, capped, and only ever pulls the button TOWARD the cursor:');
assert(
  R.MAGNETIC_MAX_PULL_PX <= 8,
  'max pull is ≤ 8px (smaller than the CTA padding → label never escapes)',
);
assert(R.MAGNETIC_MAX_PULL_PX > 0, 'max pull is positive (the effect actually exists)');
assert(
  R.MAGNETIC_RADIUS_PX > R.MAGNETIC_MAX_PULL_PX,
  'the activation radius is much larger than the pull',
);

const center = { x: 500, y: 400 };
assert(
  (() => {
    const t = R.magneticTarget({ x: 500 + R.MAGNETIC_RADIUS_PX + 5, y: 400 }, center);
    return t.x === 0 && t.y === 0;
  })(),
  'a pointer beyond the radius leaves the button at rest {0,0}',
);
assert(
  (() => {
    const t = R.magneticTarget({ x: 500, y: 400 }, center);
    return t.x === 0 && t.y === 0;
  })(),
  'a pointer exactly at the center produces no pull (no divide-by-zero)',
);
assert(
  (() => {
    const t = R.magneticTarget({ x: 560, y: 400 }, center); // 60px to the right, inside radius
    return t.x > 0 && approx(t.y, 0) && mag(t) <= R.MAGNETIC_MAX_PULL_PX + 1e-9;
  })(),
  'a pointer to the right pulls the button right, capped to the max pull',
);
assert(
  (() => {
    const near = mag(R.magneticTarget({ x: 510, y: 400 }, center)); // 10px away
    const far = mag(R.magneticTarget({ x: 610, y: 400 }, center)); // 110px away (still < radius 120)
    return near > far;
  })(),
  'a closer pointer pulls harder than a farther one (proximity-weighted)',
);
// Sweep: within the radius the pull is always ≤ max AND points toward the pointer.
let overPull = 0;
let wrongDir = 0;
for (let dx = -140; dx <= 140; dx += 7) {
  for (let dy = -140; dy <= 140; dy += 7) {
    const t = R.magneticTarget({ x: center.x + dx, y: center.y + dy }, center);
    if (mag(t) > R.MAGNETIC_MAX_PULL_PX + 1e-9) overPull++;
    // Target must have a non-negative projection onto the pointer direction.
    if (t.x * dx + t.y * dy < -1e-9) wrongDir++;
  }
}
assert(overPull === 0, 'across an 841-point pointer sweep the pull never exceeds the max');
assert(
  wrongDir === 0,
  'across the sweep the pull never points AWAY from the pointer (Fitts-law aid, never escape)',
);

// ─────────────── 4. Shared look → viewport-pixel mapping (mouse + gyro parity) ───────────────
console.log('\nThe shared look→pixel mapping is correct (one abstraction serves mouse AND gyro):');
assert(
  (() => {
    const p = R.lookToViewportPx({ x: 0, y: 0 }, 1000, 800);
    return approx(p.x, 500) && approx(p.y, 400);
  })(),
  'a centered look maps to the viewport center',
);
assert(
  (() => {
    const p = R.lookToViewportPx({ x: 1, y: 1 }, 1000, 800);
    return approx(p.x, 1000) && approx(p.y, 0);
  })(),
  'look (1,1) maps to the top-right (y is up in the look space, down in pixels)',
);
assert(
  (() => {
    const p = R.lookToViewportPx({ x: -1, y: -1 }, 1000, 800);
    return approx(p.x, 0) && approx(p.y, 800);
  })(),
  'look (-1,-1) maps to the bottom-left',
);

// ─────────────── 5. Architecture constraints (comment-stripped static scans) ───────────────
console.log('\nThe consumers reuse the shared abstractions and honor the constraints:');

const magSrc = stripComments(read('interaction/use-magnetic.ts'));
assert(
  /from '@\/lib\/math'/.test(magSrc) && /\bdamp\b/.test(magSrc),
  'use-magnetic reuses @/lib/math `damp` (weight/inertia, no duplicate easing)',
);
assert(
  /from '@\/interaction\/reactivity'/.test(magSrc),
  'use-magnetic uses the shared pure reactivity math',
);
assert(
  /useInputStore/.test(magSrc),
  'use-magnetic reads the EXISTING input abstraction (the shared look store)',
);
assert(
  !/addEventListener\(\s*['"]pointermove/.test(magSrc),
  'use-magnetic attaches NO pointermove listener (no second input system)',
);
assert(/reducedMotion/.test(magSrc), 'use-magnetic honors reduced motion');
assert(
  /pointerActive/.test(magSrc),
  'use-magnetic is pointer-only (gated on pointerActive → off on touch)',
);

const clSrc = stripComments(read('components/ui/cursor-light.tsx'));
assert(
  /from '@\/lib\/math'/.test(clSrc) && /\bdamp\(/.test(clSrc),
  'cursor-light now eases with `damp` (the carried light has weight)',
);
assert(/reducedMotion/.test(clSrc), 'cursor-light stays off under reduced motion');
assert(
  /pointerActive/.test(clSrc),
  'cursor-light stays off without an active pointer (touch has none)',
);
assert(
  !/cursor\s*:\s*['"]?none/.test(clSrc),
  'cursor-light never hides the native cursor (survives the "custom cursor hurts usability" critique)',
);
assert(
  /\.style\.transform/.test(clSrc),
  'cursor-light writes straight to the ref transform (off the render path)',
);

const plSrc = stripComments(read('three/photo/photo-layer.tsx'));
assert(
  /from '@\/interaction\/reactivity'/.test(plSrc),
  'photo-layer imports the shared reactivity math',
);
assert(
  /capCoachLook/.test(plSrc),
  'photo-layer caps the coach look (the 2–3% guarantee at the point of use)',
);
assert(
  /COACH_LOOK_LAMBDA/.test(plSrc) && /\bdamp\(/.test(plSrc),
  'photo-layer eases the coach look with `damp` (weight; he notices, never snaps)',
);
assert(
  /reactiveLook/.test(plSrc),
  'photo-layer feeds the WEIGHTED reactive look to the shader, not the raw pointer',
);
assert(
  /\breduced\b/.test(plSrc),
  'photo-layer still zeroes the reaction under reduced motion (calm variant unchanged)',
);

const ctaSrc = stripComments(read('components/ui/conversion-cta.tsx'));
assert(
  /useMagnetic/.test(ctaSrc) && /ref=\{magnetRef\}/.test(ctaSrc),
  'the primary Begin CTA is magnetized via the shared hook',
);
assert(
  /atlas:begin/.test(ctaSrc),
  "the Begin CTA's existing action (atlas:begin) is intact — magnetism is additive",
);

console.log(
  '\n' +
    (failures === 0
      ? 'ALL M5 INTERACTION SMOKE ASSERTIONS PASSED ✅'
      : failures + ' ASSERTION(S) FAILED ❌'),
);
process.exit(failures === 0 ? 0 : 1);
