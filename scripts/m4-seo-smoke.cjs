/* eslint-disable */
// Offline runtime smoke for the M4 SEO / FIRST-PAINT / SOCIAL layer (roadmap §M4 —
// "SEO/first-paint/social: SSR/metadata, OG images, structured data; ensure a
// crawlable, shareable, fast-first-paint layer beneath the experience"; acceptance —
// "first-paint + SEO layer passes budgets"; testing — "SEO/OG/CWV audits"; Awwwards
// review §6 — "hard to rank, slow to first paint, previews poorly when shared (no rich
// OG image/text). Top-of-funnel leaks."), chunk 7.
//
// TWO layers of verification, mirroring the earlier smokes' "test the pure contract in
// node; verify framework/DOM wiring on the Mac" split:
//
//   1. The SEO SOURCE OF TRUTH is the content layer (architecture §10 — "Copy lives in
//      content, not JSX"). copy.meta is pure data, so we EXECUTE it and prove the
//      contract exactly: the description is composed VERBATIM from the already-approved
//      hero copy (invents no claim), and the social-image slot is a declared-but-empty
//      placeholder (no fabricated / broken preview asset).
//
//   2. app/layout.tsx wires that data into Next's metadata + the SSR document. It
//      imports globals.css and the client provider tree, so it can't be transpiled in
//      node — instead we STATICALLY assert its text: the metadata fields exist, the
//      robots seam is opened, the structured data is present AND claim-free, the social
//      image is emitted only behind the ogImage guard, and the first-paint base color
//      paints on the root element. The live tags (view-source), CWV, and OG/SEO audits
//      are verified on the user's Mac per the chunk report's checklist.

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

// --- Imports (pure content modules — no JSX/DOM, safe in node) ---------------
const { copy } = require('@/content/copy');
const { content } = require('@/content');

let failures = 0;
const assert = (cond, msg) => {
  if (!cond) {
    failures++;
    console.error('  ✗ ' + msg);
  } else {
    console.log('  ✓ ' + msg);
  }
};

const nonEmpty = (s) => typeof s === 'string' && s.trim().length > 0;

const layoutSrc = fs.readFileSync(path.join(ROOT, 'app', 'layout.tsx'), 'utf8');
const copySrc = fs.readFileSync(path.join(SRC, 'content', 'copy.ts'), 'utf8');

// --- 1. Metadata source of truth: copy.meta ---------------------------------
console.log('The metadata copy lives in the content layer (copy.meta), fully authored:');
assert(copy.meta && typeof copy.meta === 'object', 'copy.meta exists');
assert(nonEmpty(copy.meta.title), 'copy.meta.title is present');
assert(
  nonEmpty(copy.meta.description),
  'copy.meta.description is authored (the M0 SEO seam is closed)',
);
assert(
  !/description:\s*''\s*,?\s*\/\/\s*authored in M4/i.test(copySrc),
  "the M0 placeholder (description: '' // authored in M4 (SEO)) is gone",
);
assert(
  'ogImage' in copy.meta && typeof copy.meta.ogImage === 'string',
  'copy.meta.ogImage social-image slot is declared as a string',
);

// --- 2. The description invents NO claim (verbatim reuse of approved hero copy) --
console.log(
  '\nThe SEO description is composed verbatim from already-approved hero copy (no invented claim):',
);
assert(
  nonEmpty(copy.hero.subhead) && nonEmpty(copy.hero.headline),
  'the approved hero sub-line + display line exist',
);
assert(
  copy.meta.description === copy.hero.subhead + ' ' + copy.hero.headline,
  'description === hero.subhead + " " + hero.headline (exact reuse — asserts zero new claim about coach/program/results/pricing/location)',
);
assert(
  copy.meta.description.includes(copy.hero.subhead) &&
    copy.meta.description.includes(copy.hero.headline),
  'description contains both approved lines (defends the reuse if it is ever re-punctuated)',
);

// --- 3. Social image is a placeholder seam (no fabricated / broken asset) ----
console.log(
  '\nThe social share image is a placeholder-first seam (declared, empty, no fabricated asset):',
);
assert(
  copy.meta.ogImage === '',
  'copy.meta.ogImage is empty — no share card is authorized yet (asset pipeline names none), so none is fabricated',
);
assert(
  /socialImages\s*=\s*copy\.meta\.ogImage\s*\?/.test(layoutSrc),
  'the layout derives social images from copy.meta.ogImage (guarded — emitted only when a real asset is registered)',
);
assert(
  /\.\.\.\(socialImages\s*\?\s*\{\s*images:\s*socialImages\s*\}\s*:\s*\{\}\)/.test(layoutSrc),
  'openGraph attaches images ONLY behind the ogImage guard (empty ⇒ omit, never a broken og:image tag)',
);
assert(
  /card:\s*socialImages\s*\?\s*'summary_large_image'\s*:\s*'summary'/.test(layoutSrc),
  "the twitter card degrades to 'summary' with no image and upgrades to 'summary_large_image' once one is registered",
);

// --- 4. Layout wires the metadata from the content layer --------------------
console.log('\napp/layout.tsx builds Next metadata from the content/env layer:');
assert(
  /import\s*\{\s*copy\s*\}\s*from\s*'@\/content\/copy'/.test(layoutSrc),
  'the layout imports copy from the content layer',
);
assert(
  /description,/.test(layoutSrc) && /const description = copy\.meta\.description/.test(layoutSrc),
  'the metadata description is sourced from copy.meta.description',
);
assert(
  /alternates:\s*\{\s*canonical:\s*'\/'\s*\}/.test(layoutSrc),
  'a canonical URL is declared (alternates.canonical, resolved via metadataBase)',
);
assert(
  /metadataBase:\s*new URL\(env\.siteUrl\)/.test(layoutSrc),
  'metadataBase is still sourced from env.siteUrl (M0 base intact — resolves canonical + og:url)',
);
assert(
  /openGraph:\s*\{/.test(layoutSrc) && /type:\s*'website'/.test(layoutSrc),
  'Open Graph metadata is present (type: website)',
);
assert(
  /twitter:\s*\{/.test(layoutSrc),
  'Twitter/X card metadata is present (the standard complement to OG for "shareable")',
);

// --- 5. The robots seam is opened (crawlable) -------------------------------
console.log('\nThe crawler seam M0 planted is opened (the experience is now indexable):');
assert(
  /robots:\s*\{\s*index:\s*true,\s*follow:\s*true\s*\}/.test(layoutSrc),
  'robots opened to index: true, follow: true (roadmap "crawlable")',
);
assert(!/index:\s*false/.test(layoutSrc), 'the M0 robots noindex (index: false) is gone');

// --- 6. Structured data present AND claim-free ------------------------------
console.log('\nStructured data is present and claim-free (schema.org WebSite only):');
assert(
  /application\/ld\+json/.test(layoutSrc),
  'a JSON-LD <script> is server-rendered into the document',
);
assert(
  /'@context':\s*'https:\/\/schema\.org'/.test(layoutSrc) && /'@type':\s*'WebSite'/.test(layoutSrc),
  'the structured data is a schema.org WebSite',
);
assert(
  !/LocalBusiness|['"]Person['"]|['"]Product['"]|['"]Offer['"]|AggregateRating|priceCurrency|streetAddress|postalCode/.test(
    layoutSrc,
  ),
  'no LocalBusiness / Person / Product / Offer / rating / price / address types — invents no location, identity, pricing, or result',
);

// --- 7. First-paint base treatment (no white flash / layout shift) ----------
console.log('\nFirst-paint: the near-black base paints on the root element before the 3D scene:');
assert(
  /<html lang="en" style=\{\{\s*backgroundColor:\s*'#050505'\s*\}\}>/.test(layoutSrc),
  'the root <html> carries the #050505 base color (first frame is the warm-dark base — no white flash)',
);
assert(
  /themeColor:\s*'#050505'/.test(layoutSrc) && /colorScheme:\s*'dark'/.test(layoutSrc),
  'the M0 viewport base (themeColor #050505 + colorScheme dark) is intact',
);
assert(
  !/next\/og|ImageResponse|new Loader|createLoader|loading-screen|LoadingScreen/.test(layoutSrc),
  'no new loading / OG-image-generation system introduced (existing cinematic loader untouched; no fabricated image route)',
);

// --- 8. Isolation cross-check (locked content still loads) ------------------
console.log('\nIsolation (locked content still loads; nothing above chunk 7 disturbed):');
try {
  const { conversion } = require('@/content/conversion');
  const { narrative } = require('@/content/narrative');
  assert(
    nonEmpty(conversion.express.apply.label),
    'M4 chunk-5 express copy intact (conversion.express present)',
  );
  assert(
    nonEmpty(conversion.info.trigger.label),
    'M4 chunk-6 info copy intact (conversion.info present)',
  );
  assert(nonEmpty(narrative.decision.cta), 'M3 narrative.decision.cta untouched');
  assert(
    Array.isArray(content.programs) && content.programs.length >= 1,
    'M3 content.programs untouched',
  );
} catch (err) {
  assert(false, 'locked content modules still load (' + (err && err.message) + ')');
}

console.log(
  '\n' +
    (failures === 0
      ? 'ALL M4 SEO / FIRST-PAINT / SOCIAL SMOKE ASSERTIONS PASSED ✅'
      : failures + ' ASSERTION(S) FAILED ❌'),
);
process.exit(failures === 0 ? 0 : 1);
