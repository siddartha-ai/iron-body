/* eslint-disable */
// Offline runtime smoke for M6 — Performance, Accessibility & Cross-Device
// Hardening (roadmap §M6), CHUNK 6: CROSS-BROWSER / iOS-SAFARI HARDENING
// (roadmap L193 "cross-browser/device bug-fix sweep (iOS Safari especially)";
// L199 acceptance "flawless everywhere across the entire device matrix;
// reduced-motion first-class").
//
// Chunk 6 is a QA / bug-fix SWEEP, and — like every prior M6 chunk — an
// AUDIT-AND-CLOSE-GAP pass, not a rebuild. The M0–M5 audit found the mobile /
// Safari layer already deep: viewport-fit=cover + themeColor + width=device-width
// on the viewport export; the DPR clamp for the mobile GPU (performance-manager);
// muted + playsInline video (iOS autoplay policy); the gyro
// DeviceOrientation.requestPermission ceremony (iOS 13+); passive touch listeners;
// Lenis touch tuning; overscroll-behavior:none; -webkit-backdrop-filter on the
// Safari blur surfaces; a first-class reduced-motion path (Ch4); and the keyboard
// focus ring (Ch5). three.js r182 ALSO already recovers WebGL context loss inside
// WebGLRenderer (registers webglcontextlost/restored + preventDefault), so an
// app-level handler would be a forbidden DUPLICATE listener.
//
// The one genuine, additive, non-locked gap was document-level MOBILE RENDERING:
//   (1) iOS Safari auto-inflates font sizes on orientation change → pinned with
//       `text-size-adjust: 100%` (the a11y-SAFE value, NOT `none` — zoom stays on);
//   (2) iOS paints a grey tap-highlight box over tapped controls → removed with
//       `-webkit-tap-highlight-color: transparent`.
// Both live on the existing `html` base rule in globals.css (additive; the same
// cross-cutting M6 surface Chunk 5 used), touching NO locked component.
//
// The real device/browser matrix (iPhone Safari, Pixel, mid Android, Firefox, Edge),
// WebGL context-loss recovery, orientation, touch feel, safe-area on the notch, and
// video autoplay on a physical device are all verified on the user's hardware — a
// static scan can't run a browser. What this smoke DOES pin is the deterministic,
// offline-checkable CONTRACTS so they can't silently drift:
//
//   - the two mobile-rendering properties exist on the html base rule, in BOTH the
//     -webkit- and the standard form (Firefox/Chrome honor the unprefixed), and the
//     existing html declarations are preserved (purely additive);
//   - the a11y INVARIANT holds: text-size-adjust is never `none`, and the viewport
//     export never disables zoom (no user-scalable=no / maximum-scale) — WCAG 1.4.4;
//   - the iOS video autoplay contract (muted + playsInline) is intact;
//   - there is NO app-level webglcontextlost listener (three.js owns recovery — no
//     duplicate), and the persistent fixed canvas keeps its gl config;
//   - PRESERVATION: the mobile/cross-browser prior art from M0–M5 + the Ch4/Ch5
//     bases are all still present (drift guards).

const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');
const readApp = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// Strip comments (but KEEP string/template literals) so static source scans test
// CODE, not prose — the shared lesson from the M4/M5/M6 smokes.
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

// Strip CSS block comments (CSS has no line comments) so rule scans test the CSS,
// not the explanatory prose (which intentionally names `none`, `user-scalable`, etc.).
const stripCss = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

let failures = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error('  ✗ ' + msg);
    failures++;
  } else {
    console.log('  ✓ ' + msg);
  }
}

console.log('\nM6 · CHUNK 6 — cross-browser / iOS-Safari hardening (device matrix = on-device)\n');

// =====================================================================
// PART 1 — the NEW document-level mobile rendering hardening (globals.css)
// =====================================================================
console.log('PART 1 — mobile rendering hardening on the html base rule (additive)');

const cssRaw = readApp('app/globals.css');
const css = stripCss(cssRaw);
// The base html rule is the FIRST `html {` block (before html.lenis and before the
// reduced-motion media query's own html rule).
const htmlMatch = css.match(/(?:^|[^.\w])html\s*\{([\s\S]*?)\}/);
const htmlBody = htmlMatch ? htmlMatch[1] : '';
assert(htmlBody.length > 0, 'globals.css has a base `html { … }` rule to harden');

assert(
  /-webkit-text-size-adjust:\s*100%/.test(htmlBody),
  'html sets -webkit-text-size-adjust: 100% (pins iOS Safari against orientation inflation)',
);
// BOTH the -webkit- and the standard form must be present: the two matches prove the
// unprefixed property (honored by Firefox/Chrome/Edge) ships alongside the WebKit one.
assert(
  (htmlBody.match(/text-size-adjust:\s*100%/g) || []).length >= 2,
  'html sets BOTH -webkit- and standard text-size-adjust: 100% (cross-browser)',
);
assert(
  /-webkit-tap-highlight-color:\s*transparent/.test(htmlBody),
  'html sets -webkit-tap-highlight-color: transparent (removes the iOS grey tap flash)',
);
// Additive guard: the pre-existing html declarations are untouched (nothing overwritten).
assert(
  /scroll-behavior:\s*auto/.test(htmlBody) &&
    /-webkit-font-smoothing:\s*antialiased/.test(htmlBody),
  'the existing html declarations (scroll-behavior, font-smoothing) are preserved — additive only',
);

// =====================================================================
// PART 2 — accessibility INVARIANT: zoom is never disabled (WCAG 1.4.4)
// =====================================================================
console.log('\nPART 2 — user zoom preserved (WCAG 1.4.4): text-size-adjust ≠ none, no scale lock');

// The a11y-safe value is 100%, NEVER `none` (which can trap users at one size).
assert(
  !/text-size-adjust:\s*none/i.test(css),
  'text-size-adjust is 100%, never `none` (accessibility-safe — does not trap zoom)',
);

const layout = stripComments(readApp('app/layout.tsx'));
const vpMatch = layout.match(/export\s+const\s+viewport\s*:\s*Viewport\s*=\s*\{([\s\S]*?)\}/);
const vp = vpMatch ? vpMatch[1] : '';
assert(vp.length > 0, 'layout.tsx exports a typed `viewport` config');
assert(
  !/user-?scalable\s*[:=]/i.test(vp) && !/userScalable/i.test(vp),
  'viewport export never sets user-scalable=no (pinch-zoom stays enabled)',
);
assert(
  !/maximum-?scale/i.test(vp) && !/maximumScale/i.test(vp),
  'viewport export never caps maximum-scale (zoom is not limited)',
);
// The iOS-relevant viewport contract from M4/M0 is intact.
assert(
  /viewportFit:\s*'cover'/.test(vp),
  'viewport keeps viewportFit: cover (draws under the notch)',
);
assert(
  /width:\s*'device-width'/.test(vp) && /initialScale:\s*1\b/.test(vp),
  'viewport keeps width=device-width + initialScale=1',
);
assert(
  /themeColor:\s*'#050505'/.test(vp) && /colorScheme:\s*'dark'/.test(vp),
  'viewport keeps themeColor #050505 + colorScheme dark (browser chrome matches the film)',
);

// =====================================================================
// PART 3 — iOS video autoplay contract (muted + playsInline) preserved
// =====================================================================
console.log('\nPART 3 — video autoplay contract (iOS Safari policy): muted + playsInline');

const video = stripComments(read('three/photo/video-layer.tsx'));
assert(/muted:\s*true/.test(video), 'VideoLayer keeps muted: true (required for iOS autoplay)');
assert(
  /playsInline:\s*true/.test(video),
  'VideoLayer keeps playsInline: true (no forced iOS fullscreen takeover)',
);
assert(/crossOrigin:/.test(video), 'VideoLayer keeps an explicit crossOrigin (CDN-served reveal)');

// =====================================================================
// PART 4 — WebGL: NO duplicate context-loss listener; canvas config intact
// =====================================================================
console.log('\nPART 4 — WebGL context loss owned by three.js (no app duplicate) + canvas config');

function walkFiles(dir, acc) {
  if (!fs.existsSync(dir)) return acc;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, acc);
    else if (/\.(ts|tsx)$/.test(e.name)) acc.push(p);
  }
  return acc;
}
const allSrc = walkFiles(SRC, []).concat(walkFiles(path.join(ROOT, 'app'), []));
let ctxListeners = 0;
for (const f of allSrc) {
  const code = stripComments(fs.readFileSync(f, 'utf8'));
  if (/webglcontext(lost|restored)/i.test(code)) ctxListeners++;
}
assert(
  ctxListeners === 0,
  'NO app-level webglcontextlost/restored handler — three.js r182 owns recovery (no duplicate listener)',
);

const canvas = stripComments(read('three/canvas/experience-canvas.tsx'));
assert(/aria-hidden/.test(canvas), 'the persistent canvas stays aria-hidden');
assert(
  /powerPreference:\s*'high-performance'/.test(canvas),
  'canvas keeps powerPreference: high-performance (adaptive quality preserved)',
);
assert(
  /position:\s*'fixed'/.test(canvas) && /inset:\s*0/.test(canvas),
  'canvas stays position:fixed inset:0 (fills the visual viewport on mobile Safari)',
);

// =====================================================================
// PART 5 — PRESERVATION: the M0–M5 mobile / cross-browser prior art holds
// =====================================================================
console.log('\nPART 5 — preservation: the existing mobile + Ch4/Ch5 hardening is undisturbed');

assert(
  /overscroll-behavior:\s*none/.test(css),
  'globals.css still sets overscroll-behavior: none (no rubber-band glow fighting the film)',
);
assert(/:focus-visible\s*\{/.test(css), 'the M6 Ch5 keyboard focus ring is still present');
assert(
  /@media\s*\(prefers-reduced-motion:\s*reduce\)/.test(css),
  'the M6 Ch4 reduced-motion base is still present',
);

const perf = stripComments(read('systems/performance-manager.tsx'));
assert(
  /Math\.min\(window\.devicePixelRatio \|\| 1, state\.settings\.maxDpr\)/.test(perf),
  'the DPR clamp for the mobile GPU is intact (devicePixelRatio capped to the tier maxDpr)',
);

const input = stripComments(read('systems/input-manager.tsx'));
assert(
  (input.match(/\{\s*passive:\s*true\s*\}/g) || []).length >= 2,
  'input-manager still registers its touch/orientation listeners as passive (no scroll jank)',
);

const ceremony = stripComments(read('lib/enter-ceremony.ts'));
assert(
  /requestPermission/.test(ceremony) && /DeviceOrientation/.test(ceremony),
  'the iOS 13+ DeviceOrientation.requestPermission ceremony is intact (gyro gated behind the tap)',
);

const dock = stripComments(read('components/conversion/conversion-express-dock.tsx'));
const info = stripComments(read('components/conversion/conversion-info-trigger.tsx'));
assert(
  /-webkit-backdrop-filter:/.test(dock),
  'express dock keeps -webkit-backdrop-filter (Safari honors the blur)',
);
assert(
  /-webkit-backdrop-filter:/.test(info),
  'info trigger keeps -webkit-backdrop-filter (Safari honors the blur)',
);

// --- Tally -----------------------------------------------------------------------
console.log('');
if (failures === 0) {
  console.log('ALL M6 CHUNK-6 CROSS-BROWSER SMOKE ASSERTIONS PASSED');
  process.exit(0);
} else {
  console.error(`${failures} assertion(s) FAILED`);
  process.exit(1);
}
