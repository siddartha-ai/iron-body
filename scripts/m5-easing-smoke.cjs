/* eslint-disable */
// Offline runtime smoke for M5 — Interaction & Motion Polish (roadmap §M5), CHUNK 3:
// "Bespoke easing library applied consistently." (roadmap L169; architecture §3
// "one easing registry, referenced by name", §249 "no duplicated logic — one
// easing registry").
//
// Same require-hook technique as the m1–m5(ch1/ch2) smokes: transpile the real @/
// modules on the fly so we exercise the ACTUAL registry math + CSS emitter, not a
// copy. The rendered feel (Lenis scroll weight, CSS transitions, the film's dolly)
// is browser/GPU behaviour, verified interactively on the user's Mac. What is
// node-testable — and what this closes — is the CONTRACT that makes the bespoke
// easing library the SINGLE SOURCE OF TRUTH, applied consistently and drift-proof:
//   - the registry curves are well-formed: f(0)=0, f(1)=1, in-range (NO overshoot —
//     the language is weight, not bounce), monotonic, and never NaN/Infinity;
//   - the CSS string emitter (toCssCubicBezier) derives from the SAME control
//     points as the runtime EasingFn, so JS and CSS can never disagree;
//   - EVERY cubic-bezier authored anywhere in src/ + globals.css is one of the
//     registry's curves (no scattered magic bezier survives) — the founding
//     promise, now machine-enforced;
//   - the scroll curve Lenis consumes (atlasScroll) is byte-identical to the
//     pre-M5-Ch3 inline curve (locked M2 scroll pacing unchanged), and now lives
//     in the registry, referenced by lenis-config;
//   - the public API (EASINGS keys, getEasing, EasingName) is unchanged, and the
//     motion the spec did NOT ask to touch (reveal focus-pull smoothstep, the
//     Director's sampling) is preserved.

const path = require('path');
const fs = require('fs');
const Module = require('module');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const APP = path.join(ROOT, 'app');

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
// CODE, not prose — the same lesson from the M4 + M5 ch1/ch2 smokes.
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

// Recursively collect every authored .ts/.tsx under src/.
function walk(dir) {
  const found = [];
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) found.push(...walk(p));
    else if (/\.tsx?$/.test(name)) found.push(p);
  }
  return found;
}

// Canonicalize a cubic-bezier(...) literal by re-emitting its four numbers, so
// formatting differences never cause a false match/miss. Returns null if the
// string is not a fully-numeric cubic-bezier (e.g. easing.ts's `${x1}` template).
const BEZIER_RE =
  /cubic-bezier\(\s*(-?[0-9.]+)\s*,\s*(-?[0-9.]+)\s*,\s*(-?[0-9.]+)\s*,\s*(-?[0-9.]+)\s*\)/;
function canonBezier(str) {
  const m = str.match(BEZIER_RE);
  if (!m) return null;
  return `cubic-bezier(${Number(m[1])}, ${Number(m[2])}, ${Number(m[3])}, ${Number(m[4])})`;
}

// --- Imports (the real, pure easing registry — no DOM/React, safe in node) ------
const E = require('@/story/easing');
const THEME = require('@/content/theme').theme;
const LENIS = require('@/scroll/lenis-config').LENIS_OPTIONS;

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

const CUBIC_NAMES = ['atlasOut', 'atlasInOut', 'atlasSettle', 'atlasReveal', 'atlasIn'];
const EXPECTED_CSS = {
  atlasOut: 'cubic-bezier(0.16, 1, 0.3, 1)',
  atlasInOut: 'cubic-bezier(0.76, 0, 0.24, 1)',
  atlasSettle: 'cubic-bezier(0.22, 1, 0.36, 1)',
  atlasReveal: 'cubic-bezier(0.65, 0.05, 0.36, 1)',
  atlasIn: 'cubic-bezier(0.5, 0, 0.75, 0)',
};

// ─────────────── 1. The library surface exists and stays back-compatible ───────────────
console.log('The bespoke easing library exposes its stable surface (no API break):');
assert(typeof E.cubicBezier === 'function', 'cubicBezier generator is exported');
assert(typeof E.getEasing === 'function', 'getEasing resolver is exported (the Director uses it)');
assert(
  typeof E.toCssCubicBezier === 'function',
  'toCssCubicBezier CSS emitter is exported (M5 Ch3)',
);
assert(typeof E.atlasScroll === 'function', 'atlasScroll scroll curve is exported (M5 Ch3)');
assert(E.EASINGS && typeof E.EASINGS === 'object', 'EASINGS keyframe registry is exported');
assert(
  JSON.stringify(Object.keys(E.EASINGS).sort()) ===
    JSON.stringify(['atlasIn', 'atlasInOut', 'atlasOut', 'atlasReveal', 'atlasSettle', 'linear']),
  'EASINGS holds exactly the 6 pre-existing keyframe curves (none added, none removed)',
);
assert(
  !Object.prototype.hasOwnProperty.call(E.EASINGS, 'atlasScroll'),
  'atlasScroll is NOT in the keyframe map (it never brackets two world states)',
);
for (const name of CUBIC_NAMES) {
  assert(E.getEasing(name) === E.EASINGS[name], `getEasing('${name}') resolves to EASINGS.${name}`);
}

// ─────────────── 2. The registry curves are well-formed (weight, not bounce) ───────────────
console.log('\nEvery keyframe curve is well-formed — endpoints pinned, in-range, monotonic:');
for (const name of CUBIC_NAMES) {
  const f = E.EASINGS[name];
  assert(approx(f(0), 0), `${name}: f(0) = 0 (starts at rest)`);
  assert(approx(f(1), 1), `${name}: f(1) = 1 (arrives fully)`);
  let mono = true;
  let overshoot = false;
  let bad = false;
  let prev = f(0);
  for (let k = 0; k <= 100; k++) {
    const v = f(k / 100);
    if (!Number.isFinite(v)) bad = true;
    if (v < -1e-6 || v > 1 + 1e-6) overshoot = true;
    if (v < prev - 1e-6) mono = false;
    prev = v;
  }
  assert(!bad, `${name}: never returns NaN/Infinity across a 101-point sweep`);
  assert(!overshoot, `${name}: never overshoots [0,1] (no spring/bounce — none is specified)`);
  assert(mono, `${name}: is monotonic non-decreasing (a weighted move, never reverses)`);
}
// linear behaves + clamps.
assert(
  approx(E.EASINGS.linear(0), 0) &&
    approx(E.EASINGS.linear(0.5), 0.5) &&
    approx(E.EASINGS.linear(1), 1),
  'linear is identity on [0,1]',
);
assert(
  E.EASINGS.linear(-1) === 0 && E.EASINGS.linear(2) === 1,
  'linear clamps out-of-range input (no NaN, no runaway)',
);
// Out-of-range inputs are clamped for the cubic curves too (Director clamps rawT,
// but the curve must be safe regardless).
let cubicBad = false;
for (const name of CUBIC_NAMES) {
  for (const t of [-5, -0.3, 1.3, 7]) if (!Number.isFinite(E.EASINGS[name](t))) cubicBad = true;
}
assert(!cubicBad, 'the cubic curves stay finite even for out-of-range input');

// ─────────────── 3. The scroll curve is byte-identical to the pre-M5-Ch3 curve ───────────────
console.log('\nThe scroll curve moved into the registry with ZERO behaviour change:');
const scrollRef = (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t));
let scrollDrift = 0;
for (let k = 0; k <= 1000; k++) {
  const t = k / 1000;
  if (E.atlasScroll(t) !== scrollRef(t)) scrollDrift++;
}
assert(
  scrollDrift === 0,
  'atlasScroll(t) === the exact prior inline formula across a 1001-point sweep (locked M2 pacing intact)',
);
assert(E.atlasScroll(1) === 1, 'atlasScroll settles exactly at 1');
assert(approx(E.atlasScroll(0), 0.001), 'atlasScroll leaves the top with authority (f(0) ≈ 0.001)');
let scrollMono = true;
let sp = E.atlasScroll(0);
for (let k = 1; k <= 200; k++) {
  const v = E.atlasScroll(k / 200);
  if (v < sp - 1e-9) scrollMono = false;
  sp = v;
}
assert(scrollMono, 'atlasScroll is monotonic increasing (a settling dolly tail, never reverses)');

// ─────────────── 4. CSS emitter derives from the SAME control points ───────────────
console.log('\nThe CSS string emitter derives from the same control points as the runtime fn:');
for (const name of CUBIC_NAMES) {
  assert(
    E.toCssCubicBezier(name) === EXPECTED_CSS[name],
    `toCssCubicBezier('${name}') === '${EXPECTED_CSS[name]}'`,
  );
}

// The set of CSS strings the registry authorizes (the ONLY bespoke beziers allowed).
const allowedCss = new Set(CUBIC_NAMES.map((n) => E.toCssCubicBezier(n)));

// ─────────────── 5. Consistency invariant — every mirror equals the registry ───────────────
console.log(
  '\nEvery CSS mirror of the bespoke curves equals the registry (single source of truth):',
);

// (a) globals.css — the runtime `--ease-*` custom properties.
const globalsCss = fs.readFileSync(path.join(APP, 'globals.css'), 'utf8');
const grabVar = (name) => {
  const m = globalsCss.match(new RegExp('--' + name + ':\\s*(cubic-bezier\\([^;]*\\))\\s*;'));
  return m ? m[1].trim() : null;
};
assert(
  canonBezier(grabVar('ease-in-out')) === E.toCssCubicBezier('atlasInOut'),
  'globals.css --ease-in-out === registry atlasInOut',
);
assert(
  canonBezier(grabVar('ease-out')) === E.toCssCubicBezier('atlasOut'),
  'globals.css --ease-out === registry atlasOut',
);
assert(
  canonBezier(grabVar('ease-settle')) === E.toCssCubicBezier('atlasSettle'),
  'globals.css --ease-settle === registry atlasSettle',
);

// (b) theme tokens — now DERIVED from the registry (runtime equality).
assert(
  THEME.easing.inOut === E.toCssCubicBezier('atlasInOut'),
  'theme.easing.inOut derives atlasInOut',
);
assert(THEME.easing.out === E.toCssCubicBezier('atlasOut'), 'theme.easing.out derives atlasOut');
assert(
  THEME.easing.settle === E.toCssCubicBezier('atlasSettle'),
  'theme.easing.settle derives atlasSettle',
);

// (c) EVERY cubic-bezier literal authored in src/ + globals.css is a registry curve.
const files = walk(SRC).map((p) => stripComments(fs.readFileSync(p, 'utf8')));
files.push(globalsCss); // globals.css scanned raw (no TS comments to strip)
let literalCount = 0;
let orphan = null;
const globalRe = new RegExp(BEZIER_RE.source, 'g');
for (const body of files) {
  let m;
  globalRe.lastIndex = 0;
  while ((m = globalRe.exec(body))) {
    literalCount++;
    const canon = canonBezier(m[0]);
    if (!allowedCss.has(canon)) orphan = m[0];
  }
}
assert(
  literalCount >= 6,
  `found ${literalCount} authored cubic-bezier literals to check (scan is not vacuous)`,
);
assert(
  orphan === null,
  orphan
    ? `a scattered magic bezier survives: ${orphan} (not a registry curve)`
    : 'every authored cubic-bezier in src/ + globals.css is one of the registry curves (no scatter)',
);

// ─────────────── 6. Consumers are wired to the single source ───────────────
console.log('\nThe consumers reference the registry rather than re-authoring curves:');

const themeSrc = stripComments(read('content/theme.ts'));
assert(/from '@\/story\/easing'/.test(themeSrc), 'theme.ts imports from the easing registry');
assert(/toCssCubicBezier\(/.test(themeSrc), 'theme.ts builds its tokens via toCssCubicBezier');
assert(
  !BEZIER_RE.test(themeSrc),
  'theme.ts holds NO hardcoded cubic-bezier literal (its tokens are derived, not copied)',
);

const lenisSrc = stripComments(read('scroll/lenis-config.ts'));
assert(
  /import \{ atlasScroll \} from '@\/story\/easing'/.test(lenisSrc),
  'lenis-config imports atlasScroll from the registry',
);
assert(/easing: atlasScroll/.test(lenisSrc), 'lenis-config feeds Lenis the registry curve');
assert(
  !/Math\.pow\(2, -10/.test(lenisSrc),
  'lenis-config no longer defines the scroll curve inline (consolidated into the registry)',
);
assert(
  LENIS.easing === E.atlasScroll,
  'LENIS_OPTIONS.easing IS the registry atlasScroll (same reference)',
);

// ─────────────── 7. Purity of the registry + preserved (un-migrated) motion ───────────────
console.log('\nThe registry is framework-free and the un-specified motion is left untouched:');

const easingSrc = stripComments(read('story/easing.ts'));
assert(/from '@\/lib\/math'/.test(easingSrc), 'easing.ts reuses @/lib/math (no duplicate clamp)');
assert(
  !/from 'three'/.test(easingSrc) && !/from 'react'/.test(easingSrc),
  'easing.ts is framework-free (node-testable, no new dependency)',
);
assert(
  /CUBIC_POINTS\s*=/.test(easingSrc) && /bezier\(CUBIC_POINTS\./.test(easingSrc),
  'easing.ts defines each curve ONCE via CUBIC_POINTS and derives EASINGS from it',
);

// The Director still samples with the named easing (interpolation path preserved).
const directorSrc = stripComments(read('three/Director.ts'));
assert(
  /getEasing\(to\.easing\)\(rawT\)/.test(directorSrc),
  'Director still samples keyframes with the named easing (M0 interpolation preserved)',
);

// reveal.ts focus-pull is a deliberate Hermite window — NOT migrated to a bespoke
// curve (spec did not call for it; changing it would alter locked typography feel).
const revealSrc = stripComments(read('lib/reveal.ts'));
assert(
  /from '@\/lib\/math'/.test(revealSrc) && /smoothstep\(/.test(revealSrc),
  'reveal.ts keeps its smoothstep focus-pull window (intentionally not migrated)',
);
assert(
  !/getEasing|from '@\/story\/easing'/.test(revealSrc),
  'reveal.ts does NOT pull in the keyframe registry (focus-pull stays a pure Hermite window)',
);

console.log(
  '\n' +
    (failures === 0
      ? 'ALL M5 EASING SMOKE ASSERTIONS PASSED ✅'
      : failures + ' ASSERTION(S) FAILED ❌'),
);
process.exit(failures === 0 ? 0 : 1);
