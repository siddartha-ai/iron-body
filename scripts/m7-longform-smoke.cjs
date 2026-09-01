/* eslint-disable */
// Offline runtime smoke for the M7 LONG-FORM experience (the "complete long-form,
// multi-section scrollable experience" — the real business content of the coaching
// practice, rendered as DOM beats WITHIN the five existing cinematic chapters via
// the approved Hybrid Spine). Same require-hook technique as m1/m2/m3 smokes:
// transpile the real @/ modules on the fly so we exercise the ACTUAL content
// instance and narrative helpers — not a copy.
//
// tsc proves the SHAPES; it cannot prove the transcribed FACTS (prices, counts,
// the pillar-15 honesty flag), that the fake client proof stayed retired, that
// the long-form panels are actually mounted inside the five chapters (not
// orphaned), that pricing CTAs only ever open a KNOWN conversion intent, or that
// the re-windowed chapter beats stay disjoint + ascending (two beats lit at once
// would z-fight over the film). This closes those gaps offline.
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
const { content } = require('@/content');
const { narrative } = require('@/content/narrative');

let failures = 0;
const assert = (cond, msg) => {
  if (!cond) {
    failures++;
    console.error('  ✗ ' + msg);
  } else {
    console.log('  ✓ ' + msg);
  }
};

const lf = content.longForm;

// --- 1. The long-form surface exists with every source-supported section ---
console.log('Long-form surface (all business-content sections present):');
const LF_SECTIONS = [
  'credibility',
  'pillars',
  'included',
  'audiences',
  'pricing',
  'coach',
  'ebooks',
];
for (const k of LF_SECTIONS) {
  assert(!!lf && !!lf[k], `content.longForm.${k} is present`);
}

// --- 2. Exact transcribed FACTS (no invented claims, nothing truncated) -----
console.log('\nExact factual values (transcribed, not invented; nothing truncated):');
assert(lf.credibility.stats.length === 4, 'credibility carries the four headline stats');

// The fifteen pillars — rendered in full; pillar 15 is the ONLY reconstructed one.
assert(lf.pillars.items.length === 15, 'exactly fifteen pillars are present (none dropped)');
const p15 = lf.pillars.items[14];
assert(p15 && p15.number === '15', 'the fifteenth pillar is numbered 15');
assert(
  p15 && p15.title === 'Personality Optimization',
  'pillar 15 is the source-supported "Personality Optimization"',
);
assert(p15 && p15.unverified === true, 'pillar 15 is flagged unverified (honest reconstruction)');
const unverifiedCount = lf.pillars.items.filter((p) => p.unverified === true).length;
assert(
  unverifiedCount === 1,
  'ONLY pillar 15 is flagged unverified — pillars 01–14 are source-supported',
);
const pillars1to14ok = lf.pillars.items
  .slice(0, 14)
  .every(
    (p) => p.unverified !== true && typeof p.description === 'string' && p.description.length > 0,
  );
assert(pillars1to14ok, 'pillars 01–14 each carry a real (non-flagged) description');

// What's included — all sixteen items, not truncated.
assert(
  lf.included.items.length === 16,
  "all sixteen What's-Included items are rendered (no truncation)",
);

// Who it's for — the four source-supported segments, no invented ones.
assert(lf.audiences.items.length === 4, "exactly the four Who-It's-For audience segments");

// Pricing — the two real tiers, exact prices, cancel/minimum terms.
assert(lf.pricing.tiers.length === 2, 'exactly two pricing tiers (Core + FSOP)');
const core = lf.pricing.tiers.find((t) => t.id === 'tier-core');
const fsop = lf.pricing.tiers.find((t) => t.id === 'tier-fsop');
assert(!!core && core.priceUsd === '$200' && core.priceThb === '฿6,900', 'Core is $200 / ฿6,900');
assert(!!core && /cancel anytime/i.test(core.commitment), 'Core is monthly · cancel anytime');
assert(
  !!fsop && fsop.priceUsd === '$2,000' && fsop.priceThb === '฿69,000',
  'FSOP is $2,000 / ฿69,000',
);
assert(!!fsop && /3-month minimum/i.test(fsop.commitment), 'FSOP carries the 3-month minimum');
assert(!!fsop && fsop.featured === true, 'FSOP is the featured tier');

// Coach bio — the real, approved facts (no fabricated biography/credentials).
assert(lf.coach.bio.name === 'Randy', 'coach is named Randy');
assert(lf.coach.bio.location === 'Chiang Mai', 'coach is based in Chiang Mai');
assert(lf.coach.bio.paragraphs.length === 2, 'coach bio is the two approved paragraphs');
assert(
  typeof lf.coach.bio.roleLine === 'string' && lf.coach.bio.roleLine.length > 0,
  'coach role line is present',
);

// Ebooks — the two real products, both $30 / ฿999.
assert(lf.ebooks.items.length === 2, 'the two real ebooks are present');
assert(
  lf.ebooks.items.every((b) => b.priceUsd === '$30' && b.priceThb === '฿999'),
  'both ebooks are $30 / ฿999 as stated',
);

// Practice facts consumed elsewhere stayed intact under the M7 rewrite.
assert(content.programs.length === 2, 'the two real programs (Core + FSOP) are present');
assert(content.credentials.length === 4, 'the four transcribed credibility markers are present');
assert(content.contact.email === 'randy2lowe@gmail.com', 'the real contact email is preserved');

// --- 3. Pricing CTAs only ever open a KNOWN conversion intent ---------------
// The pricing panel calls useConversionStore.getState().openConversion(tier.ctaIntent);
// every ctaIntent MUST be one of the store's ConversionIntent values so the ONE
// existing conversion system routes it (no new modal/state was created for M7).
console.log('\nPricing CTAs route through the ONE existing conversion system:');
const VALID_INTENTS = new Set(['apply', 'consult', 'email', 'info']); // = ConversionIntent
for (const t of lf.pricing.tiers) {
  assert(
    VALID_INTENTS.has(t.ctaIntent),
    `tier '${t.id}' ctaIntent '${t.ctaIntent}' is a valid ConversionIntent`,
  );
}
assert(
  core && core.ctaIntent === 'consult',
  "Core opens the 'consult' intent (prefer to talk first)",
);
assert(fsop && fsop.ctaIntent === 'apply', "FSOP opens the 'apply' intent (top-10% application)");

// --- 4. Fake client proof stays RETIRED (honesty invariant) -----------------
console.log('\nNo fabricated proof anywhere (retired fakes never crept back):');
assert(
  content.transformations.length === 0,
  'transformations slot is empty (no fabricated before/after)',
);
assert(content.testimonials.length === 0, 'testimonials slot is empty (no invented client quotes)');
const RETIRED_NAMES = ['Marcus', 'Priya', 'James', 'Devon'];
const serialized =
  JSON.stringify(lf) + JSON.stringify(narrative) + JSON.stringify(content.programs);
const leaked = RETIRED_NAMES.filter((n) => serialized.includes(n));
assert(
  leaked.length === 0,
  'no retired fabricated client name reappears in the content' +
    (leaked.length ? ` (leaked: ${leaked.join(', ')})` : ''),
);

// --- 5. Long-form panels are mounted WITHIN the five chapters (Hybrid Spine) -
// The M7 content must ride inside the existing chapters, never as new Director
// chapters. Verify from source that each panel is imported by exactly its mapped
// chapter component (and that the panel file exists).
console.log('\nHybrid Spine wiring (panels live inside the existing chapters, not new Directors):');
const CHAPTERS_DIR = path.join(SRC, 'components', 'chapters');
const LONGFORM_DIR = path.join(SRC, 'components', 'longform');
function chapterSrc(name) {
  return fs.readFileSync(path.join(CHAPTERS_DIR, name), 'utf8');
}
const discipline = chapterSrc('discipline-chapter.tsx');
const transformation = chapterSrc('transformation-chapter.tsx');
const legacy = chapterSrc('legacy-chapter.tsx');

const WIRING = [
  [
    'discipline',
    discipline,
    ['CredibilityPanel', 'PillarsPanel', 'IncludedPanel'],
    'credibility-panel',
  ],
  ['transformation', transformation, ['AudiencesPanel', 'PricingPanel'], 'audiences-panel'],
  ['legacy', legacy, ['EbooksPanel'], 'ebooks-panel'],
];
const PANEL_FILES = {
  CredibilityPanel: 'credibility-panel.tsx',
  PillarsPanel: 'pillars-panel.tsx',
  IncludedPanel: 'included-panel.tsx',
  AudiencesPanel: 'audiences-panel.tsx',
  PricingPanel: 'pricing-panel.tsx',
  EbooksPanel: 'ebooks-panel.tsx',
};
for (const [chapter, src, panels] of WIRING) {
  for (const panel of panels) {
    assert(src.includes(panel), `${chapter} chapter mounts <${panel}/>`);
    const file = PANEL_FILES[panel];
    assert(
      fs.existsSync(path.join(LONGFORM_DIR, file)),
      `panel component file exists: components/longform/${file}`,
    );
  }
}
// Guard: no NEW Director/chapter spine was added for long-form content.
const disciplineImportsPricing = discipline.includes('PricingPanel');
assert(
  !disciplineImportsPricing,
  'pricing lives in Transformation, not duplicated into Discipline',
);

// --- 6. Re-windowed chapter beats stay DISJOINT + ASCENDING -----------------
// Adding long-form panels re-windowed each interior chapter's presence beats.
// If any two windows overlapped, two beats would be lit over the film at once.
// Extract every `rise:[a,b]` / `fall:[c,d]` literal from source (in order) and
// prove: within a beat a<b<=c<d, and across beats each fall-end <= next rise-start.
console.log('\nInterior-chapter beat windows are disjoint + ascending (no two beats lit at once):');
function extractBeats(relFile) {
  const src = fs.readFileSync(path.join(CHAPTERS_DIR, relFile), 'utf8');
  const re = /(rise|fall):\s*\[\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\]/g;
  const seq = [];
  let m;
  while ((m = re.exec(src)) !== null) {
    seq.push({ kind: m[1], a: parseFloat(m[2]), b: parseFloat(m[3]) });
  }
  const beats = [];
  for (let i = 0; i + 1 < seq.length; i += 2) {
    const r = seq[i];
    const f = seq[i + 1];
    if (r.kind !== 'rise' || f.kind !== 'fall') {
      return { ok: false, reason: `pair ${i / 2} out of order (${r.kind},${f.kind})`, beats: [] };
    }
    beats.push({ rise0: r.a, rise1: r.b, fall0: f.a, fall1: f.b });
  }
  return { ok: seq.length % 2 === 0, beats };
}
const EXPECTED = [
  ['discipline-chapter.tsx', 6],
  ['transformation-chapter.tsx', 5],
  ['legacy-chapter.tsx', 4],
];
for (const [file, expectedCount] of EXPECTED) {
  const { ok, beats } = extractBeats(file);
  assert(ok, `${file}: rise/fall literals parse as clean rise→fall pairs`);
  assert(beats.length === expectedCount, `${file}: has ${expectedCount} presence-windowed beats`);
  let withinOk = true;
  let boundsOk = true;
  for (const b of beats) {
    if (!(b.rise0 < b.rise1 && b.rise1 <= b.fall0 && b.fall0 < b.fall1)) withinOk = false;
    for (const v of [b.rise0, b.rise1, b.fall0, b.fall1]) {
      if (!(v >= 0 && v <= 1)) boundsOk = false;
    }
  }
  assert(withinOk, `${file}: every beat is well-ordered (rise0 < rise1 ≤ fall0 < fall1)`);
  assert(boundsOk, `${file}: every window value is within [0,1]`);
  let disjointOk = true;
  for (let i = 1; i < beats.length; i++) {
    if (beats[i - 1].fall1 > beats[i].rise0 + 1e-9) disjointOk = false;
  }
  assert(disjointOk, `${file}: consecutive beats never overlap (prev fall-end ≤ next rise-start)`);
}

console.log(
  '\n' +
    (failures === 0
      ? 'ALL M7 LONG-FORM SMOKE ASSERTIONS PASSED ✅'
      : failures + ' ASSERTION(S) FAILED ❌'),
);
process.exit(failures === 0 ? 0 : 1);
