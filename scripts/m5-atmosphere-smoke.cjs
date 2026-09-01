/* eslint-disable */
// Offline runtime smoke for M5 — Interaction & Motion Polish (roadmap §M5), CHUNK 2:
// "In-world typography polish (parallax, focus-pull), particle systems tuned + lit,
// micro-details (dust-with-camera, evolving reflections)."
//
// Same require-hook technique as the m1–m5(chunk1) smokes: transpile the real @/ modules
// on the fly so we exercise the ACTUAL atmosphere/typography math, not a copy. The
// canvas/DOM feel (the rAF transforms, the GLSL drift, the material sheen) is browser +
// GPU behaviour, verified interactively on the user's Mac per the chunk report's checklist.
// What is node-testable — and what this closes — is the CONTRACT that keeps the polish
// honest, bounded, and on-spec:
//   - the in-world type parallax is a tiny, hard-CAPPED offset, direction-correct,
//     depth-scaled, and EXACTLY zero under reduced motion (calm variant == pre-M5 type);
//   - the dust-with-camera shift is bounded per axis, direction-preserving, and zero when
//     the camera is at rest (no fling on a fast scrub — the anti-"whoosh" clamp);
//   - the evolving backdrop sheen is bounded within [min, matte], never a mirror,
//     monotonic in the rig, key-led, and holds matte under reduced motion (== today);
//   - the consumers wire the shared pure helpers, read the EXISTING world/input/app stores,
//     add NO second pointer/scroll/orientation listener (no second input system), gate on
//     reduced motion, and the shaders carry the single uMotion gate + rim/camera uniforms.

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
// not prose — the same lesson learned in the M4 chunk-7/8 + M5 chunk-1 smokes.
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

// --- Imports (the real, pure atmosphere + reveal math — no DOM/React, safe in node) --
const A = require('@/lib/atmosphere');
const RV = require('@/lib/reveal');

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

// ─────────────── 1. In-world typography parallax — tiny, capped, depth-scaled ───────────────
console.log('In-world typography parallax is a tiny, hard-capped, depth-scaled offset:');
assert(RV.TYPO_PARALLAX_MAX_PX === 10, 'the peak offset is 10px (smaller than a line of leading)');
assert(RV.TYPO_DEPTH_HEADLINE === 1, 'the headline plane is the deepest (depth 1)');
assert(
  RV.TYPO_DEPTH_SUB > 0 && RV.TYPO_DEPTH_SUB < RV.TYPO_DEPTH_HEADLINE,
  'the sub-line plane is shallower than the headline (they separate in depth)',
);
assert(
  RV.TYPO_DEPTH_CHAPTER > RV.TYPO_DEPTH_SUB && RV.TYPO_DEPTH_CHAPTER < RV.TYPO_DEPTH_HEADLINE,
  'the chapter band sits between the sub and headline depths',
);
assert(
  (() => {
    const p = RV.typographyParallax({ x: 1, y: 1 }, 1, { reducedMotion: true });
    return p.x === 0 && p.y === 0;
  })(),
  'reduced motion → offset is EXACTLY {0,0} (calm variant is byte-identical to pre-M5)',
);
assert(
  (() => {
    const p = RV.typographyParallax({ x: 0, y: 0 }, 1);
    return p.x === 0 && p.y === 0;
  })(),
  'a centered look → no offset (type rests in place)',
);
assert(
  (() => {
    const p = RV.typographyParallax({ x: 0.2, y: 0 }, 1);
    return approx(p.x, 2) && approx(p.y, 0);
  })(),
  'a sub-cap look passes through un-clamped: look.x·depth·max = 0.2·1·10 = 2px',
);
assert(
  RV.typographyParallax({ x: 0.5, y: 0 }, 1).x > 0,
  'a look to the right offsets the type to the right (moves WITH the pointer, x)',
);
assert(
  RV.typographyParallax({ x: 0, y: 0.5 }, 1).y < 0,
  'a look UP (look.y>0) offsets the type up in screen px (y is inverted) ',
);
assert(
  (() => {
    const head = mag(RV.typographyParallax({ x: 0.3, y: 0.2 }, RV.TYPO_DEPTH_HEADLINE));
    const sub = mag(RV.typographyParallax({ x: 0.3, y: 0.2 }, RV.TYPO_DEPTH_SUB));
    return approx(sub, head * RV.TYPO_DEPTH_SUB, 1e-6);
  })(),
  'depth scales the offset linearly (sub magnitude = headline magnitude · sub-depth)',
);
assert(
  approx(mag(RV.typographyParallax({ x: 1, y: 1 }, 1)), RV.TYPO_PARALLAX_MAX_PX, 1e-6),
  'a corner look clamps the MAGNITUDE to exactly the 10px ceiling',
);
assert(
  (() => {
    const p = RV.typographyParallax({ x: 1, y: 1 }, 1);
    return approx(p.x, -p.y, 1e-9) && p.x > 0; // 45° preserved, x right / y up
  })(),
  'direction is preserved when clamped (a 45° corner look stays 45°)',
);
// Exhaustive sweep over an over-range look field at full depth — magnitude never exceeds max.
let typoBreaches = 0;
for (let x = -1.5; x <= 1.5; x += 0.1) {
  for (let y = -1.5; y <= 1.5; y += 0.1) {
    if (mag(RV.typographyParallax({ x, y }, 1)) > RV.TYPO_PARALLAX_MAX_PX + 1e-9) typoBreaches++;
  }
}
assert(typoBreaches === 0, 'across a 900-point look sweep the type offset never breaks 10px');

// ─────────────── 2. Dust-with-camera — bounded, direction-preserving, zero at rest ───────────────
console.log(
  '\nThe dust-with-camera shift is bounded per axis and zero when the camera is at rest:',
);
assert(A.DUST_CAMERA_GAIN === 2.5, 'the camera-delta gain is 2.5');
assert(A.DUST_CAMERA_MAX === 0.08, 'the per-axis anti-fling clamp is 0.08 world units');
assert(
  (() => {
    const s = A.cameraDustShift({ x: 0, y: 0, z: 0 });
    return s.x === 0 && s.y === 0 && s.z === 0;
  })(),
  'a still camera (zero delta) → zero shift (dust reacts ONLY while the camera moves)',
);
assert(
  (() => {
    const s = A.cameraDustShift({ x: 0.01, y: -0.02, z: 0.005 });
    return approx(s.x, 0.025) && approx(s.y, -0.05) && approx(s.z, 0.0125);
  })(),
  'a small delta scales 1:1 by the gain and stays sub-cap (0.01·2.5 = 0.025, etc.)',
);
assert(
  (() => {
    const s = A.cameraDustShift({ x: 1, y: 1, z: 1 });
    return approx(s.x, 0.08) && approx(s.y, 0.08) && approx(s.z, 0.08);
  })(),
  'a large positive delta clamps every axis to +0.08 (the anti-fling ceiling)',
);
assert(
  (() => {
    const s = A.cameraDustShift({ x: -1, y: -1, z: -1 });
    return approx(s.x, -0.08) && approx(s.y, -0.08) && approx(s.z, -0.08);
  })(),
  'a large negative delta clamps every axis to -0.08 (direction preserved per axis)',
);
// Exhaustive 3D sweep over an over-range camera delta — no axis ever exceeds the clamp.
let dustBreaches = 0;
for (let x = -1; x <= 1; x += 0.25) {
  for (let y = -1; y <= 1; y += 0.25) {
    for (let z = -1; z <= 1; z += 0.25) {
      const s = A.cameraDustShift({ x, y, z });
      if (
        Math.abs(s.x) > A.DUST_CAMERA_MAX + 1e-9 ||
        Math.abs(s.y) > A.DUST_CAMERA_MAX + 1e-9 ||
        Math.abs(s.z) > A.DUST_CAMERA_MAX + 1e-9
      )
        dustBreaches++;
    }
  }
}
assert(dustBreaches === 0, 'across a 729-point 3D delta sweep no axis ever breaks ±0.08');

// ─────────────── 3. Evolving reflections — bounded, monotonic, key-led, never a mirror ───────────────
console.log('\nThe evolving backdrop sheen is bounded, monotonic in the rig, and never a mirror:');
assert(A.BACKDROP_MATTE_ROUGHNESS === 0.95, 'the resting roughness is 0.95 (matte, == pre-M5)');
assert(
  A.BACKDROP_MIN_ROUGHNESS === 0.62 && A.BACKDROP_MIN_ROUGHNESS < A.BACKDROP_MATTE_ROUGHNESS,
  'the glossiest allowed roughness is 0.62 — well away from a 0 mirror',
);
assert(
  approx(A.backdropSheen(1, 1, { reduced: true }), A.BACKDROP_MATTE_ROUGHNESS),
  'reduced motion holds the matte value regardless of rig (no evolving sheen)',
);
assert(
  approx(A.backdropSheen(0, 0), A.BACKDROP_MATTE_ROUGHNESS),
  'a dark rig leaves the wall matte (the black open looks exactly as before)',
);
assert(
  approx(A.backdropSheen(1, 1), A.BACKDROP_MIN_ROUGHNESS),
  'a full rig reaches the glossiest bound (0.62), never past it',
);
assert(
  A.backdropSheen(1, 0) < A.backdropSheen(0, 1),
  'the key leads: unit key gives more gloss (lower roughness) than unit rim',
);
assert(
  approx(A.backdropSheen(5, 5), A.BACKDROP_MIN_ROUGHNESS),
  'an over-range rig is clamped — the wall can never exceed the gloss ceiling (no mirror)',
);
// Bounds + monotonicity sweep: rising rig intensity never raises roughness, always in-band.
let sheenOut = 0;
let sheenNonMono = 0;
let prev = A.backdropSheen(0, 0);
for (let k = 0; k <= 20; k++) {
  const t = k / 20;
  const r = A.backdropSheen(t, t);
  if (r < A.BACKDROP_MIN_ROUGHNESS - 1e-9 || r > A.BACKDROP_MATTE_ROUGHNESS + 1e-9) sheenOut++;
  if (r > prev + 1e-9) sheenNonMono++;
  prev = r;
}
assert(sheenOut === 0, 'across a rig sweep the roughness stays within [0.62, 0.95]');
assert(
  sheenNonMono === 0,
  'across a rig sweep a brighter rig never makes the wall rougher (monotonic)',
);

// ─────────────── 4. Purity + wiring constraints (comment-stripped static scans) ───────────────
console.log('\nThe atmosphere math is pure and the consumers wire it correctly:');

const atmoSrc = stripComments(read('lib/atmosphere.ts'));
assert(
  /from '@\/lib\/math'/.test(atmoSrc),
  'atmosphere reuses @/lib/math (no duplicate clamp/lerp)',
);
assert(
  !/from 'three'/.test(atmoSrc) && !/from 'react'/.test(atmoSrc) && !/@react-three/.test(atmoSrc),
  'atmosphere is framework-free (no three / react import → node-testable, no new dependency)',
);

// particles.vert — the single uMotion gate + rim/camera uniforms (raw GLSL text).
const vertSrc = read('shaders/particles.vert');
assert(/uniform vec3\s+uCameraShift;/.test(vertSrc), 'particles.vert declares uCameraShift');
assert(/uniform float\s+uMotion;/.test(vertSrc), 'particles.vert declares the uMotion gate');
assert(/float m = uMotion;/.test(vertSrc), 'particles.vert reads the single motion gate into m');
assert(
  /\* amp \* m/.test(vertSrc) && /\* \(0\.5 \+ aSeed\) \* m/.test(vertSrc),
  'the existing drift + look terms are gated by m (m=1 keeps non-reduced motion identical)',
);
assert(
  /uCameraShift\.x \* \(0\.5 \+ aSeed\) \* m/.test(vertSrc) &&
    /uCameraShift\.z \* \(0\.5 \+ aSeed\) \* m/.test(vertSrc),
  'particles.vert applies the camera-shift parallax on all 3 axes, also gated by m',
);

// particles.frag — lit by the whole rig (key + rim).
const fragSrc = read('shaders/particles.frag');
assert(/uniform vec3\s+uRimColor;/.test(fragSrc), 'particles.frag declares uRimColor');
assert(
  /mix\(uKeyColor, uRimColor/.test(fragSrc),
  'particles.frag mixes key→rim per mote (lit by the whole rig, not the key alone)',
);

// materials/index.ts — the particle material exposes the three new uniforms.
const matSrc = stripComments(read('three/materials/index.ts'));
assert(/uCameraShift:/.test(matSrc), 'the particle material declares the uCameraShift uniform');
assert(/uRimColor:/.test(matSrc), 'the particle material declares the uRimColor uniform');
assert(
  /uMotion: \{ value: 1 \}/.test(matSrc),
  'the particle material defaults uMotion to 1 (full motion until reduced motion sets 0)',
);

// particle-system.tsx — feeds camera delta + rim + reduced gate, no new input system.
const psSrc = stripComments(read('three/particles/particle-system.tsx'));
assert(
  /from '@\/lib\/atmosphere'/.test(psSrc) && /cameraDustShift/.test(psSrc),
  'particle-system uses the shared cameraDustShift helper (bounds live in the pure module)',
);
assert(/useThree\(\(s\) => s\.camera\)/.test(psSrc), 'particle-system reads the camera');
assert(
  /prevCam/.test(psSrc),
  'particle-system tracks the previous camera position (per-frame delta)',
);
assert(
  /uCameraShift!?\.value\.set/.test(psSrc),
  'particle-system feeds the bounded shift into uCameraShift',
);
assert(
  /useAppStore/.test(psSrc) && /reducedMotion/.test(psSrc) && /reduced \? 0 : 1/.test(psSrc),
  'particle-system drives uMotion from reduced motion (0 freezes all mote motion)',
);
assert(
  /lighting\.rim\.color/.test(psSrc) && /uRimColor!?\.value\.set/.test(psSrc),
  'particle-system feeds the rig rim colour into uRimColor',
);
assert(
  /useInputStore\.getState\(\)\.look/.test(psSrc),
  'particle-system reads the EXISTING shared look store (no new input system)',
);
assert(
  !/addEventListener\(\s*['"](pointermove|scroll|deviceorientation)/.test(psSrc),
  'particle-system attaches NO new pointer/scroll/orientation listener',
);

// environment-system.tsx — asset-free evolving sheen driven by the rig.
const esSrc = stripComments(read('three/environment/environment-system.tsx'));
assert(
  /from '@\/lib\/atmosphere'/.test(esSrc) && /backdropSheen\(/.test(esSrc),
  'environment-system uses the shared backdropSheen helper',
);
assert(
  /\.roughness = backdropSheen\(/.test(esSrc),
  'environment-system drives the backdrop roughness from the sheen (no new mesh/asset)',
);
assert(
  /lighting\.key\.intensity/.test(esSrc) && /lighting\.rim\.intensity/.test(esSrc),
  'the sheen tracks the EXISTING directed rig (key + rim intensity)',
);
assert(
  /useAppStore/.test(esSrc) && /reducedMotion/.test(esSrc) && /\{ reduced \}/.test(esSrc),
  'environment-system holds matte under reduced motion',
);
assert(
  !/new FogExp2\(/.test(esSrc) === false,
  'environment-system still owns the existing fog (sheen is additive, not a rewrite)',
);

// hero-type.tsx — headline + sub parallax, reusing the shared look store.
const htSrc = stripComments(read('components/hero/hero-type.tsx'));
assert(
  /from '@\/lib\/reveal'/.test(htSrc) &&
    /typographyParallax/.test(htSrc) &&
    /TYPO_DEPTH_HEADLINE/.test(htSrc) &&
    /TYPO_DEPTH_SUB/.test(htSrc),
  'hero-type imports the shared parallax helper + headline/sub depths',
);
assert(
  /useInputStore\.getState\(\)\.look/.test(htSrc),
  'hero-type reads the EXISTING shared look store (no new input system)',
);
assert(
  /translate3d\(/.test(htSrc),
  'hero-type composes a translate3d parallax with the focus-pull scale',
);
assert(
  !/addEventListener\(\s*['"](pointermove|scroll|deviceorientation)/.test(htSrc),
  'hero-type attaches NO new pointer/scroll/orientation listener',
);

// The four chapter overlays — one shared band parallax each, reduced-safe, no new listeners.
console.log('\nEach chapter overlay parallaxes its title band as one plane via the shared helper:');
const chapters = [
  'discipline-chapter.tsx',
  'transformation-chapter.tsx',
  'legacy-chapter.tsx',
  'decision-chapter.tsx',
];
for (const file of chapters) {
  const src = stripComments(read('components/chapters/' + file));
  const name = file.replace('-chapter.tsx', '');
  assert(
    /typographyParallax/.test(src) && /TYPO_DEPTH_CHAPTER/.test(src),
    `${name}: uses the shared typographyParallax at the chapter-band depth`,
  );
  assert(
    /useInputStore/.test(src),
    `${name}: reads the EXISTING shared look store (no new input system)`,
  );
  assert(/translate3d\(/.test(src), `${name}: applies a translate3d band offset`);
  assert(
    /'opacity, transform'/.test(src),
    `${name}: promotes the section to its own layer (willChange includes transform)`,
  );
  assert(
    /reducedMotion/.test(src),
    `${name}: threads reduced motion into the parallax (zeroed when calm)`,
  );
  assert(
    !/addEventListener\(\s*['"](pointermove|scroll|deviceorientation)/.test(src),
    `${name}: attaches NO new pointer/scroll/orientation listener`,
  );
}

console.log(
  '\n' +
    (failures === 0
      ? 'ALL M5 ATMOSPHERE SMOKE ASSERTIONS PASSED ✅'
      : failures + ' ASSERTION(S) FAILED ❌'),
);
process.exit(failures === 0 ? 0 : 1);
