/* eslint-disable */
// Offline runtime smoke for M6 — Performance, Accessibility & Cross-Device
// Hardening (roadmap §M6), CHUNK 5: ACCESSIBILITY (roadmap L192 "keyboard nav,
// focus management, screen-reader semantics for real content/UI, contrast on
// silver-on-black"; L199 acceptance "axe clean; keyboard + SR journeys usable";
// architecture §12 "contrast, focus states, keyboard, ARIA on real UI … acceptance
// criteria, not afterthoughts").
//
// Chunk 5 is an AUDIT-AND-CLOSE-GAP pass, not a rebuild. The experience already
// carried a deep a11y layer from earlier milestones (canvas aria-hidden; a full
// ConversionSurface dialog with focus trap / restore / Escape; labelled wayfinding
// navs; M4 forms with labels + announced status/errors; html lang; one <main>;
// real <h1>/<h2> heading hierarchy; every text token already ≥ AA on the near-black
// base). Chunk 5 closes the two real remaining gaps, both keyboard/focus:
//   (1) there was NO visible keyboard focus indicator on the pre-M4 custom
//       `appearance:none` controls over the near-black film (WCAG 2.4.7); and
//   (2) three pre-M4 controls stayed Tab-focusable while hidden/aria-hidden — the
//       Begin pill before the reveal, both Enter-overlay buttons after dismissal,
//       and the chapter-progress ticks before introComplete (WCAG 2.4.3 / 4.1.2) —
//       which, once (1) lands, would surface a ring floating over an invisible
//       control. They are one atomic fix.
//
// Same require-hook technique as the m1–m6 smokes: transpile the real @/ modules so
// the contrast math runs against the ACTUAL theme tokens (not copies). The rendered
// focus ring, VoiceOver output, and real-keyboard journeys need a browser + AT and
// are verified on the user's Mac / deferred to the Ch6 cross-device sweep; a static
// scan here pins the deterministic CONTRACTS so they can't silently drift:
//
//   - Contrast: every text token clears WCAG AA on #050505; silver-on-black clears
//     AAA (the spec calls it out by name); the focus-ring token clears the 3:1
//     non-text-contrast bar (WCAG 1.4.11). The globals.css custom properties still
//     mirror the theme source (no drift between the two).
//   - The new global keyboard focus ring exists in globals.css, is keyboard-only
//     (:focus-visible), uses the accent token + an offset, and there is NO blanket
//     `outline: none` reset that would suppress it. The Ch4 reduced-motion base is
//     untouched (drift guard).
//   - The three focusable-when-hidden guards are present (aria-hidden + tabIndex),
//     each reusing the existing GoalSelector / express-dock idiom.
//   - PRESERVATION: the existing a11y contracts still hold (dialog trap/restore/
//     Escape, express/info/goal tabIndex gating + their bespoke focus rings,
//     journey-controls unmounting, sound-toggle aria, canvas aria-hidden, html lang,
//     one <main>, forms' announced status/errors, single <h1> + chapter <h2>s).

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
// CODE, not prose — the same lesson from the M4/M5/M6 smokes.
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

// --- The real token module (contrast runs against the ACTUAL palette) ------------
const { theme } = require('@/content/theme');

// --- WCAG relative-luminance + contrast ratio ------------------------------------
function srgbToLin(c8) {
  const cs = c8 / 255;
  return cs <= 0.03928 ? cs / 12.92 : Math.pow((cs + 0.055) / 1.055, 2.4);
}
function luminance(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex).trim());
  if (!m) throw new Error('bad hex: ' + hex);
  const r = parseInt(m[1], 16);
  const g = parseInt(m[2], 16);
  const b = parseInt(m[3], 16);
  return 0.2126 * srgbToLin(r) + 0.7152 * srgbToLin(g) + 0.0722 * srgbToLin(b);
}
function contrast(fg, bg) {
  const a = luminance(fg);
  const b = luminance(bg);
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return (hi + 0.05) / (lo + 0.05);
}

let failures = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error('  ✗ ' + msg);
    failures++;
  } else {
    console.log('  ✓ ' + msg);
  }
}

console.log('\nM6 · CHUNK 5 — accessibility (keyboard, focus, SR semantics, contrast)\n');

// =====================================================================
// PART 1 — contrast: silver-on-black + every text token clears WCAG AA
// =====================================================================
console.log('PART 1 — contrast on the near-black base (roadmap "silver-on-black")');

const bg = theme.color.baseBg;
assert(bg.toLowerCase() === '#050505', 'base background is the near-black token #050505');

const silver = contrast(theme.color.inkSilver, bg);
assert(silver >= 4.5, `silver-on-black clears WCAG AA (4.5:1) — measured ${silver.toFixed(2)}:1`);
assert(
  silver >= 7,
  `silver-on-black clears WCAG AAA (7:1) — the spec names this pairing — measured ${silver.toFixed(2)}:1`,
);

const ink = contrast(theme.color.inkPrimary, bg);
assert(ink >= 7, `primary ink clears AAA (7:1) on the base — measured ${ink.toFixed(2)}:1`);

// Muted is the LOWEST-contrast text token (hints, eyebrows, dismiss links). It must
// still clear AA for normal text — this is the real floor the palette has to hold.
const muted = contrast(theme.color.inkMuted, bg);
assert(
  muted >= 4.5,
  `muted ink (the contrast floor) still clears AA (4.5:1) — measured ${muted.toFixed(2)}:1`,
);

const gold = contrast(theme.color.gold, bg);
assert(
  gold >= 4.5,
  `gold accent text clears AA (4.5:1) on the base — measured ${gold.toFixed(2)}:1`,
);

// The focus-ring token must clear the 3:1 non-text (UI component) contrast bar so the
// keyboard indicator is perceivable (WCAG 1.4.11).
const ring = contrast(theme.color.goldBright, bg);
assert(
  ring >= 3,
  `focus-ring token (gold-bright) clears the 3:1 non-text bar vs the base — measured ${ring.toFixed(2)}:1`,
);

// The globals.css custom properties must still MIRROR the theme source (no drift, so
// the measured contrast above is the contrast that actually ships).
const cssTokens = readApp('app/globals.css');
assert(
  new RegExp('--color-ink-silver:\\s*' + theme.color.inkSilver, 'i').test(cssTokens),
  'globals.css --color-ink-silver mirrors the theme token (no drift)',
);
assert(
  new RegExp('--color-gold-bright:\\s*' + theme.color.goldBright, 'i').test(cssTokens),
  'globals.css --color-gold-bright mirrors the theme token (the focus-ring color)',
);

// =====================================================================
// PART 2 — the NEW global keyboard focus ring (globals.css, additive)
// =====================================================================
console.log('\nPART 2 — global keyboard focus indicator (WCAG 2.4.7, M6 Ch5)');

const css = cssTokens;
// Strip CSS block comments so these scans test the RULES, not the prose (the
// explanatory comment intentionally mentions `outline: none` — the M4 override).
const cssCode = css.replace(/\/\*[\s\S]*?\*\//g, '');
assert(
  /:focus-visible\s*\{/.test(cssCode),
  'globals.css defines a :focus-visible rule (keyboard-only ring)',
);
{
  const m = cssCode.match(/:focus-visible\s*\{([\s\S]*?)\}/);
  const body = m ? m[1] : '';
  assert(
    /outline:\s*[^;]*var\(--color-gold-bright\)/.test(body),
    'the focus ring is an outline on the accent token (var(--color-gold-bright))',
  );
  assert(
    /outline-offset:/.test(body),
    'the focus ring uses an outline-offset (seats it in the dark gap)',
  );
}
// Keyboard-only: it must key on :focus-visible, NOT a blanket :focus (so pointer
// clicks stay clean during the cinematic reveal).
assert(
  !/[^-]:focus\s*\{[^}]*outline/.test(cssCode),
  'no blanket :focus{outline} — the ring is gated to keyboard focus (:focus-visible)',
);
// And there is no global outline-suppression reset that would kill the indicator.
assert(
  !/\boutline:\s*(none|0)\b/.test(cssCode),
  'globals.css has NO blanket `outline: none/0` reset (nothing suppresses the ring)',
);
// Ch4 drift guard: the reduced-motion base is still present and untouched by this edit.
assert(
  /@media\s*\(prefers-reduced-motion:\s*reduce\)/.test(cssCode) &&
    /transition-duration:\s*0\.001ms\s*!important/.test(cssCode),
  'the M6 Ch4 reduced-motion base is still intact in globals.css (not disturbed)',
);

// =====================================================================
// PART 3 — focusable-when-hidden guards (the atomic keyboard fix)
// =====================================================================
console.log('\nPART 3 — hidden controls leave the tab order (WCAG 2.4.3 / 4.1.2)');

// (a) The M1 Begin pill: hidden + inert during the arrival reveal.
const cta = stripComments(read('components/ui/conversion-cta.tsx'));
assert(
  /aria-hidden=\{!revealed\}/.test(cta),
  'ConversionCTA: the Begin pill is aria-hidden until it has revealed',
);
assert(
  /tabIndex=\{revealed\s*\?\s*0\s*:\s*-1\}/.test(cta),
  'ConversionCTA: the Begin pill leaves the tab order until revealed (idiom reused)',
);

// (b) The M1 Enter overlay: both buttons leave the tab order once the threshold is gone
//     (the container is already aria-hidden — this closes the focusable-in-aria-hidden gap).
const enter = stripComments(read('components/ui/enter-overlay.tsx'));
const enterGuards = (enter.match(/tabIndex=\{gone\s*\?\s*-1\s*:\s*0\}/g) || []).length;
assert(
  enterGuards >= 2,
  `EnterOverlay: BOTH enter buttons leave the tab order once dismissed (${enterGuards} guards)`,
);
assert(
  /aria-hidden=\{gone\}/.test(enter),
  'EnterOverlay: the container is still aria-hidden once dismissed (preserved)',
);

// (c) The M2 chapter-progress rail: hidden + inert until the intro completes.
const prog = stripComments(read('components/ui/chapter-progress.tsx'));
assert(
  /aria-hidden=\{!introComplete\}/.test(prog),
  'ChapterProgress: the rail is aria-hidden until the intro completes',
);
assert(
  /tabIndex=\{introComplete\s*\?\s*0\s*:\s*-1\}/.test(prog),
  'ChapterProgress: the jump ticks leave the tab order until the intro completes',
);

// =====================================================================
// PART 4 — PRESERVATION: the existing a11y contracts still hold
// =====================================================================
console.log('\nPART 4 — preservation: no regression to the existing a11y layer');

// The ConversionSurface dialog: role, modality, labelling, trap, restore, Escape, mount-gate.
const surf = stripComments(read('components/conversion/conversion-surface.tsx'));
assert(/role="dialog"/.test(surf), 'ConversionSurface keeps role="dialog"');
assert(/aria-modal="true"/.test(surf), 'ConversionSurface keeps aria-modal="true"');
assert(
  /aria-labelledby="conversion-surface-title"/.test(surf) &&
    /aria-describedby="conversion-surface-intro"/.test(surf),
  'ConversionSurface is still labelled by its title + described by its intro',
);
assert(
  /const FOCUSABLE\b/.test(surf) && /querySelectorAll<HTMLElement>\(FOCUSABLE\)/.test(surf),
  'ConversionSurface keeps its focus-trap (FOCUSABLE query)',
);
assert(/=== 'Escape'/.test(surf), 'ConversionSurface still closes on Escape');
assert(
  /restoreFocusRef\.current\?\.focus\?\.\(\)/.test(surf),
  'ConversionSurface still restores focus to the opener on close',
);
assert(
  /if \(!mounted\) return null/.test(surf),
  'ConversionSurface still adds nothing to the DOM at rest',
);

// The M4 conversion chrome: still gates tabIndex AND keeps its bespoke focus rings.
const dock = stripComments(read('components/conversion/conversion-express-dock.tsx'));
assert(
  (dock.match(/tabIndex=\{visible\s*\?\s*0\s*:\s*-1\}/g) || []).length >= 2,
  'ExpressDock still gates both express CTAs out of the tab order when hidden',
);
assert(
  /\.atlas-express-apply:focus-visible/.test(dock) &&
    /\.atlas-express-lead:focus-visible/.test(dock),
  'ExpressDock keeps its own scoped :focus-visible rings (not doubled by the global ring)',
);
const infoT = stripComments(read('components/conversion/conversion-info-trigger.tsx'));
assert(
  /tabIndex=\{visible\s*\?\s*0\s*:\s*-1\}/.test(infoT) &&
    /\.atlas-info-trigger:focus-visible/.test(infoT),
  'InfoTrigger still gates tabIndex when hidden + keeps its scoped focus ring',
);

// GoalSelector — the reference idiom the guards reuse — still gates tabIndex.
const goal = stripComments(read('components/ui/goal-selector.tsx'));
assert(
  (goal.match(/tabIndex=\{visible\s*\?\s*0\s*:\s*-1\}/g) || []).length >= 2,
  'GoalSelector still gates its option + dismiss buttons out of the tab order when hidden',
);

// JourneyControls unmounts hidden buttons entirely (so no focusable-while-hidden gap).
const jc = stripComments(read('components/ui/journey-controls.tsx'));
assert(
  /\{showSkip &&/.test(jc) && /\{showExpress &&/.test(jc),
  'JourneyControls still conditionally UNMOUNTS its buttons when hidden (not merely hidden)',
);
assert(
  /aria-hidden=\{!visible\}/.test(jc),
  'JourneyControls nav is still aria-hidden when not visible',
);

// SoundToggle: real toggle semantics.
const sound = stripComments(read('components/ui/sound-toggle.tsx'));
assert(
  /aria-pressed=\{audioOn\}/.test(sound) && /aria-label=\{audioOn\s*\?/.test(sound),
  'SoundToggle keeps aria-pressed + a stateful aria-label',
);

// The WebGL canvas stays hidden from assistive tech (the review's WebGL+SR concern).
const canvas = stripComments(read('three/canvas/experience-canvas.tsx'));
assert(
  /aria-hidden/.test(canvas),
  'the R3F canvas is still aria-hidden (WebGL is not exposed to AT)',
);

// Document-level semantics.
assert(
  /<html lang="en"/.test(readApp('app/layout.tsx')),
  'root layout still sets <html lang="en">',
);
assert(
  /<main>/.test(readApp('app/(site)/page.tsx')),
  'the page still wraps the experience in one <main>',
);

// M4 forms: errors + confirmation are ANNOUNCED (not visual-only).
for (const rel of [
  'components/conversion/conversion-apply-form.tsx',
  'components/conversion/conversion-lead-form.tsx',
]) {
  const form = stripComments(read(rel));
  assert(
    /role="alert"/.test(form) && /(role="status"|aria-live=)/.test(form),
    `${rel.split('/').pop()} still announces errors (role=alert) + status (role=status/aria-live)`,
  );
  assert(
    /aria-invalid/.test(form),
    `${rel.split('/').pop()} still exposes invalid fields (aria-invalid)`,
  );
}

// =====================================================================
// PART 5 — heading semantics: one <h1>, a real hierarchy
// =====================================================================
console.log('\nPART 5 — screen-reader heading hierarchy (real content, not styled divs)');

function walkFiles(dir, acc) {
  if (!fs.existsSync(dir)) return acc;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, acc);
    else if (/\.tsx$/.test(e.name)) acc.push(p);
  }
  return acc;
}
const componentFiles = walkFiles(path.join(SRC, 'components'), []).concat(
  walkFiles(path.join(ROOT, 'app'), []),
);
let h1Count = 0;
let h1File = '';
for (const f of componentFiles) {
  const code = stripComments(fs.readFileSync(f, 'utf8'));
  const n = (code.match(/<h1[\s>]/g) || []).length;
  if (n > 0) {
    h1Count += n;
    h1File = f;
  }
}
assert(h1Count === 1, `exactly one <h1> in the rendered tree (found ${h1Count})`);
assert(/hero-type\.tsx$/.test(h1File), 'the single <h1> is the hero headline (hero-type.tsx)');

// Every narrative chapter speaks its title as a real <h2> (not a styled div).
for (const rel of [
  'components/chapters/discipline-chapter.tsx',
  'components/chapters/transformation-chapter.tsx',
  'components/chapters/legacy-chapter.tsx',
  'components/chapters/decision-chapter.tsx',
]) {
  const code = stripComments(read(rel));
  assert(
    /<h2[\s>]/.test(code),
    `${rel.split('/').pop()} uses a real <h2> heading (semantic, not a div)`,
  );
}
assert(
  /<h2 id="conversion-surface-title"/.test(surf),
  'the conversion dialog title is a real <h2>',
);

// --- Tally -----------------------------------------------------------------------
console.log('');
if (failures === 0) {
  console.log('ALL M6 CHUNK-5 ACCESSIBILITY SMOKE ASSERTIONS PASSED');
  process.exit(0);
} else {
  console.error(`${failures} assertion(s) FAILED`);
  process.exit(1);
}
