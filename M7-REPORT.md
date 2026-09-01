# M7 — REAL ASSET INTEGRATION / ART-DIRECTION — FINAL REPORT

**Milestone:** M7 (supersedes completed M6)
**Date:** 2026-08-18
**Approach chosen by you:** *Stage masters + wire hero now* · hero = *Side profile under spotlight*
**Result:** Arrival hero wired to real photography via the **asset manifest only**. Offline gate green; 21/21 active smokes pass. M0–M6 intact. **M8 NOT started.**

---

## ASSET-INTEGRITY REPORT

Every wired manifest entry was checked against the file on disk by the new
`scripts/m7-asset-smoke.cjs` (93 assertions, all passing):

- **Existence** — all 10 wired files (9 plate variants + reveal video) exist in `public/assets`; the reveal poster also present.
- **Byte integrity** — the manifest's declared `bytes` equals the real file size for every variant (no drift; the manifest doesn't lie about what ships).
- **Dimensional Golden Rule** — for each tier, color/depth/mask share one identical pixel grid, so the mask edge lands exactly on the depth/color edge in UV space. Depth was built *from* the cropped mask, so it is aligned by construction.
- **Aspect** — every plate is the locked 3:4 `PLANE_ASPECT` (1536/2048, 1152/1536, 768/1024).
- **Channel type** — color is 3-channel JPEG (sRGB); depth + mask are single-channel (grayscale) PNG data maps (linear / `NoColorSpace`).
- **No fabrication** — only the 5 uploaded photographs were used; no stock, no generated people, no invented before/after, no identity edits. Processing was limited to grade / mask / focal-crop / resize / format-convert / a conservative machine relief-depth (all allowed pipeline treatments).

---

## FINAL REPORT (16 fields)

### 1. Files created
- `scripts/m7-ingest.py` — deterministic offline ingest/art-direction pipeline (grade → mask → focal-crop to 3:4 → relief-depth → per-tier resize → reveal video → masters).
- `scripts/m7-asset-smoke.cjs` — M7 asset-integration smoke (93 assertions).
- `memory/.../project_coach_website_m7_build.md` — milestone memory.

### 2. Files modified
- `src/content/manifest.ts` — the **only** source change. The 4 arrival plate/video entries now point at true per-tier real files; the arrival docstring was updated. Ids, high-tier dims (1536×2048), `estimatedMemoryMb: 19`, and `heartbeat.audio` are **unchanged**.
- `scripts/m3-content-smoke.cjs` — 1 assertion updated: arrival color now resolves to the real M7 JPEG (was asserting the M1 placeholder). The content-side lock (same `coach-hero` ref, same `hero-reveal.video` ref) still holds.

### 3. Production assets added (`public/assets/`)
| Role | high | medium | low |
|---|---|---|---|
| color (JPEG sRGB) | 1536×2048, 157,744 B | 1152×1536, 102,119 B | 768×1024, 54,845 B |
| depth (PNG-L) | 1536×2048, 144,748 B | 1152×1536, 85,986 B | 768×1024, 43,817 B |
| mask (PNG-L) | 1536×2048, 60,270 B | 1152×1536, 37,686 B | 768×1024, 20,927 B |

Plus `coach_arrival_hero_reveal.mp4` (h264, 1280×720, yuv420p, 25fps, 6.0s, 76,857 B) + `coach_arrival_hero_reveal.poster.jpg` (27,650 B), and 4 staged (unwired) masters — see field 15.

### 4. Complete asset inventory (source → output)
**Source uploads (5, the only real-photography source):**
- `…1787024918161` **hero — WIRED**, side profile under spotlight, 1366×2048.
- `…1787024906355` outdoor_frontlat, 1464×2048 — staged master.
- `…1787024911939` stage_backpose, 1638×2048 — staged master.
- `…1787024924834` stage_frontpose, 1366×2048 — staged master.
- `…1787024899737` outdoor_archway, 1029×1372 — staged master.

### 5. Photo → chapter/scene mapping
- Hero photo → **Arrival chapter**, the `coach-hero` PhotoLayer plate set (color + depth + mask) across all 7 arrival scenes, plus the `hero-reveal.video` reveal. This is the only chapter wired to real photography in M7.
- The other 4 photos → **no chapter** (no confident authorized M7 role yet; staged, not forced, not discarded).

### 6. Placeholder → production replacements
Four arrival manifest entries, replaced in place (same ids):
- `coach-hero.color`: `/assets/photos/coach-hero.color.png` (shared) → real per-tier JPEGs.
- `coach-hero.depth`: `/assets/depth/coach-hero.depth.png` (shared) → real per-tier PNGs.
- `coach-hero.mask`: `/assets/masks/coach-hero.mask.png` (shared) → real per-tier PNGs.
- `hero-reveal.video`: `/assets/videos/hero-reveal.mp4` → `/assets/videos/coach_arrival_hero_reveal.mp4`.
- `heartbeat.audio`: **untouched.** All non-arrival chapters: **untouched** (still placeholder).

### 7. Exact visual / art-direction changes
The chosen frame received the ATLAS grade (deep near-black base cleanup, mild S-curve contrast, warm-highlight/cool-shadow split-tone, soft vignette to seat the figure into the film) — global tone/colour only, no reshaping, identity and photographic integrity preserved. Focal-cropped to the locked 3:4 while preserving the dramatic negative space (not re-centered on the subject). A silhouette mask isolates the coach from the near-black stage (spotlight disc and lit floor severed).

### 8. Parallax / 3D / relighting changes
No shader, camera, or material change. The plate feeds the existing PhotoLayer 2.5D displacement (`uDepthScale = 0.6`) unchanged. The depth map is a **conservative machine relief** (smoothed distance-transform bas-relief), gentler than a captured depth map and mask-gated so the displacement stays tear-free — **flagged for a later hand-refined depth pass**. No relighting beyond the grade.

### 9. Asset optimization
Per-tier resize with INTER_AREA; color as progressive JPEG q90; depth/mask as optimized 8-bit grayscale PNG. High-tier hero download ≈ **429 KB** (color+depth+mask+reveal); low-tier ≈ **192 KB**. The old placeholder color PNG alone was ~2.15 MB, so the real high-tier color JPEG is ~14× smaller. KTX2/GPU-compressed encoding is **not available in this environment → flagged missing**.

### 10. Performance impact
Net positive on download weight (above); medium/low tiers now download strictly less than high (true per-tier, not one shared file). GPU-resident memory is **unchanged**: the high tier stays 1536×2048, so `width×height×4` and therefore `estimatedMemoryMb: 19` and all M6 texture-budget / eviction / preload math are identical.

### 11. Mobile / iOS behavior
Low tier gets the real coach two ways: the smaller low plates, and the reveal video (on low tier the video *is* the hero via `photo-system` video-fallback). The reveal keeps `muted + playsInline + crossOrigin` (iOS autoplay contract). No viewport/DPR/touch change. Real device QA is on your Mac/iPhone.

### 12. Accessibility / reduced-motion preservation
No a11y regression (m6-a11y 49 ✓, m6-crossbrowser 27 ✓, m6-reducedmotion 47 ✓). The regenerated reveal's **final frame holds the fully-revealed coach**, so the M6 reduced-motion "play once, then hold" path lands on the coach (never black, never a mannequin). Canvas stays `aria-hidden`; WCAG 1.4.4 zoom untouched.

### 13. Verification results
- `tsc --noEmit`: **clean (exit 0)**.
- `eslint --max-warnings=0` across `src/`: **clean (exit 0)**.
- `prettier --check` on all touched files: **clean**.
- `npm run build` / `dev` / localhost:3000 + on-screen grade, parallax feel, reveal→2.5D hand-off, and the device matrix: **require your Mac** (this sandbox has no SWC build network, no browser/WebGL, no KTX2 encoder, no ML matting/depth).

### 14. Regression results (full suite)
**21/21 active smokes PASS:** m7-asset **93**, m6-crossbrowser 27, m6-a11y 49, m6-reducedmotion 47, m6-firstpaint 48, m6-preload 51, m6-eviction 66, m5-atmosphere 82, m5-interaction 46, m5-easing 70, m5-audio 76, m4-cta 16, m4-lead 17, m4-apply 22, m4-surface 14, m4-conversion 28, m4-info 19, m4-seo 30, m4-analytics 60, m3-content 36, m2-smoke 37.
**m1-smoke:** exactly 3 failing assertions — one-chapter-composed, full-[0,1]-playhead, camera-dolly-Z. These are **M2-era timeline/camera staleness** (M2 composed all 5 chapters), documented since M2. **Proven not an M7 regression:** m1-smoke never imports the asset manifest or resolver, so a manifest edit cannot affect it.

### 15. Unused uploaded photos
All 4 non-hero photos are **staged, not discarded**, as graded high-res masters in `public/assets/photos/masters/` (unwired — no manifest entry points at them):
- `coach_outdoor_frontlat_master.jpg` — 1144×1600 (neutral normalize; daylight frame).
- `coach_stage_backpose_master.jpg` — 1280×1600 (ATLAS grade; dark stage).
- `coach_stage_frontpose_master.jpg` — 1067×1600 (ATLAS grade; dark stage).
- `coach_outdoor_archway_master.jpg` — 1029×1372 (neutral normalize; daylight frame).
They await a confident authorized role (e.g. a Legacy/Transformation slot) before being wired.

### 16. Missing production assets (flagged, not fabricated)
- **KTX2 / GPU-compressed textures** — env has no encoder; ships JPEG + PNG as the honest interim.
- **Hand-refined depth map** — ships a conservative machine relief; a hand pass would deepen the 2.5D.
- **True cinematic pre-rendered reveal** — ships a fade-up of the chosen still (see note below).
- **A bespoke low-tier reveal video**, if ever supplied through the pipeline.
- **Real photography for Discipline / Transformation / Legacy / Decision** — those chapters remain placeholder-first (before/after and client imagery were explicitly out of scope / not to be invented).

---

## ONE JUDGMENT CALL TO CONFIRM — the reveal video
`photo-system` plays the reveal video and cross-dissolves it into the 2.5D plate. Swapping only the plates to the real coach while leaving the abstract mannequin placeholder video would cause a **mannequin→coach shape-morph** at the hand-off, and on low tier the video *is* the hero (so it would still show the mannequin). I therefore **regenerated the existing authorized `hero-reveal.video` slot as a fade-up-from-black of the same chosen still** — the exact treatment the placeholder already embodied. This is **not new footage and not fabrication**; it is the pipeline's own reveal step applied to the authorized photo, and it is required for a coherent hero. If you'd prefer a true captured/pre-rendered reveal clip instead, supply one through the pipeline and I'll wire it into the same slot.

## Confirmations
- **M0–M6 systems intact** (verified: full regression + locked-contract drift guards in the M7 smoke).
- **M7 implemented ONLY to the specified scope** (manifest-only wiring + staged masters; no new renderer/loader/scroll/Director/manifest/image system; no locked-component edit; visitor-as-hero narrative untouched).
- **M8 NOT started.**

**STOP.** Awaiting your next message.
