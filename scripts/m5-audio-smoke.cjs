/* eslint-disable */
// Offline runtime smoke for M5 — Interaction & Motion Polish (roadmap §M5), CHUNK 4:
// "Creative-subtraction review + reactive/diegetic audio" (roadmap L167 audio
// palette; L170 justify-or-remove custom cursor / god rays / particle-dissolve /
// sparks; architecture §93 AudioSystem "reactive/diegetic cues … muted by default";
// review L74/L92 the singular concept "the site is a training session; effort earns
// the reveal").
//
// Same require-hook technique as the m1–m5(ch1/ch2/ch3) smokes: transpile the real
// @/ modules on the fly so we exercise the ACTUAL envelope math + the ACTUAL source,
// not a copy. Sound itself (the browser audio graph, the ceremony gesture, mobile
// autoplay) is verified interactively on the user's Mac. What is node-testable — and
// what this closes — are the deterministic CONTRACTS of this chunk:
//
//   PART 2 — the diegetic audio envelope:
//     - muted is silent (audioOn=false ⇒ 0, always — audio stays optional);
//     - the directed bed is BOUNDED to [0, AUDIO_BED_MAX] and AUDIO_BED_MAX equals
//       the pre-M5-Ch4 open level, so the film can never get louder than before;
//     - the resting bed (velocity 0, no authored chapter) is BYTE-IDENTICAL to the
//       previous inline formula (0.5 − 0.35·progress) — reactivity is additive, the
//       established behaviour is not regressed;
//     - effort (scroll velocity) and chapter baselines are small, additive, and
//       shaped exactly as specified;
//     - the envelope is a PURE, framework-free continuous signal (no audio node, no
//       React, no store reads, no retriggered playback) → it is smoothed by the
//       existing ramp, satisfying the "smooth the value, don't retrigger" rule.
//
//   PART 1 — creative subtraction, machine-enforced & drift-proof:
//     - the cliché effects the review names for removal (volumetric GOD RAYS, the
//       "Thanos-snap" PARTICLE-DISSOLVE, SPARKS) are ABSENT from src/ and stay
//       absent — they were never built, and this asserts none is introduced;
//     - the effects that EARN their place (bloom, DOF, vignette, grain, the lit
//       particle field, the scroll-driven Ch3 cross-dissolve, the Scene-1 reveal
//       mask, the justified cursor-light) are RETAINED;
//     - the single integration edit is wired correctly and preserves every audio
//       safety gate (muted default, gesture unlock, graceful failure).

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

function walk(dir) {
  const found = [];
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) found.push(...walk(p));
    else if (/\.(tsx?|glsl|vert|frag)$/.test(name)) found.push(p);
  }
  return found;
}

// --- Imports (the real, pure envelope — no DOM/React/three, safe in node) -------
const A = require('@/systems/audio-envelope');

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

const CHAPTERS = ['arrival', 'discipline', 'transformation', 'legacy', 'decision'];

// ─────────────── 1. The envelope module exposes its surface ───────────────
console.log('The diegetic audio envelope exposes its pure surface:');
assert(typeof A.computeAudioBedGain === 'function', 'computeAudioBedGain is exported');
assert(typeof A.baseBedGain === 'function', 'baseBedGain is exported');
assert(typeof A.effortGain === 'function', 'effortGain is exported');
assert(typeof A.chapterOffset === 'function', 'chapterOffset is exported');
assert(typeof A.AUDIO_BED_BASE_OPEN === 'number', 'AUDIO_BED_BASE_OPEN constant exported');
assert(typeof A.AUDIO_BED_RECEDE === 'number', 'AUDIO_BED_RECEDE constant exported');
assert(typeof A.AUDIO_BED_MAX === 'number', 'AUDIO_BED_MAX constant exported');
assert(typeof A.AUDIO_EFFORT_GAIN === 'number', 'AUDIO_EFFORT_GAIN constant exported');
assert(typeof A.AUDIO_VELOCITY_REF === 'number', 'AUDIO_VELOCITY_REF constant exported');
assert(
  A.CHAPTER_BED_OFFSET && typeof A.CHAPTER_BED_OFFSET === 'object',
  'CHAPTER_BED_OFFSET map exported',
);

// ─────────────── 2. Muted is silent — audio is always optional ───────────────
console.log('\nMuted is silent — the bed never leaks when audio is off:');
let leaked = false;
for (let p = 0; p <= 1.0001; p += 0.1) {
  for (const v of [-2, -0.5, 0, 0.5, 2]) {
    for (const ch of [null, ...CHAPTERS]) {
      const g = A.computeAudioBedGain({ audioOn: false, progress: p, velocity: v, chapter: ch });
      if (g !== 0) leaked = true;
    }
  }
}
assert(!leaked, 'computeAudioBedGain returns exactly 0 for every input when audioOn=false');

// ─────────────── 3. The directed bed is bounded (never louder than before) ───────────────
console.log(
  '\nThe directed bed is bounded to [0, AUDIO_BED_MAX] and never exceeds the prior loudness:',
);
assert(
  A.AUDIO_BED_MAX === A.AUDIO_BED_BASE_OPEN,
  'AUDIO_BED_MAX === AUDIO_BED_BASE_OPEN (the ceiling is the established open level — no new loudness)',
);
assert(approx(A.AUDIO_BED_BASE_OPEN, 0.5), 'the open level is 0.5 (the pre-M5-Ch4 literal)');
assert(approx(A.AUDIO_BED_RECEDE, 0.35), 'the recede amount is 0.35 (the pre-M5-Ch4 literal)');
let outOfBounds = false;
let sawUpper = false;
for (let p = 0; p <= 1.0001; p += 0.05) {
  for (const v of [-3, -1, -0.25, 0, 0.25, 1, 3]) {
    for (const ch of [null, ...CHAPTERS]) {
      const g = A.computeAudioBedGain({ audioOn: true, progress: p, velocity: v, chapter: ch });
      if (g < 0 - 1e-9 || g > A.AUDIO_BED_MAX + 1e-9) outOfBounds = true;
      if (g > A.AUDIO_BED_MAX - 1e-9) sawUpper = true;
    }
  }
}
assert(
  !outOfBounds,
  'every audioOn result stays within [0, AUDIO_BED_MAX] across a full progress×velocity×chapter grid',
);
assert(sawUpper, 'the ceiling is actually reachable (the clamp is load-bearing, not vacuous)');

// ─────────────── 4. Resting bed is byte-identical to the pre-M5-Ch4 formula ───────────────
console.log(
  '\nThe resting bed (no effort, no authored chapter) is byte-identical to the prior inline curve:',
);
const priorInline = (progress) => Math.max(0, 0.5 - 0.35 * progress); // exact pre-M5-Ch4 target
let restDrift = 0;
for (let k = 0; k <= 1000; k++) {
  const p = k / 1000;
  const g = A.computeAudioBedGain({ audioOn: true, progress: p, velocity: 0, chapter: null });
  if (!approx(g, priorInline(p))) restDrift++;
}
assert(
  restDrift === 0,
  'computeAudioBedGain(audioOn, p, v=0, chapter=null) === the exact prior 0.5−0.35·p target across a 1001-point sweep',
);
assert(
  approx(A.baseBedGain(0), 0.5),
  'baseBedGain(0) = 0.5 (loud, close heartbeat in the dark open)',
);
assert(approx(A.baseBedGain(1), 0.15), 'baseBedGain(1) = 0.15 (receded as the film opens up)');
// base is monotonic non-increasing (it only ever recedes with progress).
let baseMono = true;
let bp = A.baseBedGain(0);
for (let k = 1; k <= 200; k++) {
  const v = A.baseBedGain(k / 200);
  if (v > bp + 1e-9) baseMono = false;
  bp = v;
}
assert(
  baseMono,
  'baseBedGain is monotonic non-increasing in progress (recedes, never swells back)',
);
// progress is clamped, so out-of-range never runs away.
assert(
  approx(A.baseBedGain(-3), 0.5) && approx(A.baseBedGain(5), 0.15),
  'baseBedGain clamps out-of-range progress (safe)',
);

// ─────────────── 5. Effort term — small, additive, monotonic, symmetric, 0 at rest ───────────────
console.log(
  '\nThe effort term lifts the pulse with scroll effort — bounded, symmetric, zero at rest:',
);
assert(A.effortGain(0) === 0, 'effortGain(0) = 0 (no lift at rest — the resting bed is untouched)');
assert(
  approx(A.effortGain(A.AUDIO_VELOCITY_REF), A.AUDIO_EFFORT_GAIN),
  'effortGain saturates to AUDIO_EFFORT_GAIN at the velocity reference',
);
assert(
  approx(A.effortGain(A.AUDIO_VELOCITY_REF * 4), A.AUDIO_EFFORT_GAIN),
  'effortGain stays clamped at AUDIO_EFFORT_GAIN beyond the reference (bounded)',
);
assert(
  approx(A.effortGain(0.3), A.effortGain(-0.3)),
  'effortGain depends on |velocity| (direction-agnostic — up or down scroll is effort either way)',
);
let effMono = true;
let ep = A.effortGain(0);
for (let k = 1; k <= 200; k++) {
  const v = A.effortGain((k / 200) * A.AUDIO_VELOCITY_REF);
  if (v < ep - 1e-9) effMono = false;
  ep = v;
}
assert(effMono, 'effortGain is monotonic non-decreasing in |velocity| up to saturation');
assert(
  A.AUDIO_EFFORT_GAIN > 0 && A.AUDIO_EFFORT_GAIN <= 0.2,
  'the effort lift is small (≤0.2) — it colours the bed, never dominates it',
);

// ─────────────── 6. Chapter baselines — exact, tiny, bounded, null-safe ───────────────
console.log('\nEach chapter has the specified small baseline; null/unknown is a no-op:');
const EXPECTED_OFFSET = {
  arrival: 0.0,
  discipline: 0.02,
  transformation: 0.06,
  legacy: -0.06,
  decision: 0.04,
};
for (const ch of CHAPTERS) {
  assert(
    approx(A.chapterOffset(ch), EXPECTED_OFFSET[ch]),
    `chapterOffset('${ch}') === ${EXPECTED_OFFSET[ch]}`,
  );
  assert(
    Math.abs(A.chapterOffset(ch)) <= 0.06 + 1e-9,
    `chapterOffset('${ch}') magnitude ≤ 0.06 (a breath, not a jump)`,
  );
}
assert(
  A.chapterOffset(null) === 0,
  'chapterOffset(null) = 0 (unauthored/at-rest bed is the base only)',
);
// transformation (the effort chapter) is the most present; legacy (proof/calm) the least.
assert(
  A.chapterOffset('transformation') > A.chapterOffset('discipline') &&
    A.chapterOffset('legacy') < 0 &&
    A.chapterOffset('decision') > 0,
  'the narrative shape holds: transformation most present, legacy recedes, decision leans back in (bookends arrival)',
);
// The composed result equals base + effort + offset, then clamped.
for (const ch of [null, ...CHAPTERS]) {
  const p = 0.4,
    v = 0.25;
  const expected = Math.min(
    A.AUDIO_BED_MAX,
    Math.max(0, A.baseBedGain(p) + A.effortGain(v) + A.chapterOffset(ch)),
  );
  const got = A.computeAudioBedGain({ audioOn: true, progress: p, velocity: v, chapter: ch });
  assert(approx(got, expected), `composed gain = clamp(base+effort+offset) for chapter=${ch}`);
}

// ─────────────── 7. Never NaN / Infinity (a bad frame can't scream) ───────────────
console.log(
  '\nThe envelope is finite for hostile input (a bad signal can never produce a runaway volume):',
);
let anyBad = false;
for (const p of [NaN, Infinity, -Infinity, 0.5]) {
  for (const v of [NaN, Infinity, -Infinity, 0.2]) {
    for (const ch of [null, 'transformation', 'nope']) {
      const g = A.computeAudioBedGain({ audioOn: true, progress: p, velocity: v, chapter: ch });
      if (!Number.isFinite(g)) anyBad = true;
      if (g < 0 - 1e-9 || g > A.AUDIO_BED_MAX + 1e-9) anyBad = true;
    }
  }
}
assert(
  !anyBad,
  'computeAudioBedGain stays finite and in-bounds even for NaN/Infinity/unknown-chapter input',
);

// ─────────────── 8. Purity — the envelope is framework-free & side-effect-free ───────────────
console.log('\nThe envelope is a pure module (no audio node, no React, no store, no listener):');
const envSrc = stripComments(read('systems/audio-envelope.ts'));
assert(
  /from '@\/lib\/math'/.test(envSrc),
  'audio-envelope imports @/lib/math (reuses clamp — no duplicated helper)',
);
assert(
  !/from 'three'/.test(envSrc) && !/from 'react'/.test(envSrc) && !/@react-three/.test(envSrc),
  'audio-envelope is framework-free (no three/react/@react-three)',
);
assert(
  !/new Audio\(|AudioContext|createGain|createOscillator|new Oscillator/.test(envSrc),
  'audio-envelope creates NO audio node / oscillator (it is math only — no synthetic sound, no second engine)',
);
assert(
  !/useScrollStore|useAppStore|addEventListener|requestAnimationFrame/.test(envSrc),
  'audio-envelope reads no store and attaches no listener/rAF (a pure function of its arguments)',
);

// ─────────────── 9. The single integration edit is wired & audio-safe ───────────────
console.log('\nThe AudioSystem consumes the envelope and preserves every audio-safety gate:');
const audioSrc = stripComments(read('systems/audio-system.tsx'));
assert(
  /import \{ computeAudioBedGain \} from '@\/systems\/audio-envelope'/.test(audioSrc),
  'audio-system imports computeAudioBedGain from the envelope module',
);
assert(/computeAudioBedGain\(\{/.test(audioSrc), 'audio-system calls computeAudioBedGain(...)');
assert(
  /audioOn,/.test(audioSrc) &&
    /progress: s\.progress/.test(audioSrc) &&
    /velocity: s\.velocity/.test(audioSrc) &&
    /chapter: s\.activeChapter/.test(audioSrc),
  'audio-system feeds the envelope audioOn + progress + velocity + activeChapter (the diegetic signals)',
);
assert(
  !/0\.5 - 0\.35 \* progress/.test(audioSrc),
  'audio-system no longer holds the old inline directed formula (consolidated into the envelope)',
);
assert(
  /if \(!featureFlags\.audio \|\| typeof Audio === 'undefined'\) return;/.test(audioSrc),
  'muted-by-default / feature-flag / no-Audio guard preserved (audio stays optional)',
);
assert(
  /void el\.play\(\)\.catch\(/.test(audioSrc),
  'graceful play().catch() preserved (blocked autoplay never throws)',
);
assert(
  /el\.volume = 0;/.test(audioSrc),
  'the element is created muted (volume 0) — no autoplay surprise',
);
assert(
  (audioSrc.match(/new Audio\(/g) || []).length === 1,
  'still exactly ONE audio element (no second audio engine)',
);
assert(
  /if \(!src\) return;/.test(audioSrc),
  'missing asset URL degrades gracefully (no crash when audio unavailable)',
);
assert(
  /node\.volume \+= \(target - node\.volume\) \* 0\.06;/.test(audioSrc),
  'the existing volume RAMP is reused (smooth the value, do not retrigger playback)',
);
assert(
  !/\.play\(\)/.test(audioSrc.replace(/void el\.play\(\)\.catch\([^)]*\)/g, '')),
  'the ramp loop never calls play() (no audio event per scroll frame — only volume is nudged)',
);

// The system is mounted exactly once, in the DOM controllers (no duplicate manager).
const dom = stripComments(read('components/layout/dom-controllers.tsx'));
assert(/<AudioSystem \/>/.test(dom), 'AudioSystem is mounted in DomControllers');
assert(
  (dom.match(/<AudioSystem/g) || []).length === 1,
  'AudioSystem is mounted exactly once (no duplicate audio system)',
);

// ─────────────── 10. PART 1 — the culled clichés stay ABSENT (drift-proof subtraction) ───────────────
console.log(
  '\nCreative subtraction is machine-enforced — the named clichés were never built and stay absent:',
);
const codeFiles = walk(SRC).map((p) => ({ p, body: stripComments(fs.readFileSync(p, 'utf8')) }));
assert(
  codeFiles.length > 20,
  `scanned ${codeFiles.length} source/shader files (scan is not vacuous)`,
);

function assertAbsent(re, label) {
  const hit = codeFiles.find((f) => re.test(f.body));
  assert(
    !hit,
    hit
      ? `${label}: found in ${path.relative(SRC, hit.p)} (a culled cliché was introduced)`
      : `${label}: absent from all of src/`,
  );
}
// Volumetric god rays (review L28/L80/L108 — table-stakes/parody; "justify or remove").
assertAbsent(
  /god\s*rays?|godray|light\s*shafts?|lightshaft|sunbeam|crepuscular|volumetric\s*light/i,
  'god rays',
);
// Sparks (architecture §90 "sparks reserved/optional" — never realised).
assertAbsent(/\bsparks?\b|sparkle|ember|\bembers\b/i, 'sparks');
// The "Thanos-snap" particle-dissolve (review L31) — the DECORATIVE burst, distinct
// from the meaningful scroll-driven Ch3 cross-dissolve which is retained below.
assertAbsent(
  /thanos|disintegrat|particle\s*burst|particleburst|\bshatter\b|\bexplode\b|snap\s*dissolve/i,
  'particle-dissolve (Thanos snap)',
);

// ─────────────── 11. PART 1 — the effects that EARN their place are RETAINED ───────────────
console.log('\nThe effects that carry meaning are retained (subtraction did not gut the film):');
const post = read('three/effects/post-processing.tsx');
assert(/<Bloom\b/.test(post), 'bloom retained (light blooming in the dark — reveal-from-shadow)');
assert(
  /<DepthOfField\b/.test(post),
  'depth-of-field retained (rack focus / the headline focus-pull)',
);
assert(/<Vignette\b/.test(post), 'vignette retained (draws the eye — dark-luxury framing)');
assert(/<Noise\b/.test(post), 'film grain retained (photographic, never clinical)');
assert(
  fs.existsSync(path.join(SRC, 'three/particles/particle-system.tsx')),
  'the lit particle field is retained (the air in the room — tuned, not culled)',
);
// The meaningful reveal-from-darkness is RETAINED — but the VIDEO-ONLY hero revision
// (2026-08-24, user-directed: "VIDEO → VIDEO → VIDEO", no video→photo cross-dissolve)
// moved it from a photo-plate cross-dissolve to the video's load-gated emergence: the
// hero fades up out of black as the assets arrive (Scene-1 loader-as-intro) and the
// reveal clip itself carries the reveal from shadow. photo.blend is no longer READ here
// (the plate hero was removed), so "effort earns the reveal" now lives in the emergence
// gate + the reveal clip — the film was not gutted, the medium changed.
const photoSys = read('three/photo/photo-system.tsx');
assert(
  /emergence/.test(photoSys) && /<VideoLayer/.test(photoSys),
  'the meaningful reveal-from-black is retained — now carried by the video-only hero (load-gated emergence + the reveal clip), not gutted',
);
const frag = read('shaders/photo-layer.frag');
assert(
  /uReveal/.test(frag) && /revealMask/.test(frag),
  'the Scene-1 traveling reveal mask is retained (the goosebump reveal from darkness)',
);
// The justified cursor-light (M1 + M5 Ch1) is retained and still never hides the native cursor.
const cursor = stripComments(read('components/ui/cursor-light.tsx'));
assert(
  fs.existsSync(path.join(SRC, 'components/ui/cursor-light.tsx')),
  'cursor-light retained (roadmap L167 "refined cursor-light")',
);
assert(
  !/cursor:\s*none/.test(cursor),
  'cursor-light still never sets cursor:none (the usability inversion of the review critique holds)',
);

console.log(
  '\n' +
    (failures === 0
      ? 'ALL M5 AUDIO SMOKE ASSERTIONS PASSED ✅'
      : failures + ' ASSERTION(S) FAILED ❌'),
);
process.exit(failures === 0 ? 0 : 1);
