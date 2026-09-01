/* eslint-disable */
// Offline runtime smoke for the M3 CONTENT FOUNDATION (roadmap §M3 — "Wire all
// copy/media through the content slot layer"). Same require-hook technique as
// m1-smoke.cjs / m2-smoke.cjs: transpile the real @/ modules on the fly so we
// exercise the ACTUAL content instance, manifest, and resolver — not a copy.
//
// tsc proves the SHAPES are right; it cannot prove the string `MediaRef.id`s in
// content/index.ts actually match ids registered in content/manifest.ts, nor
// that the resolved URLs point at files that exist. A typo there would resolve
// to null (a blank layer) or 404 only when a later chunk renders the chapter.
// This closes that gap now.
const path = require('path');
const fs = require('fs');
const Module = require('module');
const ts = require('typescript');

const SRC = path.resolve(__dirname, '..', 'src');
const PUBLIC = path.resolve(__dirname, '..', 'public');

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
const { content } = require('@/content');
const { manifests } = require('@/content/manifest');
const { resolveAssetUrl } = require('@/content/resolve-asset');
const {
  narrative,
  transformationIdForGoal,
  transformationCopyForGoal,
  TRANSFORMATION_ID_BY_GOAL,
  TRANSFORMATION_COPY_BY_GOAL,
} = require('@/content/narrative');
const { COACHING_GOALS } = require('@/story/goals');

let failures = 0;
const assert = (cond, msg) => {
  if (!cond) {
    failures++;
    console.error('  ✗ ' + msg);
  } else {
    console.log('  ✓ ' + msg);
  }
};

const TIERS = ['high', 'medium', 'low'];
const CHAPTER_ORDER = ['arrival', 'discipline', 'transformation', 'legacy', 'decision'];

// Collect every MediaRef id the content instance references, with a label.
function collectPlate(refs, slot, where) {
  if (!slot) return;
  for (const k of ['color', 'depth', 'mask', 'normal']) {
    if (slot[k]) refs.push({ id: slot[k].id, where: `${where}.${k}`, alt: slot[k].alt });
  }
}
const refs = [];
for (const ch of content.chapters) {
  for (const hl of ch.heroLayers) collectPlate(refs, hl, `chapter:${ch.id}/${hl.id}`);
  if (ch.video) refs.push({ id: ch.video.id, where: `chapter:${ch.id}/video`, alt: ch.video.alt });
}
for (const t of content.transformations) {
  collectPlate(refs, t.before, `transform:${t.id}/before`);
  collectPlate(refs, t.after, `transform:${t.id}/after`);
}
for (const ts_ of content.testimonials) {
  if (ts_.portrait)
    refs.push({
      id: ts_.portrait.id,
      where: `testimonial:${ts_.id}/portrait`,
      alt: ts_.portrait.alt,
    });
}

// --- 1. Structure: five chapters, expected slot occupancy ------------------
console.log('Content structure (five chapters, M3 slots populated):');
assert(
  content.chapters.map((c) => c.id).join(',') === CHAPTER_ORDER.join(','),
  'chapters present in scroll order: ' + CHAPTER_ORDER.join(' → '),
);
const byId = Object.fromEntries(content.chapters.map((c) => [c.id, c]));
assert(
  byId.discipline.heroLayers.length === 1 && !!byId.discipline.video,
  'discipline has a plate + training video',
);
assert(
  byId.transformation.heroLayers.length === 0,
  'transformation has NO fixed hero layer (imagery is the goal-conditioned pair)',
);
assert(byId.legacy.heroLayers.length === 1, 'legacy has a backdrop plate');
assert(byId.decision.heroLayers.length === 1, 'decision has a direct-gaze plate');
assert(
  content.transformations.length === 0,
  'NO fabricated before/after pairs — the transformation slot is honestly empty (fake client proof retired)',
);
assert(
  content.testimonials.length === 0,
  'NO invented client testimonials — the trust slot is honestly empty until genuine, consented stories exist',
);
assert(
  content.programs.length >= 1 && content.credentials.length >= 1,
  'programs + credentials populated',
);

// --- 2. Every content MediaRef id resolves + the file exists (no 404) ------
console.log('\nEvery content MediaRef resolves through the manifest to a real file:');
let allResolve = true;
let allExist = true;
let allAlt = true;
for (const r of refs) {
  for (const tier of TIERS) {
    const url = resolveAssetUrl(r.id, tier);
    if (!url) {
      allResolve = false;
      assert(false, `id '${r.id}' (${r.where}) resolves at tier '${tier}'`);
      continue;
    }
    if (tier === 'high') {
      const onDisk = path.join(PUBLIC, url.replace(/^\//, ''));
      if (!fs.existsSync(onDisk)) {
        allExist = false;
        assert(false, `file for '${r.id}' exists on disk (${url})`);
      }
    }
  }
  if (!r.alt || r.alt.trim().length === 0) allAlt = false;
}
assert(allResolve, `all ${refs.length} content MediaRef ids resolve at every tier`);
assert(allExist, 'every resolved high-tier URL points at a file that exists in public/ (no 404s)');
assert(allAlt, 'every MediaRef carries non-empty alt text (accessibility)');

// --- 3. content ids are a subset of registered manifest ids ----------------
console.log('\nManifest registration (content ids ⊆ manifest ids):');
const manifestIds = new Set();
for (const m of Object.values(manifests)) {
  if (!m) continue;
  for (const a of m.assets) manifestIds.add(a.id);
}
const missing = [...new Set(refs.map((r) => r.id))].filter((id) => !manifestIds.has(id));
assert(
  missing.length === 0,
  'every content id is registered in some chapter manifest' +
    (missing.length ? ` (missing: ${missing.join(', ')})` : ''),
);

// --- 4. Goal → transformation wiring is an INTACT but INERT seam ------------
// The prior milestone signed each goal's payoff with a fabricated client (a name
// + a before/after pair). That fake proof is retired: `content.transformations`
// is empty, and `GoalTransformCopy` now carries ONLY a second-person caption (no
// `proof` / client-name field). The id-routing seam is deliberately kept so real,
// consented pairs can drop in the day they are shot — but today it must resolve
// to NOTHING, and the read-back must never fabricate a client.
console.log(
  '\nGoal-conditioned read-back (second person; routing seam intact but inert, no fake proof):',
);
const pairIds = new Set(content.transformations.map((t) => t.id));
for (const g of COACHING_GOALS) {
  const id = TRANSFORMATION_ID_BY_GOAL[g];
  assert(
    typeof id === 'string' && id.length > 0,
    `goal '${g}' still has a stable routing id ('${id}') for the day real pairs exist`,
  );
  assert(transformationIdForGoal(g) === id, `transformationIdForGoal('${g}') === '${id}'`);
  assert(
    !pairIds.has(id),
    `goal '${g}' routing id resolves to NO fabricated pair today (inert seam, not fake proof)`,
  );
  const copy = TRANSFORMATION_COPY_BY_GOAL[g];
  assert(
    !!copy && typeof copy.caption === 'string' && copy.caption.length > 0,
    `goal '${g}' has a non-empty second-person read-back caption`,
  );
  assert(
    !('proof' in copy) && !('clientName' in copy),
    `goal '${g}' read-back carries NO fabricated proof / client-name field`,
  );
}
assert(
  transformationIdForGoal(null) === 'transformation-recomp',
  'unset goal falls back to the balanced recomp path',
);
assert(
  transformationCopyForGoal(null).caption.length > 0,
  'unset goal still yields non-empty read-back copy',
);

// --- 5. Narrative voice present for every M3 chapter beat ------------------
console.log('\nNarrative copy (second person, emotional range, coach voice, single CTA):');
assert(
  narrative.discipline.beat.headline.length > 0 && narrative.discipline.rest.headline.length > 0,
  'Ch2 discipline has a work beat AND a rest beat',
);
assert(
  narrative.struggle.headline.length > 0,
  'the emotional-range struggle beat exists (dark moment before the light)',
);
assert(
  /you|your/i.test(narrative.transformation.beat.headline + narrative.transformation.beat.body),
  'Ch3 transformation copy is second person (names the visitor as the cause)',
);
assert(
  narrative.transformation.effort.urging.length > 0 &&
    narrative.transformation.effort.resolved.length > 0,
  'Ch3 has an effort-in-progress prompt AND an earned payoff line',
);
assert(
  /\bI\b|I'|my /.test(narrative.legacy.philosophy) && narrative.legacy.method.length >= 3,
  "Ch4 legacy speaks in the coach's first-person voice + lists his method",
);
assert(
  narrative.decision.cta.length > 0 && narrative.decision.headline.length > 0,
  'Ch5 decision has a single confident CTA + direct-address headline',
);

// --- 6. M1 arrival lock intact (content side) ------------------------------
console.log('\nArrival content unchanged (M1 lock intact):');
const arrival = byId.arrival;
assert(
  arrival.heroLayers[0] && arrival.heroLayers[0].id === 'coach-hero',
  "arrival still references 'coach-hero'",
);
assert(
  !!arrival.video && arrival.video.id === 'hero-reveal.video',
  'arrival still references the hero reveal video',
);
// M7 — the arrival plate ids are UNCHANGED (the content-side lock holds: same
// 'coach-hero' ref, same 'hero-reveal.video' ref above), but the manifest now
// resolves them to the REAL per-tier production hero. The swap was made in
// manifest.ts ONLY — no content slot / component change — so this asserts the M7
// wiring landed while the content layer stayed put.
assert(
  resolveAssetUrl('coach-hero.color', 'high') ===
    '/assets/photos/coach_arrival_hero_color_high.jpg',
  'arrival coach-hero.color now resolves to the real M7 production hero (per-tier)',
);

console.log(
  '\n' +
    (failures === 0
      ? 'ALL M3 CONTENT-FOUNDATION SMOKE ASSERTIONS PASSED ✅'
      : failures + ' ASSERTION(S) FAILED ❌'),
);
process.exit(failures === 0 ? 0 : 1);
