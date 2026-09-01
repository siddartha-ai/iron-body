/* eslint-disable */
// Offline runtime smoke for the Director + arrival storyboard (M1).
// Uses the installed `typescript` compiler API as an on-the-fly require hook so
// we can import the real @/ modules without Next/SWC or a bundler. Pure logic
// only (Director imports no three/react), so this exercises the actual sampling.
const path = require('path');
const fs = require('fs');
const Module = require('module');
const ts = require('typescript');

const SRC = path.resolve(__dirname, '..', 'src');

// Resolve "@/x" → src/x, trying .ts/.tsx/index.ts.
function resolveAlias(request) {
  if (!request.startsWith('@/')) return null;
  const base = path.join(SRC, request.slice(2));
  const cands = [base + '.ts', base + '.tsx', path.join(base, 'index.ts'), base];
  for (const c of cands) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  return null;
}

// Hook @/ resolution.
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  const aliased = resolveAlias(request);
  if (aliased) return aliased;
  return origResolve.call(this, request, parent, isMain, options);
};

// Transpile .ts/.tsx on require (type-strip only; types already checked by tsc).
function compileTs(module, filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const out = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: filename,
  });
  module._compile(out.outputText, filename);
}
require.extensions['.ts'] = compileTs;
require.extensions['.tsx'] = compileTs;

// --- Run the smoke ---------------------------------------------------------
const { Director } = require('@/three/Director');
const { storyboard } = require('@/story/storyboard');

let failures = 0;
const assert = (cond, msg) => {
  if (!cond) {
    failures++;
    console.error('  ✗ ' + msg);
  } else {
    console.log('  ✓ ' + msg);
  }
};

console.log('Storyboard composition:');
assert(storyboard.chapters.length === 1, 'exactly one chapter (arrival) is composed');
const ch = storyboard.chapters[0];
assert(ch.id === 'arrival', "chapter id is 'arrival'");
assert(ch.range[0] === 0 && ch.range[1] === 1, 'chapter range covers the full [0,1] playhead');

console.log('\nKeyframe invariants (Director bracket-finding depends on these):');
const ats = ch.keyframes.map((k) => k.at);
assert(ats.length === 7, 'seven scenes authored');
assert(ats[0] === 0 && ats[ats.length - 1] === 1, 'keyframes span at:0 → at:1');
let monotonic = true;
for (let i = 1; i < ats.length; i++) if (ats[i] <= ats[i - 1]) monotonic = false;
assert(monotonic, 'keyframe `at` values strictly increase: [' + ats.join(', ') + ']');
assert(ats.every((a) => a >= 0 && a <= 1), 'every `at` is within [0,1]');
assert(ch.keyframes.every((k) => k.photo.activeLayerId === 'coach-hero'), 'all scenes target the coach-hero layer');

console.log('\nDirector.sample() across the reveal (no throw, sane WorldState):');
const dir = new Director(storyboard);
const samples = [0, 0.06, 0.12, 0.28, 0.45, 0.62, 0.8, 1];
let lastReveal = -1;
let revealMonotonic = true;
let firstBlend = null;
let lastBlend = null;
for (const g of samples) {
  let w;
  try {
    w = dir.sample(g);
  } catch (e) {
    assert(false, 'sample(' + g + ') threw: ' + e.message);
    continue;
  }
  const groupsOk =
    w && w.camera && w.lighting && w.lighting.key && w.fog && w.dof && w.particles && w.photo && w.post;
  assert(groupsOk, 'sample(' + g + ') returns a fully-populated WorldState');
  if (w) {
    const finite =
      Number.isFinite(w.camera.position.z) &&
      Number.isFinite(w.camera.fov) &&
      Number.isFinite(w.lighting.key.intensity) &&
      Number.isFinite(w.fog.density) &&
      Number.isFinite(w.photo.revealMask) &&
      Number.isFinite(w.photo.blend);
    assert(finite, 'sample(' + g + ') values are all finite');
    if (w.photo.revealMask < lastReveal - 1e-6) revealMonotonic = false;
    lastReveal = w.photo.revealMask;
    if (firstBlend === null) firstBlend = w.photo.blend;
    lastBlend = w.photo.blend;
  }
}
assert(revealMonotonic, 'revealMask never regresses as the playhead advances (progressive reveal)');
assert(firstBlend <= 0.001, 'reveal begins on the pre-rendered video (blend≈0 at g=0)');
assert(lastBlend >= 0.999, 'reveal ends on the live 2.5D layer (blend≈1 at g=1)');

// Camera should dolly IN (z decreases) toward the face, then OUT for the payoff.
const zStart = dir.sample(0).camera.position.z;
const zFace = dir.sample(0.45).camera.position.z;
const zEnd = dir.sample(0.62).camera.position.z;
assert(zFace < zStart, 'camera dollies IN through the reveal (z at face < z at start)');
assert(zEnd > zFace, 'camera pulls BACK for the full-physique payoff (z at pullback > z at face)');

// Key light should rise from near-dark to full presence.
const kStart = dir.sample(0).lighting.key.intensity;
const kEnd = dir.sample(1).lighting.key.intensity;
assert(kStart < 0.1, 'opens in near-darkness (key intensity ≈ 0)');
assert(kEnd > kStart, 'warm key rises as the subject is revealed');

console.log('\n' + (failures === 0 ? 'ALL SMOKE ASSERTIONS PASSED ✅' : failures + ' ASSERTION(S) FAILED ❌'));
process.exit(failures === 0 ? 0 : 1);
