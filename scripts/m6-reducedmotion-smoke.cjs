/* eslint-disable */
// Offline runtime smoke for M6 — Performance, Accessibility & Cross-Device
// Hardening (roadmap §M6), CHUNK 4: REDUCED-MOTION CALM VARIANT (roadmap L192
// "reduced-motion calm variant across all chapters", L199 "reduced-motion is a
// first-class experience, not a downgrade", L81 "reduced-motion variant renders a
// calm hero"; architecture §12 + R9 "Calm variant honoring prefers-reduced-motion,
// same art direction").
//
// The reduced-motion architecture was built as a FIRST-CLASS concern from M1 and
// extended every milestone: one OS-synced store flag (useAppStore.reducedMotion,
// set by useReducedMotion) that every motion system reads, a global CSS media query
// that zeroes CSS animation/transition, near-instant scroll damping, and per-system
// calm paths (camera drift, particle drift, cursor light, parallax, focus-pull all
// rest). Chunk 4 closed the LAST gap — the hero reveal video, the one autonomous,
// continuously MOVING visual, was autoplaying and LOOPING forever regardless of the
// preference. The 2026-08-24 VIDEO-ONLY hero revision then made the calm hero even
// STRONGER: under reduced motion photo-system does NOT mount the reveal video at all
// (nothing can autoplay) and a motionless, video-derived still carries the hero. This
// smoke LOCKS the whole calm variant, updated to that stronger contract, so it can't
// silently drift.
//
// Same require-hook technique as the m1–m6-ch1/2/3 smokes: transpile the real @/
// modules on the fly so we exercise the ACTUAL pure calm-variant math and the ACTUAL
// scroll/store constants — not copies. The three.js/R3F/DOM systems (camera, video
// element, particles) need a real browser and are verified on the user's Mac; a
// static scan here pins their wiring. What IS node-testable — and what this closes —
// are the deterministic CONTRACTS of the calm variant:
//
//   - The pure reveal math collapses to a plain, scroll-tied fade under reduced
//     motion: focus-pull drops blur/scale/tracking; typography parallax is exactly
//     {0,0}. The backdrop sheen holds its matte value (no evolving gloss).
//   - The scroll calm path is a distinct, near-instant damping rate the adaptive
//     (normal) curve can never reach — so reduced motion tracks scroll 1:1.
//   - The store flag exists, defaults to false, and flips through its setter (the
//     single source every system reads).
//   - The calm hero: under reduced motion photo-system does NOT mount the reveal
//     video (it can't autoplay); a motionless video-derived still carries the hero.
//   - Drift-proof coverage: every autonomous-motion system + every chapter still
//     references the reduced-motion flag (a future milestone can't drop a system
//     from the calm variant without turning this red).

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
// CODE, not prose — the same lesson from the M4/M5/M6-ch1/2/3 smokes.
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
const readApp = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// --- Imports (the real, pure calm-variant math + the real scroll/store contracts) -
const R = require('@/lib/reveal');
const A = require('@/lib/atmosphere');
const TUNE = require('@/scroll/scroll-tuning');
const { useAppStore } = require('@/stores/app-store');

let failures = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error('  ✗ ' + msg);
    failures++;
  } else {
    console.log('  ✓ ' + msg);
  }
}

console.log('\nM6 · CHUNK 4 — reduced-motion calm variant (across all chapters)\n');

// =====================================================================
// PART 1 — the reduced-motion flag: single source of truth
// =====================================================================
console.log('PART 1 — the reduced-motion flag (one source every system reads)');

const st0 = useAppStore.getState();
assert(st0.reducedMotion === false, 'store defaults to reducedMotion=false (motion on by default)');
assert(
  typeof st0.setReducedMotion === 'function',
  'store exposes setReducedMotion (the sync point)',
);
useAppStore.getState().setReducedMotion(true);
assert(
  useAppStore.getState().reducedMotion === true,
  'setReducedMotion(true) flips the calm variant on',
);
useAppStore.getState().setReducedMotion(false);
assert(
  useAppStore.getState().reducedMotion === false,
  'setReducedMotion(false) restores motion (round-trip)',
);

// The OS→store sync hook honors the exact media query and stays live.
const urm = stripComments(read('hooks/use-reduced-motion.ts'));
assert(
  urm.includes("matchMedia('(prefers-reduced-motion: reduce)')"),
  'useReducedMotion reads the OS `prefers-reduced-motion: reduce` media query',
);
assert(
  urm.includes('setReducedMotion') && /addEventListener\(\s*'change'/.test(urm),
  'useReducedMotion writes the store and stays live (listens for preference changes)',
);

// The global CSS layer zeroes ambient CSS animation/transition for reduced motion.
const css = readApp('app/globals.css');
assert(
  /@media\s*\(prefers-reduced-motion:\s*reduce\)/.test(css),
  'globals.css has the prefers-reduced-motion media query (CSS-layer calm)',
);
assert(
  /animation-duration:\s*0\.001ms\s*!important/.test(css) &&
    /transition-duration:\s*0\.001ms\s*!important/.test(css),
  'globals.css zeroes CSS animation + transition duration under reduced motion',
);

// =====================================================================
// PART 2 — pure calm-variant math: type reveals collapse to a plain fade
// =====================================================================
console.log('\nPART 2 — pure reveal math: calm = a plain, scroll-tied fade');

// Mid-window under NORMAL motion: focus-pull genuinely animates (blur + scale +
// tracking) — so the reduced path below is a real reduction, not a no-op.
const mid = R.focusPullIn(0.5, 0, 1);
assert(
  mid.blurPx > 0 && mid.scale !== 1 && mid.letterSpacingEm > 0,
  'normal focus-pull mid-window has blur + scale + tracking',
);

// Same window under REDUCED motion: opacity still tracks scroll, everything else off.
const calm = R.focusPullIn(0.5, 0, 1, { reducedMotion: true });
assert(calm.blurPx === 0, 'reduced focus-pull: no blur (calm)');
assert(calm.letterSpacingEm === 0, 'reduced focus-pull: no letter-spacing drift (calm)');
assert(calm.scale === 1, 'reduced focus-pull: no scale (calm)');
assert(
  calm.opacity === calm.t && calm.t > 0,
  'reduced focus-pull keeps the scroll-tied fade (opacity == progress) — still readable, still authored',
);

// Endpoints are identical in both modes (only the in-between motion is removed).
const endNormal = R.focusPullIn(1, 0, 1);
const endCalm = R.focusPullIn(1, 0, 1, { reducedMotion: true });
assert(
  endNormal.opacity === 1 && endCalm.opacity === 1 && endCalm.blurPx === 0,
  'fully-resolved state matches in both modes (calm removes the journey, not the destination)',
);

// Typography parallax: exactly {0,0} under reduced motion; non-zero otherwise.
const look = { x: 0.8, y: -0.6 };
const parNormal = R.typographyParallax(look, R.TYPO_DEPTH_HEADLINE);
const parCalm = R.typographyParallax(look, R.TYPO_DEPTH_HEADLINE, { reducedMotion: true });
assert(
  parNormal.x !== 0 || parNormal.y !== 0,
  'normal typography parallax offsets the type (in-world depth)',
);
assert(
  parCalm.x === 0 && parCalm.y === 0,
  'reduced typography parallax is exactly {0,0} (type rests flat)',
);

// =====================================================================
// PART 3 — pure calm-variant math: environment holds its matte value
// =====================================================================
console.log('\nPART 3 — environment sheen holds matte under reduced motion');

const sheenBright = A.backdropSheen(1, 1);
assert(
  sheenBright < A.BACKDROP_MATTE_ROUGHNESS,
  'normal: a bright rig makes the wall glossier than matte (evolving sheen)',
);
const sheenCalm = A.backdropSheen(1, 1, { reduced: true });
assert(
  sheenCalm === A.BACKDROP_MATTE_ROUGHNESS,
  'reduced: the wall holds its matte roughness (no evolving gloss)',
);
assert(
  A.backdropSheen(0.2, 0.1, { reduced: true }) === A.backdropSheen(1, 1, { reduced: true }),
  'reduced: sheen is rig-independent (fully calm — same matte at any rig level)',
);

// =====================================================================
// PART 4 — scroll calm path: a distinct, near-instant damping rate
// =====================================================================
console.log('\nPART 4 — scroll damping: reduced motion tracks scroll 1:1');

assert(typeof TUNE.PROGRESS_DAMPING_REDUCED === 'number', 'PROGRESS_DAMPING_REDUCED is exported');
assert(
  TUNE.PROGRESS_DAMPING_REDUCED > TUNE.DAMPING_RESPONSIVE_CAP,
  'reduced damping is snappier than the responsive CEILING of the normal curve (near-instant)',
);
// The adaptive (normal) curve can never climb to the reduced rate, for any gap /
// direction — so the calm scroll is a genuinely separate, undamped-feel path.
let adaptiveNeverReachesReduced = true;
for (let gap = -1; gap <= 1.0001; gap += 0.05) {
  for (const reversing of [false, true]) {
    if (TUNE.adaptiveDamping(gap, reversing) >= TUNE.PROGRESS_DAMPING_REDUCED) {
      adaptiveNeverReachesReduced = false;
    }
  }
}
assert(
  adaptiveNeverReachesReduced,
  'the normal adaptive damping never reaches the reduced-motion rate (distinct calm path)',
);
// use-lenis disables smoothing under reduced motion (native, honest scroll).
const lenis = stripComments(read('scroll/use-lenis.ts'));
assert(
  /smoothWheel:\s*!reducedMotion/.test(lenis) && /reducedMotion\s*\?\s*0\s*:/.test(lenis),
  'use-lenis disables Lenis smoothing + zeroes duration under reduced motion',
);

// =====================================================================
// PART 5 — the calm hero: under reduced motion the reveal video is NOT
// mounted; the motionless video-derived still carries the hero (VIDEO-ONLY revision)
// =====================================================================
console.log(
  '\nPART 5 — calm hero: reduced motion shows the video-derived still, video never mounts',
);

// M6 Ch4 originally kept the reveal video "play once / hold frame" under reduced motion
// via an imperative loop flag on the element. The VIDEO-ONLY revision replaces the whole
// hero with a video + a video-derived still and makes an EVEN STRONGER calm guarantee:
// under reduced motion photo-system does not mount the video component at all (so nothing
// can autoplay), and the motionless poster still IS the hero.
const psRaw = read('three/photo/photo-system.tsx');
const ps = stripComments(psRaw);
assert(psRaw.trimStart().startsWith("'use client'"), 'photo-system is a client component');
assert(
  ps.includes("from '@/stores/app-store'") &&
    /useAppStore\(\s*\(s\)\s*=>\s*s\.reducedMotion\s*\)/.test(ps),
  'photo-system subscribes to the SAME reduced-motion flag every other system reads (no new flag/system)',
);
assert(
  /const\s+useVideo\s*=\s*!reducedMotion\s*&&/.test(ps),
  'under reduced motion the reveal video is NOT mounted (useVideo gated on !reducedMotion) — it can never autoplay',
);
assert(
  /videoOpacity\.current\s*=\s*reducedMotion\s*\?\s*0\s*:\s*emergence/.test(ps),
  'reduced-motion video opacity is also forced 0 (belt-and-braces with the unmount)',
);
assert(
  /<StillLayer/.test(ps) && /const\s+usePoster\s*=/.test(ps),
  'the video-derived still (StillLayer) mounts as the calm hero under reduced motion',
);

// The still layer is inherently calm: a plain textured plane, NO video decode and NO
// autonomous animation — its opacity just tracks emergence.
const stillRaw = read('three/photo/still-layer.tsx');
const still = stripComments(stillRaw);
assert(
  /useTexture\s*\(/.test(still) && !/useVideoTexture/.test(still),
  'StillLayer is a still image (useTexture, NOT a second video) — inherently motionless',
);

// And even under NORMAL motion the reveal plays ONCE and holds its final frame (the
// uploaded reel does not loop cleanly) — a stronger, unconditional calm than a loop flag.
const vlRaw = read('three/photo/video-layer.tsx');
const vl = stripComments(vlRaw);
assert(vlRaw.trimStart().startsWith("'use client'"), 'video-layer is a client component');
assert(/useVideoTexture\(/.test(vl), 'video-layer creates the reveal via useVideoTexture');
assert(
  /loop:\s*false/.test(vl),
  'the reveal plays ONCE (loop: false) and holds its final frame — no perpetual motion, no loop jump back to frame 0',
);

// =====================================================================
// PART 6 — drift-proof coverage: every motion system honors the calm variant
// =====================================================================
console.log('\nPART 6 — drift-proof: every autonomous-motion system + chapter is calm-aware');

// Each of these systems produces autonomous / interaction-driven MOTION and MUST
// consult the reduced-motion flag. If a future milestone adds motion to one and
// forgets the calm path, its entry here turns red. (Scroll-LINKED, directed systems
// like post-processing / world-context are intentionally absent — they follow the
// playhead, which is already calmed upstream via the damping above.)
//
// photo-system.tsx is listed because it makes a REAL calm decision now: the VIDEO-ONLY
// hero revision moved the reduced-motion guard here, gating the reveal video's MOUNT on
// the flag (video-layer.tsx itself no longer needs to know — see PART 5). That is why
// video-layer.tsx is NOT in this list: the calm decision was lifted one level up.
const MUST_HONOR = [
  ['three/camera/camera-system.tsx', 'camera breathing / drift / look'],
  ['three/particles/particle-system.tsx', 'particle drift'],
  ['three/environment/environment-system.tsx', 'evolving backdrop sheen'],
  ['three/lighting/lighting-system.tsx', 'cursor-driven key light'],
  ['three/photo/photo-layer.tsx', 'hero breath / reactive look / cursor light'],
  [
    'three/photo/photo-system.tsx',
    'the reveal video is not mounted under reduced motion (calm hero)',
  ],
  ['three/director-driver.tsx', 'scroll damping (near-instant when reduced)'],
  ['scroll/use-lenis.ts', 'Lenis smoothing'],
  ['components/ui/cursor-light.tsx', 'the cursor light trail'],
  ['components/ui/scroll-cue.tsx', 'the travelling scroll cue'],
  ['interaction/use-magnetic.ts', 'magnetic buttons'],
  ['components/hero/hero-type.tsx', 'hero headline parallax'],
];
for (const [rel, what] of MUST_HONOR) {
  const code = stripComments(read(rel));
  assert(/reducedMotion|reduced/.test(code), `${rel} honors reduced motion (${what})`);
}

// "Across all chapters" (roadmap L192): every chapter's DOM overlay is calm-aware.
const CHAPTERS = [
  'components/chapters/discipline-chapter.tsx',
  'components/chapters/transformation-chapter.tsx',
  'components/chapters/legacy-chapter.tsx',
  'components/chapters/decision-chapter.tsx',
];
for (const rel of CHAPTERS) {
  const code = stripComments(read(rel));
  assert(
    /reducedMotion/.test(code),
    `${rel} passes reducedMotion to its reveals (calm across all chapters)`,
  );
}

// The particle shader carries the single motion gate (frozen, still-lit air).
const vert = read('shaders/particles.vert');
assert(
  /uniform\s+float\s+uMotion/.test(vert),
  'particles.vert has the uMotion gate (0 under reduced motion → still, lit air)',
);

// --- Tally -----------------------------------------------------------------------
console.log('');
if (failures === 0) {
  console.log('ALL M6 CHUNK-4 REDUCED-MOTION SMOKE ASSERTIONS PASSED');
  process.exit(0);
} else {
  console.error(`${failures} assertion(s) FAILED`);
  process.exit(1);
}
