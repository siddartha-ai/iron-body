/* eslint-disable */
// Offline runtime smoke for M7 — REAL ASSET INTEGRATION / ART-DIRECTION.
//
// M7 wires the authorized side-profile-under-spotlight production photograph into
// the ARRIVAL hero's PhotoLayer plate set (color + depth + mask) and reveal video,
// by editing the ASSET MANIFEST ONLY (src/content/manifest.ts) — no new image
// system, no second manifest, no content-slot or component change. The other four
// authorized photographs are staged as graded masters (unwired: no confident M7
// role yet). scripts/m7-ingest.py is the deterministic offline pipeline that
// produced every file.
//
// LATER REVISION (2026-08-24 — VIDEO-ONLY hero): the arrival RUNTIME hero was changed
// to be video-only — the reveal video + a video-derived poster still — so the 2.5D
// plate set is no longer the on-screen hero. The plate DATA + files REMAIN (this smoke
// still verifies them as real, aligned, honest asset integration), and the photo-layer
// COMPONENT contract is untouched; only photo-system's consumption changed. The
// video-only runtime contracts live in m7-hero-video-smoke.cjs.
//
// The real render — grade on-screen, parallax feel, mobile — is verified on the user's
// Mac (a static scan can't run WebGL). What this smoke pins is the deterministic,
// offline-checkable CONTRACTS so they can't drift:
//
//   PART 1  the arrival manifest is wired to the real per-tier plates (ids/roles/
//           colorSpaces intact; 3 distinct tiers each; high stays 1536×2048 so the
//           M6 memory math is untouched; estimatedMemoryMb unchanged; audio intact).
//   PART 2  every wired URL exists on disk AND the manifest's declared bytes equal
//           the real file bytes (the manifest does not lie about what ships).
//   PART 3  the Golden Rule, dimensionally: per tier, color/depth/mask are the SAME
//           w×h and every plate is the locked 3:4 PLANE_ASPECT; depth+mask are
//           single-channel PNG data maps, color is JPEG. (Header parse, no deps.)
//   PART 4  the locked contracts M7 must respect are still present: photo-layer's
//           PLANE_ASPECT + sRGB-color / NoColorSpace-data mapping + the [color,depth,
//           mask] plate triple (the COMPONENT is untouched); exactly ONE ManifestMap.
//           NOTE: the video-only revision deliberately rewired photo-system to a video
//           + video-derived-poster hero, so this part now verifies photo-system reads
//           chapter.video/.poster and no longer mounts the plate — the plate DATA still
//           ships (PART 1); it just isn't the runtime hero, and the video plays once.
//   PART 5  the four non-hero photographs are staged as masters (present) and are
//           NOT wired into the manifest (honest "unused, not discarded"); the old
//           M1 placeholder files remain for the still-placeholder M3+ chapters.

const path = require('path');
const fs = require('fs');
const Module = require('module');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const PUBLIC = path.join(ROOT, 'public');

// --- @/ alias + on-the-fly TS transpile (same technique as the m1–m6 smokes) -----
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

// Strip comments but KEEP string/template literals (test CODE, not prose).
function stripComments(src) {
  let out = '';
  let s = 'code';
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

// --- The REAL manifest + resolver (test the parsed objects, not a regex) ----------
const { manifests } = require('@/content/manifest');
const { resolveAssetUrl } = require('@/content/resolve-asset');

// --- Image header parsers (pure Node, no decode, no dependencies) -----------------
// PNG: 8-byte sig, then IHDR: width@16 height@20 (BE uint32), colorType@25
//   (0=grayscale, 2=RGB, 3=palette, 4=gray+alpha, 6=RGBA).
function pngInfo(buf) {
  if (buf.length < 26 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  return {
    format: 'png',
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    colorType: buf[25],
  };
}
// JPEG: walk segments from offset 2; SOF markers carry height/width/components.
function jpegInfo(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let o = 2;
  const SOF = new Set([
    0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
  ]);
  while (o + 9 < buf.length) {
    if (buf[o] !== 0xff) {
      o++;
      continue;
    }
    const marker = buf[o + 1];
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      o += 2;
      continue;
    }
    const len = buf.readUInt16BE(o + 2);
    if (SOF.has(marker)) {
      return {
        format: 'jpeg',
        height: buf.readUInt16BE(o + 5),
        width: buf.readUInt16BE(o + 7),
        components: buf[o + 9],
      };
    }
    o += 2 + len;
  }
  return null;
}
function imgInfo(absPath) {
  const buf = fs.readFileSync(absPath);
  return /\.png$/i.test(absPath) ? pngInfo(buf) : jpegInfo(buf);
}
// Resolve a manifest '/assets/...' URL to its file on disk.
const pub = (url) => path.join(PUBLIC, url.replace(/^\//, ''));

let failures = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error('  ✗ ' + msg);
    failures++;
  } else {
    console.log('  ✓ ' + msg);
  }
}

console.log('\nM7 · REAL ASSET INTEGRATION — arrival hero wired to real photography\n');

// =====================================================================
// PART 1 — arrival manifest wired to the real per-tier plates
// =====================================================================
console.log('PART 1 — arrival manifest wiring (ids/roles/colorSpaces/tiers/memory)');

const arrival = manifests.arrival;
assert(!!arrival && arrival.chapter === 'arrival', 'arrival chapter manifest still exists');
assert(
  arrival.estimatedMemoryMb === 19,
  `arrival estimatedMemoryMb is unchanged (19) — the M6 eviction/budget math is untouched (got ${arrival && arrival.estimatedMemoryMb})`,
);

const byId = Object.fromEntries((arrival ? arrival.assets : []).map((a) => [a.id, a]));

// The plate set + video + audio ids are all still present (nothing dropped/renamed).
for (const id of [
  'coach-hero.color',
  'coach-hero.depth',
  'coach-hero.mask',
  'hero-reveal.video',
  'heartbeat.audio',
]) {
  assert(!!byId[id], `arrival still declares the '${id}' asset (id preserved)`);
}

// Roles + colorSpaces match the locked shader contract (color=sRGB; depth/mask=linear).
assert(byId['coach-hero.color'].role === 'color', "coach-hero.color role is 'color'");
assert(
  byId['coach-hero.color'].colorSpace === 'srgb',
  'coach-hero.color is sRGB (matches SRGBColorSpace in photo-layer)',
);
assert(
  byId['coach-hero.depth'].role === 'depth' && byId['coach-hero.depth'].colorSpace === 'linear',
  'coach-hero.depth is role depth + linear (NoColorSpace data map)',
);
assert(
  byId['coach-hero.mask'].role === 'mask' && byId['coach-hero.mask'].colorSpace === 'linear',
  'coach-hero.mask is role mask + linear (NoColorSpace data map)',
);
assert(byId['hero-reveal.video'].role === 'video', "hero-reveal.video role is still 'video'");

// The three PLATE assets are now TRUE per-tier (three DISTINCT files), and the high
// tier keeps 1536×2048 (so width×height×4 → the M6 memory estimate is unchanged).
const TIERS = ['high', 'medium', 'low'];
const EXPECT_DIMS = { high: [1536, 2048], medium: [1152, 1536], low: [768, 1024] };
for (const id of ['coach-hero.color', 'coach-hero.depth', 'coach-hero.mask']) {
  const variants = byId[id].variants;
  assert(variants.length === 3, `${id} has three tier variants`);
  const tierset = new Set(variants.map((v) => v.tier));
  assert(
    TIERS.every((t) => tierset.has(t)),
    `${id} covers high+medium+low`,
  );
  const urls = new Set(variants.map((v) => v.url));
  assert(urls.size === 3, `${id} points each tier at a DISTINCT file (true per-tier, not shared)`);
  for (const v of variants) {
    const [w, h] = EXPECT_DIMS[v.tier];
    assert(
      v.width === w && v.height === h,
      `${id} ${v.tier} is ${w}×${h} (declared ${v.width}×${v.height})`,
    );
  }
}
// High-tier dims specifically drive the memory estimate → guard them by name.
assert(
  resolveAssetUrl('coach-hero.color', 'high') ===
    '/assets/photos/coach_arrival_hero_color_high.jpg',
  'coach-hero.color high resolves to the real production hero JPEG',
);
assert(
  resolveAssetUrl('coach-hero.color', 'medium') !== resolveAssetUrl('coach-hero.color', 'high'),
  'medium tier resolves to a smaller, DIFFERENT file (mobile downloads less)',
);

// Audio is untouched (M7 added no audio; the M5 heartbeat bed is byte-for-byte the same).
assert(
  byId['heartbeat.audio'].variants.every((v) => v.url === '/assets/audio/heartbeat.m4a'),
  'heartbeat.audio is untouched (M5 audio bed preserved, no new audio in M7)',
);

// =====================================================================
// PART 2 — every wired URL exists on disk + declared bytes == real bytes
// =====================================================================
console.log('\nPART 2 — on-disk existence + byte integrity (manifest does not lie)');

const wired = [
  byId['coach-hero.color'],
  byId['coach-hero.depth'],
  byId['coach-hero.mask'],
  byId['hero-reveal.video'],
];
for (const asset of wired) {
  for (const v of asset.variants) {
    const p = pub(v.url);
    const exists = fs.existsSync(p);
    assert(exists, `${asset.id} ${v.tier} file exists on disk (${v.url})`);
    if (exists) {
      const real = fs.statSync(p).size;
      assert(
        real === v.bytes,
        `${asset.id} ${v.tier} declared bytes match disk — manifest ${v.bytes.toLocaleString()} vs disk ${real.toLocaleString()}`,
      );
    }
  }
}
// The video-derived poster ships alongside the video (the loading backing + the
// reduced-motion still). VIDEO-ONLY revision: the poster is now a real per-tier asset
// (hero-reveal.poster), so verify the resolved high-tier file exists on disk.
assert(
  fs.existsSync(pub(resolveAssetUrl('hero-reveal.poster', 'high'))),
  'the video-derived poster frame exists on disk (coach_arrival_hero_poster_high.jpg)',
);

// =====================================================================
// PART 3 — the Golden Rule, dimensionally: aligned + correct channel type
// =====================================================================
console.log('\nPART 3 — Golden Rule: per-tier color/depth/mask aligned + 3:4 + right formats');

for (const tier of TIERS) {
  const cInfo = imgInfo(pub(resolveAssetUrl('coach-hero.color', tier)));
  const dInfo = imgInfo(pub(resolveAssetUrl('coach-hero.depth', tier)));
  const mInfo = imgInfo(pub(resolveAssetUrl('coach-hero.mask', tier)));
  assert(!!cInfo && !!dInfo && !!mInfo, `${tier}: all three plate headers parse`);
  if (cInfo && dInfo && mInfo) {
    // Same pixel grid → the mask/depth edge lands exactly on the color edge in UV.
    assert(
      cInfo.width === dInfo.width &&
        cInfo.height === dInfo.height &&
        cInfo.width === mInfo.width &&
        cInfo.height === mInfo.height,
      `${tier}: color/depth/mask share one ${cInfo.width}×${cInfo.height} grid (Golden Rule alignment)`,
    );
    // The locked PLANE_ASPECT is 3:4 (w/h = 0.75).
    assert(
      Math.abs(cInfo.width / cInfo.height - 0.75) < 1e-6,
      `${tier}: plate is the locked 3:4 aspect (${cInfo.width}/${cInfo.height})`,
    );
    // Color is JPEG (3-channel sRGB); depth + mask are single-channel PNG data maps.
    assert(cInfo.format === 'jpeg', `${tier}: color is JPEG`);
    assert(
      dInfo.format === 'png' && dInfo.colorType === 0,
      `${tier}: depth is a single-channel (grayscale) PNG`,
    );
    assert(
      mInfo.format === 'png' && mInfo.colorType === 0,
      `${tier}: mask is a single-channel (grayscale) PNG`,
    );
  }
}

// =====================================================================
// PART 4 — locked contracts M7 must respect are still present
// =====================================================================
console.log('\nPART 4 — locked contract preservation (no locked system rewritten)');

const photoLayer = stripComments(read('three/photo/photo-layer.tsx'));
assert(
  /PLANE_ASPECT\s*=\s*1536\s*\/\s*2048/.test(photoLayer),
  'photo-layer PLANE_ASPECT is still 1536/2048 (my high plate matches it exactly)',
);
assert(
  /SRGBColorSpace/.test(photoLayer) && /NoColorSpace/.test(photoLayer),
  'photo-layer still maps color→SRGBColorSpace and data maps→NoColorSpace (unchanged)',
);
assert(
  /useTexture\(\[/.test(photoLayer),
  'photo-layer still loads the [color, depth, mask] plate triple (contract intact)',
);

const photoSystem = stripComments(read('three/photo/photo-system.tsx'));
// VIDEO-ONLY revision: photo-system was DELIBERATELY rewired to a video + video-derived
// poster hero. It now resolves the hero through chapter.video + chapter.poster (the
// manifest is still the single swap point) and no longer mounts the 2.5D plate — even
// though the plate DATA still ships in the manifest (PART 1) and its component contract
// is intact (above). This asserts the new consumption so it can't silently drift back.
assert(
  /chapter\??\.video/.test(photoSystem) && /chapter\??\.poster/.test(photoSystem),
  'photo-system resolves the hero via chapter.video + chapter.poster (VIDEO-ONLY; manifest still the swap point)',
);
assert(
  /resolveAssetUrl\(/.test(photoSystem),
  'photo-system still resolves through resolveAssetUrl (no hardcoded path, no second resolver)',
);
assert(
  !/<PhotoLayer/.test(photoSystem),
  'photo-system no longer mounts the 2.5D <PhotoLayer> as the hero (plate data remains in the manifest, just not shown)',
);

// The reveal PLAYS ONCE and holds its final frame — the uploaded reel does not loop
// cleanly, so looping would snap back visibly. (Superseded the M6 loop=!reducedMotion
// guard: reduced motion now doesn't mount the video at all — see m7-hero-video-smoke.)
const videoLayer = stripComments(read('three/photo/video-layer.tsx'));
assert(
  /loop:\s*false/.test(videoLayer),
  'video-layer plays ONCE (loop: false) and holds its final frame (non-looping reel; no jump to frame 0)',
);
assert(
  /muted:\s*true/.test(videoLayer) && /playsInline:\s*true/.test(videoLayer),
  'video-layer keeps muted + playsInline (iOS autoplay contract intact)',
);

// Exactly ONE ManifestMap in the codebase — M7 created no second asset system.
function walk(dir, acc) {
  if (!fs.existsSync(dir)) return acc;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (/\.(ts|tsx)$/.test(e.name)) acc.push(p);
  }
  return acc;
}
let manifestMaps = 0;
for (const f of walk(SRC, [])) {
  const code = stripComments(fs.readFileSync(f, 'utf8'));
  if (/:\s*ManifestMap\s*=/.test(code)) manifestMaps++;
}
assert(
  manifestMaps === 1,
  `exactly ONE ManifestMap in src (no second manifest) — found ${manifestMaps}`,
);

// =====================================================================
// PART 5 — the four non-hero photos are staged (masters) but UNWIRED
// =====================================================================
console.log('\nPART 5 — non-hero photos staged as masters, not forced into the site');

const MASTERS = [
  'coach_outdoor_frontlat_master.jpg',
  'coach_stage_backpose_master.jpg',
  'coach_stage_frontpose_master.jpg',
  'coach_outdoor_archway_master.jpg',
];
for (const m of MASTERS) {
  const p = path.join(PUBLIC, 'assets/photos/masters', m);
  assert(fs.existsSync(p) && fs.statSync(p).size > 0, `master staged on disk: ${m}`);
}
// "Unwired" = no manifest asset URL points into the masters folder.
const allUrls = [];
for (const chap of Object.values(manifests)) {
  for (const a of chap.assets) for (const v of a.variants) allUrls.push(v.url);
}
assert(
  !allUrls.some((u) => /masters\//.test(u)),
  'no manifest entry references the masters folder (staged, not forced into a slot)',
);

// The old M1 placeholder files remain for the still-placeholder M3+ chapters.
for (const p of [
  'assets/photos/coach-hero.color.png',
  'assets/depth/coach-hero.depth.png',
  'assets/masks/coach-hero.mask.png',
  'assets/videos/hero-reveal.mp4',
]) {
  assert(
    fs.existsSync(path.join(PUBLIC, p)),
    `M1 placeholder retained for the unwired M3+ chapters: ${p}`,
  );
}
// And those placeholder chapters still resolve to them (arrival is the ONLY rewire).
assert(
  resolveAssetUrl('discipline-training.color', 'high') === '/assets/photos/coach-hero.color.png',
  'discipline (unwired) still resolves to the M1 placeholder — only arrival was rewired',
);

// --- Tally -----------------------------------------------------------------------
console.log('');
if (failures === 0) {
  console.log('ALL M7 ASSET-INTEGRATION SMOKE ASSERTIONS PASSED');
  process.exit(0);
} else {
  console.error(`${failures} assertion(s) FAILED`);
  process.exit(1);
}
