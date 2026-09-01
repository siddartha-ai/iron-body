#!/usr/bin/env python3
"""
M7 — REAL ASSET INTEGRATION / art-direction ingest (offline, deterministic).

Turns the FIVE authorized production photographs into pipeline masters, and wires
the ONE chosen hero shot (the side-profile-under-spotlight frame) into the arrival
hero's PhotoLayer plate set (color + depth + mask) plus the reveal video.

Honesty constraints (M7 directive):
  * ONLY the uploaded photographs are used. No fabricated people / stock / invented
    before-after / identity edits. Processing is limited to grade, focal-crop,
    resize, mask, format-convert, and a conservative machine relief-depth — the
    allowed pipeline treatments.
  * The relief depth is a machine ESTIMATE (distance-transform bas-relief), gentler
    than the final hand-refined bar and gated by the mask so its edge == the mask
    edge (the pipeline's Golden Rule). It is flagged for a later depth upgrade.
  * The reveal video is regenerated as a fade-up-from-black of the SAME authorized
    still (the treatment the placeholder already embodied) so the video->2.5D
    hand-off is coherent instead of a mannequin->coach shape morph. No new footage.

Tooling: Pillow + numpy + opencv + ffmpeg (all present). No ML matting/depth and no
KTX2 encoder in this sandbox, so plates ship as JPEG (color) + PNG (data maps) — the
honest interim; KTX2 + hand-refined depth remain flagged missing assets.

Run:  python3 scripts/m7-ingest.py [--preview-only]
"""

import os, sys, json, subprocess
import numpy as np
import cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPLOADS = "/sessions/elegant-cool-brahmagupta/mnt/uploads"
PUB = os.path.join(ROOT, "public", "assets")
PHOTOS = os.path.join(PUB, "photos")
DEPTH = os.path.join(PUB, "depth")
MASKS = os.path.join(PUB, "masks")
VIDEOS = os.path.join(PUB, "videos")
MASTERS = os.path.join(PHOTOS, "masters")
PREVIEW = os.path.join(ROOT, "scripts", "_m7_preview.png")

PREVIEW_ONLY = "--preview-only" in sys.argv

# The five authorized uploads (filename -> semantic label).
SRC = {
    "hero":            "a064f6b5-a734-490f-a002-98e4a91e2fbe-1787024918161_image.png",
    "outdoor_frontlat":"20d043a4-f350-4ada-be79-5c2d759a6384-1787024906355_image.png",
    "stage_backpose":  "50d1ebe2-baf6-43a0-b9ad-a5a54318a5fe-1787024911939_image.png",
    "stage_frontpose": "1633a5ae-3055-4fce-aeb7-4ae47303d0c2-1787024924834_image.png",
    "outdoor_archway": "d066b854-51ea-453c-9e47-1532c8fe90c3-1787024899737_image.png",
}

# 3:4 portrait tiers (match the locked PLANE_ASPECT = 1536/2048 and the M6 memory
# estimate: high stays 1536x2048 so estimatedMemoryMb=19 and the eviction/budget
# math are untouched; medium/low are smaller -> strictly less GPU memory).
TIERS = {"high": (1536, 2048), "medium": (1152, 1536), "low": (768, 1024)}
VIDEO_SIZE = (1280, 720)  # matches the existing reveal-video variant

for d in (PHOTOS, DEPTH, MASKS, VIDEOS, MASTERS):
    os.makedirs(d, exist_ok=True)


def load_rgb(path):
    return np.asarray(Image.open(path).convert("RGB")).astype(np.float32)


def luminance(rgb):
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]


# ----------------------------------------------------------------------------- grade
def grade(rgb):
    """Conservative ATLAS grade: deep near-black base, gentle contrast, subtle
    warm-key / cool-shadow split-tone, soft vignette. Global tone/colour ONLY —
    no reshaping, no feature edits (photographic + identity integrity preserved)."""
    x = rgb / 255.0
    lum = luminance(rgb) / 255.0

    # 1) Clean the deep base: crush residual sensor noise below a low floor toward
    #    the film's near-black, without touching the lit subject.
    floor = 0.045
    k = np.clip((lum - 0.02) / 0.06, 0.0, 1.0)[..., None]  # 0 in deep shadow -> 1 by ~0.08
    x = x * k + (floor * x / (x.max() + 1e-6)) * (1.0 - k)

    # 2) Mild S-curve contrast around mid (keeps highlights from clipping hard).
    c = 1.10
    x = np.clip((x - 0.5) * c + 0.5, 0.0, 1.0)

    # 3) Split-tone: warm the highlights (key), cool the shadows (rim/atmosphere).
    lw = np.clip(lum, 0, 1)[..., None]
    warm = np.array([0.045, 0.018, -0.030], np.float32)   # highlight push
    cool = np.array([-0.015, 0.004, 0.030], np.float32)   # shadow push
    x = x + warm * lw + cool * (1.0 - lw)
    x = np.clip(x, 0.0, 1.0)

    # 4) Soft vignette to seat the figure into the film (very light).
    h, w = lum.shape
    yy, xx = np.mgrid[0:h, 0:w]
    cx, cy = w * 0.55, h * 0.48
    r = np.sqrt(((xx - cx) / (w * 0.72)) ** 2 + ((yy - cy) / (h * 0.72)) ** 2)
    vig = np.clip(1.0 - 0.28 * np.clip(r - 0.35, 0, 1), 0.0, 1.0)[..., None]
    x = x * vig

    return np.clip(x * 255.0, 0, 255).astype(np.uint8)


# ------------------------------------------------------------------------------ mask
def compute_mask(rgb):
    """Honest silhouette from the near-black stage: luminance threshold -> despeckle
    -> consolidate -> largest connected component (drops the separate spotlight disc
    and floor specks) -> fill interior holes (the black posing trunks) -> feather."""
    lum = luminance(rgb).astype(np.uint8)
    m = (lum > 20).astype(np.uint8) * 255

    kopen = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    kclose = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, kopen, iterations=1)   # kill thin tape/specks
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, kclose, iterations=3)  # consolidate the body

    n, labels, stats, _ = cv2.connectedComponentsWithStats(m, 8)
    if n > 1:
        largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        m = (labels == largest).astype(np.uint8) * 255

    # Sever the lit floor: the bright stage tape / foot reflections are thin
    # HORIZONTAL bands joined to the body only through the narrow ankles. A vertical-
    # line opening erodes anything shorter than the kernel (the floor), leaving the
    # tall body; re-taking the largest component then drops the detached floor.
    kvert = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 45))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, kvert, iterations=1)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(m, 8)
    if n > 1:
        largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        m = (labels == largest).astype(np.uint8) * 255

    # Fill interior holes (flood the background from a corner, invert to get holes).
    ff = m.copy()
    h, w = m.shape
    ffmask = np.zeros((h + 2, w + 2), np.uint8)
    cv2.floodFill(ff, ffmask, (0, 0), 255)
    holes = cv2.bitwise_not(ff)
    m = cv2.bitwise_or(m, holes)

    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, kclose, iterations=1)
    m = cv2.GaussianBlur(m, (0, 0), 2.2)  # soft edge for the LinearFilter texture
    return m


def largest_bbox(mask):
    ys, xs = np.where(mask > 128)
    return xs.min(), ys.min(), xs.max(), ys.max()


def focal_window(mask, aspect=0.75):
    """Build a 3:4 (w/h) crop window containing the subject bbox with balanced pad,
    clamped to the frame. Preserves the dramatic negative space (no re-centering on
    the subject) — trims only what the aspect change requires."""
    h, w = mask.shape
    x0, y0, x1, y1 = largest_bbox(mask)
    # Keep full width; derive the 3:4 height, centered on the subject's vertical mid.
    tw = w
    th = int(round(tw / aspect))
    if th > h:  # subject frame taller than the plate -> shrink width instead
        th = h
        tw = int(round(th * aspect))
    cyc = (y0 + y1) // 2
    top = int(np.clip(cyc - th // 2, 0, h - th))
    cxc = (x0 + x1) // 2
    left = int(np.clip(cxc - tw // 2, 0, w - tw)) if tw < w else 0
    # Bias toward keeping the subject: ensure head + feet stay inside.
    if y0 < top:
        top = max(0, y0 - 20)
    if y1 > top + th:
        top = min(h - th, y1 - th + 20)
    return left, top, tw, th


# ----------------------------------------------------------------------------- depth
def compute_depth(mask):
    """Conservative machine relief (FLAGGED interim, not a captured depth map): a
    smoothed distance transform gives a gentle rounded bas-relief (nearer at the
    core, receding to the silhouette), gated by the mask so depth==mask at the edge
    and displacement stays tear-free at the shader's uDepthScale=0.6."""
    m = (mask > 128).astype(np.uint8)
    dist = cv2.distanceTransform(m, cv2.DIST_L2, 5)
    if dist.max() > 0:
        dist = dist / dist.max()
    dist = np.power(dist, 0.55)                 # compress -> broad gentle dome, not a spike
    dist = cv2.GaussianBlur(dist, (0, 0), 9.0)  # large sigma -> smooth, safe displacement
    soft = (mask.astype(np.float32) / 255.0)
    depth = np.clip(dist * soft, 0.0, 1.0)
    return (depth * 255.0).astype(np.uint8)


def resize(arr, size, interp):
    return cv2.resize(arr, size, interpolation=interp)


def save_jpg(rgb, path, q=90):
    Image.fromarray(rgb, "RGB").save(path, "JPEG", quality=q, optimize=True, progressive=True)
    return os.path.getsize(path)


def save_png_L(gray, path):
    Image.fromarray(gray, "L").save(path, "PNG", optimize=True)
    return os.path.getsize(path)


# ------------------------------------------------------------------------------ hero
def build_hero():
    orig = load_rgb(os.path.join(UPLOADS, SRC["hero"]))
    graded = grade(orig)
    mask_full = compute_mask(orig)              # mask from ORIGINAL (max separation)
    left, top, tw, th = focal_window(mask_full, 0.75)
    sl = (slice(top, top + th), slice(left, left + tw))
    color_c = graded[sl]
    mask_c = mask_full[sl]
    depth_c = compute_depth(mask_c)             # depth from the CROPPED mask (aligned)

    report = []
    for tier, (w, h) in TIERS.items():
        c = resize(color_c, (w, h), cv2.INTER_AREA)
        m = resize(mask_c, (w, h), cv2.INTER_AREA)
        d = resize(depth_c, (w, h), cv2.INTER_AREA)
        cp = os.path.join(PHOTOS, f"coach_arrival_hero_color_{tier}.jpg")
        dp = os.path.join(DEPTH, f"coach_arrival_hero_depth_{tier}.png")
        mp = os.path.join(MASKS, f"coach_arrival_hero_mask_{tier}.png")
        report.append(("color", tier, w, h, cp, save_jpg(c, cp)))
        report.append(("depth", tier, w, h, dp, save_png_L(d, dp)))
        report.append(("mask", tier, w, h, mp, save_png_L(m, mp)))

    # Preview montage (orig | graded | mask | depth), scaled to a viewable strip.
    def thumb(a, mode):
        im = Image.fromarray(a, mode).convert("RGB")
        im.thumbnail((360, 540))
        return np.asarray(im)
    panels = [
        thumb(orig.astype(np.uint8), "RGB"),
        thumb(graded, "RGB"),
        thumb(color_c, "RGB"),
        thumb(mask_c, "L"),
        thumb(depth_c, "L"),
    ]
    hmax = max(p.shape[0] for p in panels)
    strip = []
    for p in panels:
        pad = np.zeros((hmax, p.shape[1], 3), np.uint8)
        pad[: p.shape[0]] = p
        strip.append(pad)
        strip.append(np.full((hmax, 8, 3), 40, np.uint8))
    Image.fromarray(np.concatenate(strip[:-1], axis=1)).save(PREVIEW)

    return report, (left, top, tw, th), color_c.shape


# --------------------------------------------------------------------------- reveal
def build_reveal(color_high_path):
    """Regenerate the reveal video + poster as a fade-up-from-black of the authorized
    hero plate (contain-fit onto a near-black 1280x720 canvas). Coherent hand-off to
    the 2.5D plate; final frame holds the fully-revealed coach (so the M6 reduced-
    motion 'play once, hold final frame' path shows the coach, never black)."""
    vp = os.path.join(VIDEOS, "coach_arrival_hero_reveal.mp4")
    pp = os.path.join(VIDEOS, "coach_arrival_hero_reveal.poster.jpg")
    vw, vh = VIDEO_SIZE
    # ffmpeg: still -> 6s, scale to fit height, pad to 1280x720 on #050505, fade in.
    cmd = [
        "ffmpeg", "-y", "-loop", "1", "-i", color_high_path, "-t", "6",
        "-vf",
        (f"scale=-1:{int(vh*0.94)}:force_original_aspect_ratio=decrease,"
         f"pad={vw}:{vh}:(ow-iw)/2:(oh-ih)/2:color=0x050505,"
         f"fade=t=in:st=0:d=2.4,format=yuv420p"),
        "-r", "25", "-c:v", "libx264", "-preset", "slow", "-crf", "23",
        "-movflags", "+faststart", vp,
    ]
    subprocess.run(cmd, check=True, capture_output=True)
    subprocess.run(
        ["ffmpeg", "-y", "-sseof", "-0.1", "-i", vp, "-frames:v", "1", "-q:v", "3", pp],
        check=True, capture_output=True,
    )
    return vp, os.path.getsize(vp), pp, os.path.getsize(pp)


# --------------------------------------------------------------------------- masters
def build_masters():
    """Stage the four non-hero authorized photos as graded high-res COLOR masters
    (unwired — no confident authorized M7 role exists yet for them; NOT forced into
    the site, NOT discarded). Dark-stage frames get the ATLAS grade; the two daylight
    outdoor frames get a neutral colour-managed normalize (grading to the dark film
    would fight their bright sky) — art direction waits until a role is assigned."""
    out = []
    dark = {"stage_backpose", "stage_frontpose"}
    for label, fn in SRC.items():
        if label == "hero":
            continue
        rgb = load_rgb(os.path.join(UPLOADS, fn))
        img = grade(rgb) if label in dark else np.clip(rgb, 0, 255).astype(np.uint8)
        im = Image.fromarray(img, "RGB")
        im.thumbnail((1600, 1600))  # sensible master ceiling
        p = os.path.join(MASTERS, f"coach_{label}_master.jpg")
        im.save(p, "JPEG", quality=92, optimize=True, progressive=True)
        out.append((label, fn, p, im.size, os.path.getsize(p),
                    "ATLAS grade" if label in dark else "neutral normalize"))
    return out


if __name__ == "__main__":
    hero_report, window, cshape = build_hero()
    print("=== HERO PLATES (wired) ===")
    print("focal window (left,top,w,h):", window, "cropped shape:", cshape)
    for role, tier, w, h, path, size in hero_report:
        print(f"  {role:5s} {tier:6s} {w}x{h}  {size:>9,d} B  {os.path.relpath(path, ROOT)}")

    if not PREVIEW_ONLY:
        chp = os.path.join(PHOTOS, "coach_arrival_hero_color_high.jpg")
        vp, vsize, pp, psize = build_reveal(chp)
        print("=== REVEAL VIDEO (wired) ===")
        print(f"  video  {VIDEO_SIZE[0]}x{VIDEO_SIZE[1]}  {vsize:>9,d} B  {os.path.relpath(vp, ROOT)}")
        print(f"  poster            {psize:>9,d} B  {os.path.relpath(pp, ROOT)}")
        masters = build_masters()
        print("=== NON-HERO MASTERS (staged, UNWIRED) ===")
        for label, fn, path, size, bytesz, treat in masters:
            print(f"  {label:16s} {size[0]}x{size[1]}  {bytesz:>9,d} B  [{treat}]  {os.path.relpath(path, ROOT)}")

    print("\npreview montage:", os.path.relpath(PREVIEW, ROOT))
    print("DONE")
