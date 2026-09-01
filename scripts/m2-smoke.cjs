/* eslint-disable */
// Offline runtime smoke for the M2 narrative spine, transitions, goal variants,
// wayfinding math, and scroll tuning. Same technique as m1-smoke.cjs: use the
// installed `typescript` compiler as an on-the-fly require hook so we can import
// the real @/ modules with no Next/SWC/bundler. The whole story/ + scroll-tuning
// graph is pure logic (no three/react), so this exercises the ACTUAL sampling,
// composition, and grading code paths — not a reimplementation.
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
    },
    fileName: filename,
  });
  module._compile(out.outputText, filename);
}
require.extensions['.ts'] = compileTs;
require.extensions['.tsx'] = compileTs;

// --- Imports (the real modules) --------------------------------------------
const { Director } = require('@/three/Director');
const { storyboard } = require('@/story/storyboard');
const {
  SPINE_STORYBOARD,
  buildStoryboard,
  CHAPTER_SEQUENCE,
  INTERNAL_BOUNDARIES,
  progressForChapter,
} = require('@/story/compose');
const { COACHING_GOALS } = require('@/story/goals');
const { adaptiveDamping } = require('@/scroll/scroll-tuning');

let failures = 0;
const assert = (cond, msg) => {
  if (!cond) {
    failures++;
    console.error('  ✗ ' + msg);
  } else {
    console.log('  ✓ ' + msg);
  }
};

// Flatten a WorldState into a fixed-order numeric vector for diffing.
function flatten(w) {
  return [
    w.camera.position.x,
    w.camera.position.y,
    w.camera.position.z,
    w.camera.lookAt.x,
    w.camera.lookAt.y,
    w.camera.lookAt.z,
    w.camera.fov,
    w.lighting.key.color[0],
    w.lighting.key.color[1],
    w.lighting.key.color[2],
    w.lighting.key.intensity,
    w.lighting.rim.color[0],
    w.lighting.rim.color[1],
    w.lighting.rim.color[2],
    w.lighting.rim.intensity,
    w.lighting.fill.color[0],
    w.lighting.fill.color[1],
    w.lighting.fill.color[2],
    w.lighting.fill.intensity,
    w.fog.color[0],
    w.fog.color[1],
    w.fog.color[2],
    w.fog.density,
    w.dof.focusDistance,
    w.dof.aperture,
    w.particles.emission,
    w.particles.drift,
    w.photo.blend,
    w.photo.revealMask,
    w.post.bloom,
    w.post.vignette,
    w.post.grain,
  ];
}
function maxAbsDiff(a, b) {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
}
function allFinite(w) {
  return flatten(w).every((n) => Number.isFinite(n));
}

const ORDER = ['arrival', 'discipline', 'transformation', 'legacy', 'decision'];

// --- 1. Full five-chapter timeline -----------------------------------------
console.log('Full storyboard timeline (five chapter ranges):');
assert(storyboard.chapters.length === 5, 'exactly five chapters are composed');
assert(
  storyboard.chapters.map((c) => c.id).join(',') === ORDER.join(','),
  'chapters are in scroll order: ' + ORDER.join(' → '),
);
const first = storyboard.chapters[0];
const last = storyboard.chapters[storyboard.chapters.length - 1];
assert(first.range[0] === 0, 'timeline starts at 0');
assert(last.range[1] === 1, 'timeline ends at 1');
let contiguous = true;
for (let i = 1; i < storyboard.chapters.length; i++) {
  if (Math.abs(storyboard.chapters[i].range[0] - storyboard.chapters[i - 1].range[1]) > 1e-9) {
    contiguous = false;
  }
}
assert(contiguous, 'ranges are contiguous — no gaps and no overlaps cover [0,1]');
assert(
  INTERNAL_BOUNDARIES.length === 4 &&
    INTERNAL_BOUNDARIES.join(',') === [0.2, 0.42, 0.66, 0.85].join(','),
  'four internal boundaries at [0.2, 0.42, 0.66, 0.85]',
);
assert(
  storyboard.chapters.every((c) => c.keyframes.length >= 2),
  'every chapter authors at least two keyframes (a segment to interpolate)',
);
assert(
  storyboard.chapters.every((c) => {
    const ats = c.keyframes.map((k) => k.at);
    return (
      ats[0] === 0 && ats[ats.length - 1] === 1 && ats.every((a, i) => i === 0 || a > ats[i - 1])
    );
  }),
  'every chapter spans local at:0 → at:1 with strictly increasing keyframes',
);

// --- 2. Invisible transitions: C0 continuity at every internal seam --------
console.log('\nInvisible transitions (C0 continuity across every chapter seam):');
const dir = new Director(storyboard);
const DELTA = 1e-5;
const SEAM_EPS = 1e-3;
let seamOk = true;
let worstSeam = 0;
for (const b of INTERNAL_BOUNDARIES) {
  const below = dir.sample(b - DELTA); // earlier chapter, local ≈ 1
  const above = dir.sample(b + DELTA); // next chapter, local ≈ 0
  const d = maxAbsDiff(flatten(below), flatten(above));
  worstSeam = Math.max(worstSeam, d);
  if (d > SEAM_EPS) seamOk = false;
  assert(
    below.photo.activeLayerId === above.photo.activeLayerId,
    `photo layer is continuous across seam @${b}`,
  );
}
assert(
  seamOk,
  `world state matches across all seams (worst Δ=${worstSeam.toExponential(2)} < ${SEAM_EPS}) — no visible cut`,
);

// --- 3. Director samples across the WHOLE journey (no throw, all finite) ----
console.log('\nDirector.sample() across the full journey:');
let sweepOk = true;
for (let g = 0; g <= 1.00001; g += 0.02) {
  const p = Math.min(1, g);
  let w;
  try {
    w = dir.sample(p);
  } catch (e) {
    sweepOk = false;
    assert(false, 'sample(' + p.toFixed(2) + ') threw: ' + e.message);
    break;
  }
  if (!allFinite(w)) {
    sweepOk = false;
    assert(false, 'sample(' + p.toFixed(2) + ') produced a non-finite value');
    break;
  }
}
assert(sweepOk, 'sampling every 0.02 across [0,1] never throws and stays finite');

// --- 4. Wayfinding: chapter-jump targets land INSIDE the right chapter ------
console.log('\nWayfinding navigation (progressForChapter → resolves to that chapter):');
for (const id of ORDER) {
  const p = progressForChapter(id);
  assert(dir.resolve(p).id === id, `jump to '${id}' (p=${p}) resolves inside '${id}'`);
}

// --- 5. Arrival spine preserved (M1 lock intact) ---------------------------
console.log('\nArrival spine preserved (M1 remains intact):');
const arrival = storyboard.chapters[0];
assert(arrival.id === 'arrival', "first chapter is still 'arrival'");
assert(
  arrival.range[0] === 0 && arrival.range[1] === 0.2,
  'arrival now occupies [0, 0.2] of the timeline',
);
assert(arrival.keyframes.length === 7, 'arrival still has its seven authored scenes');
assert(
  arrival.keyframes.every((k) => k.photo.activeLayerId === 'coach-hero'),
  'all arrival scenes target coach-hero',
);
assert(
  arrival.keyframes[0].photo.blend <= 0.001,
  'arrival opens on the pre-rendered video (blend ≈ 0)',
);
assert(
  arrival.keyframes[6].photo.blend >= 0.999,
  'arrival ends on the live 2.5D layer (blend ≈ 1)',
);
// Reveal still progresses monotonically within the arrival's global sub-range.
let revealMono = true;
let lastReveal = -1;
for (let g = 0; g <= 0.2 + 1e-9; g += 0.01) {
  const rm = dir.sample(Math.min(0.2, g)).photo.revealMask;
  if (rm < lastReveal - 1e-6) revealMono = false;
  lastReveal = rm;
}
assert(
  revealMono,
  'arrival revealMask never regresses across [0, 0.2] (progressive reveal preserved)',
);

// --- 6. Goal-conditioned variants ------------------------------------------
console.log('\nGoal-conditioned variants (shared spine, four moods):');
assert(
  buildStoryboard(null) === SPINE_STORYBOARD,
  'buildStoryboard(null) is the identity (neutral shared spine)',
);

const neutralDir = new Director(SPINE_STORYBOARD);
const samplePts = [0.05, 0.1, 0.2, 0.3, 0.42, 0.55, 0.66, 0.75, 0.85, 0.95];
const neutralVecs = samplePts.map((p) => flatten(neutralDir.sample(p)));

function goalMaxDiff(goal) {
  const gDir = new Director(buildStoryboard(goal));
  let m = 0;
  samplePts.forEach((p, i) => {
    m = Math.max(m, maxAbsDiff(flatten(gDir.sample(p)), neutralVecs[i]));
  });
  return m;
}

const diffs = {};
for (const g of COACHING_GOALS) diffs[g] = goalMaxDiff(g);

// recomp is the near-neutral baseline by design.
assert(
  diffs['recomp'] <= 0.02,
  `recomp is near-neutral (max Δ=${diffs['recomp'].toFixed(4)} ≤ 0.02)`,
);
// the other three demonstrably reshape the journey.
for (const g of ['fat-loss', 'muscle', 'prep']) {
  assert(
    diffs[g] > 0.02,
    `'${g}' demonstrably re-grades the film (max Δ=${diffs[g].toFixed(3)} > 0.02)`,
  );
}
// distinct moods, not the same grade twice.
const muscleDir = new Director(buildStoryboard('muscle'));
const prepDir = new Director(buildStoryboard('prep'));
let muscleVsPrep = 0;
samplePts.forEach((p) => {
  muscleVsPrep = Math.max(
    muscleVsPrep,
    maxAbsDiff(flatten(muscleDir.sample(p)), flatten(prepDir.sample(p))),
  );
});
assert(
  muscleVsPrep > 0.02,
  `'muscle' and 'prep' are distinct moods (max Δ=${muscleVsPrep.toFixed(3)} > 0.02)`,
);

// Continuity must survive grading: every goal keeps every seam invisible.
let gradedSeamsOk = true;
let worstGradedSeam = 0;
for (const g of COACHING_GOALS) {
  const gDir = new Director(buildStoryboard(g));
  for (const b of INTERNAL_BOUNDARIES) {
    const d = maxAbsDiff(flatten(gDir.sample(b - DELTA)), flatten(gDir.sample(b + DELTA)));
    worstGradedSeam = Math.max(worstGradedSeam, d);
    if (d > SEAM_EPS) gradedSeamsOk = false;
  }
}
assert(
  gradedSeamsOk,
  `seams stay continuous under EVERY goal grade (worst Δ=${worstGradedSeam.toExponential(2)} < ${SEAM_EPS})`,
);

// --- 7. Scroll tuning: velocity/direction-aware damping --------------------
console.log('\nScroll engine hardening (heavy-but-responsive adaptive damping):');
const dSmall = adaptiveDamping(0.005, false); // tiny gap → heavy/settled
const dLarge = adaptiveDamping(0.5, false); // big gap → responsive/snappier
assert(
  dLarge > dSmall,
  `damping rises with gap (small=${dSmall.toFixed(2)} → large=${dLarge.toFixed(2)})`,
);
assert(dSmall >= 5 - 1e-9, 'small-gap damping keeps the M0 cinema-dolly weight floor (≥ 5)');
const dFwd = adaptiveDamping(0.01, false);
const dRev = adaptiveDamping(0.01, true);
assert(dRev >= dFwd, 'reverse travel is at least as responsive as forward (snappier floor)');
let dampMono = true;
let prev = -1;
for (let gap = 0; gap <= 0.3; gap += 0.02) {
  const v = adaptiveDamping(gap, false);
  if (v < prev - 1e-9) dampMono = false;
  prev = v;
}
assert(dampMono, 'adaptive damping is monotonic non-decreasing in the gap');

console.log(
  '\n' +
    (failures === 0 ? 'ALL M2 SMOKE ASSERTIONS PASSED ✅' : failures + ' ASSERTION(S) FAILED ❌'),
);
process.exit(failures === 0 ? 0 : 1);
