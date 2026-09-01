/* eslint-disable */
// Offline runtime smoke for the M7 FOLLOW-ON — ARRIVAL HERO, VIDEO-ONLY REVISION.
//
// The first hero-video pass cover-cropped the 9:16 source to 16:9, which sliced the
// coach's body wrong on-device and was rejected. This revision makes the Arrival hero
// VIDEO-ONLY for the whole experience: the uploaded clip (coach.MOV) is composited
// full-height + undistorted over a blurred, darkened surround DERIVED FROM THE VIDEO
// ITSELF (scripts/m7-hero-video.py), baked to a true 16:9 file so it still drops onto
// the existing 16:9 plane with no render-code aspect change. There is NO video→photo
// cross-dissolve any more; the old side-profile 2.5D plate is not part of the normal-
// motion hero at all (it may remain in the codebase, but is never shown during play).
//
// The real render — playback, on-screen framing, the play-once hold, mobile, live
// reduced-motion toggle — is verified on the user's Mac (a static scan can't run
// WebGL / decode video). What THIS smoke pins is the deterministic, offline-checkable
// contracts so they can't drift:
//
//   PART 1  the manifest's hero-reveal.video is the real per-tier production video
//           (role/colorSpace intact; 3 DISTINCT 16:9 files; high stays 1280×720 so the
//           M6 memory/eviction/preload math is untouched; files exist; bytes match) AND
//           a real per-tier hero-reveal.poster asset exists (the video-derived still).
//   PART 2  each delivered mp4 is web-ready + honest (pure-Node MP4 box scan, NO ffmpeg
//           dep): +faststart (moov before mdat → first frame decodes early); a VIDEO
//           track is present; and NO audio track and NO timecode/data track remain.
//   PART 3  photo-system.tsx is VIDEO-ONLY: the hero is resolved via chapter.video +
//           chapter.poster (NOT the old color/depth/mask plates); there is NO cross-
//           dissolve (no photo.blend); it composes VideoLayer + StillLayer (never
//           PhotoLayer); each layer has its own Suspense so the poster paints early;
//           and under reduced motion the video is NOT mounted (can't autoplay) while
//           the video-derived poster still carries the hero.
//   PART 4  no new video system: the VideoLayer plane is still the hardcoded 16:9
//           [12, 6.75]; it keeps muted + playsInline; it PLAYS ONCE (loop: false) and
//           gates opacity on real frame readiness (no white flash); it no longer
//           references reducedMotion (handled at the mount boundary); and there is
//           exactly ONE useVideoTexture in the whole codebase (no 2nd video driver).
//   PART 5  the poster is a video-derived still on the same plane, mounted just behind
//           the reveal (StillLayer via useTexture, z=-0.11), ref-driven opacity.

const path = require('path');
const fs = require('fs');
const Module = require('module');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const PUBLIC = path.join(ROOT, 'public');

// --- @/ alias + on-the-fly TS transpile (same technique as the m1–m7 smokes) -----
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

// Strip // and /* */ comments but KEEP string/template literals (we test CODE,
// not prose) — same minimal scanner shape as the other smokes.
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
const pub = (url) => path.join(PUBLIC, url.replace(/^\//, ''));

// --- The REAL manifest + resolver (test the parsed objects, not a regex) ----------
const { manifests } = require('@/content/manifest');
const { resolveAssetUrl } = require('@/content/resolve-asset');

// --- Pure-Node MP4 inspector (no ffmpeg): faststart + which track handlers exist --
// +faststart puts the (small) `moov` metadata box BEFORE the big `mdat` payload, so
// we scan only the header region [start, mdat) — that region holds every track's
// `hdlr` box (handler type 'vide' / 'soun' / 'tmcd') and none of the compressed
// samples, so a substring test there can't false-positive off the video payload.
function mp4Info(absPath) {
  const buf = fs.readFileSync(absPath);
  const moovIdx = buf.indexOf('moov');
  const mdatIdx = buf.indexOf('mdat');
  const faststart = moovIdx !== -1 && (mdatIdx === -1 || moovIdx < mdatIdx);
  const headerEnd = mdatIdx > 0 ? mdatIdx : Math.min(buf.length, 262144);
  const header = buf.slice(0, headerEnd);
  return {
    faststart,
    hasVideoTrack: header.includes('vide'),
    hasAudioTrack: header.includes('soun'),
    hasTimecodeTrack: header.includes('tmcd'),
  };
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

console.log(
  '\nM7 follow-on · ARRIVAL HERO — VIDEO-ONLY revision (per-tier video + video-derived poster)\n',
);

// =====================================================================
// PART 1 — manifest wired to the real per-tier production video + poster
// =====================================================================
console.log('PART 1 — hero-reveal.video + hero-reveal.poster are real per-tier assets');

const arrival = manifests.arrival;
assert(!!arrival && arrival.chapter === 'arrival', 'arrival chapter manifest still exists');
assert(
  arrival.estimatedMemoryMb === 19,
  `arrival estimatedMemoryMb unchanged (19) — video-only swap did not touch the M6 memory math (got ${arrival && arrival.estimatedMemoryMb})`,
);

const byId = Object.fromEntries((arrival ? arrival.assets : []).map((a) => [a.id, a]));
const video = byId['hero-reveal.video'];
assert(!!video, "arrival still declares the 'hero-reveal.video' asset (id preserved)");
assert(video && video.role === 'video', "hero-reveal.video role is still 'video'");
assert(video && video.colorSpace === 'srgb', 'hero-reveal.video colorSpace is still srgb');

const TIERS = ['high', 'medium', 'low'];
const EXPECT = {
  high: { w: 1280, h: 720 },
  medium: { w: 960, h: 540 },
  low: { w: 640, h: 360 },
};
const variants = video ? video.variants : [];
assert(variants.length === 3, 'hero-reveal.video has three tier variants');
const tierset = new Set(variants.map((v) => v.tier));
assert(
  TIERS.every((t) => tierset.has(t)),
  'hero-reveal.video covers high+medium+low',
);
const urls = new Set(variants.map((v) => v.url));
assert(
  urls.size === 3,
  'each tier points at a DISTINCT file (true per-tier, mobile downloads less)',
);
for (const v of variants) {
  const e = EXPECT[v.tier];
  assert(
    v.width === e.w && v.height === e.h,
    `${v.tier} is ${e.w}×${e.h} (declared ${v.width}×${v.height})`,
  );
  // Every delivered frame is a true 16:9 (the portrait subject is composited full-
  // height over a video-derived surround, so the FILE is 16:9 — no squish, no crop).
  assert(
    Math.abs(v.width / v.height - 16 / 9) < 1e-6,
    `${v.tier} is a true 16:9 frame (${v.width}/${v.height})`,
  );
}
// High tier stays 1280×720 → width×height×4 (the memory estimate driver) is identical
// to the previous reveal, which is WHY estimatedMemoryMb could stay 19.
assert(
  EXPECT.high.w === 1280 && EXPECT.high.h === 720,
  'high tier is still 1280×720 (memory/eviction/preload math is byte-identical)',
);
// Resolver points at the real production files (not the old placeholder reveal).
assert(
  resolveAssetUrl('hero-reveal.video', 'high') ===
    '/assets/videos/coach_arrival_hero_video_high.mp4',
  'hero-reveal.video high resolves to the real production mp4',
);
assert(
  resolveAssetUrl('hero-reveal.video', 'low') !== resolveAssetUrl('hero-reveal.video', 'high'),
  'low tier resolves to a smaller, DIFFERENT file (mobile/low downloads less)',
);
assert(
  !variants.some((v) => /coach_arrival_hero_reveal/.test(v.url)),
  'the placeholder fade-up reveal is no longer wired (replaced by the real clip)',
);

// Bytes on disk match the manifest exactly (the manifest does not lie about weight).
for (const v of variants) {
  const p = pub(v.url);
  const exists = fs.existsSync(p);
  assert(exists, `${v.tier} video file exists on disk (${v.url})`);
  if (exists) {
    const real = fs.statSync(p).size;
    assert(
      real === v.bytes,
      `${v.tier} video declared bytes match disk — manifest ${v.bytes.toLocaleString()} vs disk ${real.toLocaleString()}`,
    );
  }
}

// --- The video-derived poster (new asset; loading backing + reduced-motion still) ---
const poster = byId['hero-reveal.poster'];
assert(!!poster, "arrival declares the 'hero-reveal.poster' asset (the video-derived still)");
assert(
  poster && poster.role === 'color',
  "hero-reveal.poster role is 'color' (loads through the standard image path, not a 2nd video)",
);
assert(poster && poster.colorSpace === 'srgb', 'hero-reveal.poster colorSpace is srgb');
const pv = poster ? poster.variants : [];
assert(pv.length === 3, 'hero-reveal.poster has three tier variants');
assert(new Set(pv.map((v) => v.url)).size === 3, 'each poster tier is a DISTINCT file');
for (const v of pv) {
  const e = EXPECT[v.tier];
  // The poster is a FRAME of the composited video, so it shares the video's exact
  // per-tier dimensions (identical framing → seamless backing behind the reveal).
  assert(
    v.width === e.w && v.height === e.h,
    `poster ${v.tier} is ${e.w}×${e.h} — same frame size as the video (${v.width}×${v.height})`,
  );
}
assert(
  pv.every((v) => /coach_arrival_hero_poster/.test(v.url)),
  'poster points at the video-derived poster frames (never the old side-profile photograph)',
);
for (const v of pv) {
  const p = pub(v.url);
  const exists = fs.existsSync(p);
  assert(exists, `poster ${v.tier} file exists on disk (${v.url})`);
  if (exists) {
    const real = fs.statSync(p).size;
    assert(
      real === v.bytes,
      `poster ${v.tier} declared bytes match disk — manifest ${v.bytes.toLocaleString()} vs disk ${real.toLocaleString()}`,
    );
  }
}
assert(
  resolveAssetUrl('hero-reveal.poster', 'high') ===
    '/assets/photos/coach_arrival_hero_poster_high.jpg',
  'hero-reveal.poster high resolves to the real video-derived poster jpg',
);

// =====================================================================
// PART 2 — each mp4 is web-ready + honest (faststart, video-only)
// =====================================================================
console.log('\nPART 2 — delivered mp4s: +faststart, video track present, audio+data stripped');

for (const v of variants) {
  const p = pub(v.url);
  if (!fs.existsSync(p)) continue;
  const info = mp4Info(p);
  assert(info.faststart, `${v.tier}: +faststart (moov before mdat → first frame decodes early)`);
  assert(info.hasVideoTrack, `${v.tier}: has a video track`);
  assert(!info.hasAudioTrack, `${v.tier}: NO audio track (source PCM audio was stripped)`);
  assert(
    !info.hasTimecodeTrack,
    `${v.tier}: NO timecode/data track (the iPhone data stream was dropped)`,
  );
}

// =====================================================================
// PART 3 — photo-system.tsx is VIDEO-ONLY (no cross-dissolve, no photo plate)
// =====================================================================
console.log('\nPART 3 — photo-system is video-only; reduced motion shows the video-derived still');

const photoSystem = stripComments(read('three/photo/photo-system.tsx'));
assert(
  /useAppStore\(\s*\(s\)\s*=>\s*s\.reducedMotion\s*\)/.test(photoSystem),
  'photo-system SUBSCRIBES to reducedMotion (live OS toggle re-renders → swaps layers)',
);
// Hero is resolved via the video + poster slots ONLY.
assert(
  /chapter\??\.video/.test(photoSystem) && /resolveAssetUrl\(\s*videoRef\.id/.test(photoSystem),
  'video resolved via chapter.video → resolveAssetUrl (manifest is the only swap point)',
);
assert(
  /chapter\??\.poster/.test(photoSystem) && /resolveAssetUrl\(\s*posterRef\.id/.test(photoSystem),
  'poster resolved via chapter.poster → resolveAssetUrl (the video-derived still)',
);
// The old 2.5D plate resolution is GONE from the hero (video-only).
assert(
  !/\.color\b/.test(photoSystem) && !/\.depth\b/.test(photoSystem) && !/\.mask\b/.test(photoSystem),
  'hero no longer resolves the old color/depth/mask plates (video-only, not a 2.5D composite)',
);
// No cross-dissolve: the photo.blend hand-off is gone entirely.
assert(
  !/\bblend\b/.test(photoSystem),
  'NO cross-dissolve — photo.blend is gone from the hero (video → video → video, no video→photo hand-off)',
);
// Reduced motion: the video is not mounted at all; the poster still carries the hero.
assert(
  /const\s+useVideo\s*=\s*!reducedMotion\s*&&/.test(photoSystem),
  'under reduced motion the VideoLayer is NOT mounted (useVideo gated on !reducedMotion) → it can never autoplay',
);
assert(
  /const\s+usePoster\s*=/.test(photoSystem),
  'the poster still mounts (usePoster) — the loading backing under normal motion AND the calm hero under reduced motion',
);
assert(
  /posterOpacity\.current\s*=\s*emergence/.test(photoSystem),
  'poster opacity tracks emergence (fades up from black identically in both motion modes)',
);
assert(
  /videoOpacity\.current\s*=\s*reducedMotion\s*\?\s*0\s*:\s*emergence/.test(photoSystem),
  'video opacity is emergence under normal motion, forced 0 (and unmounted) under reduced motion',
);
// Composes VideoLayer + StillLayer, NEVER PhotoLayer.
assert(
  /<VideoLayer/.test(photoSystem) && /<StillLayer/.test(photoSystem),
  'composes VideoLayer + StillLayer (the reveal + its video-derived still)',
);
assert(
  !/<PhotoLayer/.test(photoSystem),
  'the hero no longer mounts <PhotoLayer> (the old side-profile plate is not the normal-motion hero)',
);
// Each layer has its own Suspense boundary so the small poster paints before the video.
assert(
  (photoSystem.match(/<Suspense/g) || []).length >= 2,
  'each layer sits in its OWN Suspense boundary (poster paints independently of the heavier video)',
);

// =====================================================================
// PART 4 — no new video system; crop baked; play-once; readiness-gated
// =====================================================================
console.log('\nPART 4 — video-layer: baked plane, play-once, readiness-gated, one useVideoTexture');

const videoLayer = stripComments(read('three/photo/video-layer.tsx'));
assert(
  /planeGeometry[\s\S]*?\[\s*12\s*,\s*6\.75\s*\]/.test(videoLayer) ||
    /args=\{\[\s*12\s*,\s*6\.75\s*\]\}/.test(videoLayer),
  'VideoLayer plane is still the hardcoded 16:9 [12, 6.75] (composite baked in transcode, no aspect code change)',
);
assert(
  /muted:\s*true/.test(videoLayer) && /playsInline:\s*true/.test(videoLayer),
  'video-layer keeps muted + playsInline (iOS autoplay contract intact)',
);
// PLAY ONCE, hold the final frame — the reel does not loop cleanly.
assert(
  /loop:\s*false/.test(videoLayer),
  'video-layer PLAYS ONCE (loop: false) — no visible jump back to frame 0 on the non-looping reel',
);
// Reduced motion is now a MOUNT decision in photo-system, not a loop flag here.
assert(
  !/reducedMotion/.test(videoLayer),
  'video-layer no longer references reducedMotion (calm hero is enforced by not mounting this layer at all)',
);
// Readiness gate: opacity stays 0 until a real decoded frame exists → no white flash.
assert(
  /readyState\s*>=\s*2/.test(videoLayer) && /currentTime\s*>\s*0/.test(videoLayer),
  'video-layer gates on real frame readiness (readyState>=2 && currentTime>0) → no undecoded/white flash',
);
assert(
  /ready\.current\s*\?\s*opacityRef\.current\s*:\s*0/.test(videoLayer),
  'until the first decoded frame the material is forced transparent (the poster shows behind)',
);

// Exactly ONE file CALLS useVideoTexture(...) → one video driver/controller, no
// second video system. (Counting call-sites, not raw tokens: the sole file also
// imports the symbol, which is not a second driver.)
function walk(dir, acc) {
  if (!fs.existsSync(dir)) return acc;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (/\.(ts|tsx)$/.test(e.name)) acc.push(p);
  }
  return acc;
}
let videoDriverFiles = 0;
let useVideoTextureCalls = 0;
for (const f of walk(SRC, [])) {
  const code = stripComments(fs.readFileSync(f, 'utf8'));
  const calls = code.match(/useVideoTexture\s*\(/g);
  if (calls) {
    videoDriverFiles++;
    useVideoTextureCalls += calls.length;
  }
}
assert(
  videoDriverFiles === 1 && useVideoTextureCalls === 1,
  `exactly ONE file calls useVideoTexture once (no 2nd video system) — ${videoDriverFiles} file(s), ${useVideoTextureCalls} call(s)`,
);

// =====================================================================
// PART 5 — the poster is a video-derived still on the same plane, behind the reveal
// =====================================================================
console.log('\nPART 5 — StillLayer: same 16:9 plane, one hair behind the video, ref-driven');

const stillLayer = stripComments(read('three/photo/still-layer.tsx'));
assert(
  /useTexture\s*\(/.test(stillLayer),
  'StillLayer loads the poster via useTexture (standard image path in its own Suspense)',
);
assert(
  /args=\{\[\s*12\s*,\s*6\.75\s*\]\}/.test(stillLayer),
  'StillLayer is the SAME 16:9 [12, 6.75] plane as the video (identical framing)',
);
assert(
  /position=\{\[\s*0\s*,\s*0\s*,\s*-0\.11\s*\]\}/.test(stillLayer),
  'StillLayer sits one hair BEHIND the reveal (z=-0.11 vs the video -0.10) so the video reads in front',
);
assert(
  /opacityRef\.current/.test(stillLayer),
  'StillLayer opacity is ref-driven by the PhotoSystem (no re-render on scroll)',
);
// No second video driver hiding in the still layer.
assert(
  !/useVideoTexture/.test(stillLayer),
  'StillLayer is a still image (no video decode) — it is a poster, not a second clip',
);

// --- Tally -----------------------------------------------------------------------
console.log('');
if (failures === 0) {
  console.log('ALL M7 HERO-VIDEO (VIDEO-ONLY) SMOKE ASSERTIONS PASSED');
  process.exit(0);
} else {
  console.error(`${failures} M7 HERO-VIDEO (VIDEO-ONLY) SMOKE ASSERTION(S) FAILED`);
  process.exit(1);
}
