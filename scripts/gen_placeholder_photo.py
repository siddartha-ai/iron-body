#!/usr/bin/env python3
"""
PROJECT ATLAS — placeholder hero PhotoLayer generator.

Roadmap R6 rule: placeholders must be *representative* or the vertical slice
lies about quality. This produces a dark-luxury, warm-key / cool-rim lit
standing-figure plate on near-black (#050505), plus its depth map and alpha
mask — the exact color+depth+mask triad the PhotoLayer shader consumes. It is a
STAND-IN for the real coach photography that arrives at M7; deliberately
stylized (not a real person, no uncanny CGI human), but lit and separated so the
2.5D parallax / relight / reveal illusion can be judged honestly.

Outputs (sRGB PNG, sized realistically per architecture §8 high-tier cap 2048):
  public/assets/photos/coach-hero.color.png   RGB, warm-key/cool-rim on #050505
  public/assets/depth/coach-hero.depth.png     grayscale (near=white, far=black)
  public/assets/masks/coach-hero.mask.png      grayscale alpha (subject=white)
"""

from __future__ import annotations

import math
import os

import numpy as np
from PIL import Image, ImageFilter

# ----- config ---------------------------------------------------------------
W, H = 1536, 2048  # portrait; longest edge <= high-tier 2048 cap
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTOS = os.path.join(ROOT, "public/assets/photos")
DEPTH = os.path.join(ROOT, "public/assets/depth")
MASKS = os.path.join(ROOT, "public/assets/masks")
for d in (PHOTOS, DEPTH, MASKS):
    os.makedirs(d, exist_ok=True)

# Locked palette (linear-ish sRGB 0..1) from the visual language.
BASE_BG = np.array([0.020, 0.020, 0.020])   # #050505-ish, never pure black
WARM_KEY = np.array([0.92, 0.74, 0.48])     # soft golden key
COOL_RIM = np.array([0.55, 0.68, 0.95])     # steel-blue rim
SKIN_MID = np.array([0.38, 0.30, 0.24])     # muted warm mid on the form


# ----- normalized coordinate grid -------------------------------------------
yy, xx = np.mgrid[0:H, 0:W].astype(np.float64)
nx = (xx / (W - 1)) * 2.0 - 1.0   # -1..1 left→right
ny = (yy / (H - 1)) * 2.0 - 1.0   # -1..1 top→bottom


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0 + 1e-9), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def torso_field():
    """Implicit standing-figure field: 1 inside the body, 0 outside.

    Built from smooth capsules (head, neck, deltoids, tapering torso, arms,
    legs) so the silhouette reads as a posed athletic physique with a clean,
    separable edge — exactly what the mask/depth pipeline expects.
    """
    field = np.zeros((H, W))

    def capsule(cx, cy, rx, ry, soft=0.06):
        d = np.sqrt(((nx - cx) / rx) ** 2 + ((ny - cy) / ry) ** 2)
        return smoothstep(1.0 + soft, 1.0 - soft, d)

    # Head + neck.
    field = np.maximum(field, capsule(0.0, -0.62, 0.13, 0.17))
    field = np.maximum(field, capsule(0.0, -0.44, 0.10, 0.09))
    # Shoulders / deltoids (the Scene-2 "shoulder first" reveal target).
    field = np.maximum(field, capsule(0.0, -0.28, 0.46, 0.16))
    field = np.maximum(field, capsule(-0.34, -0.26, 0.16, 0.15))
    field = np.maximum(field, capsule(0.34, -0.26, 0.16, 0.15))
    # Chest / lats taper to waist (Scene 3).
    field = np.maximum(field, capsule(0.0, -0.05, 0.40, 0.26))
    field = np.maximum(field, capsule(0.0, 0.18, 0.30, 0.22))
    # Arms down the sides.
    field = np.maximum(field, capsule(-0.42, 0.02, 0.11, 0.30))
    field = np.maximum(field, capsule(0.42, 0.02, 0.11, 0.30))
    field = np.maximum(field, capsule(-0.40, 0.30, 0.10, 0.22))
    field = np.maximum(field, capsule(0.40, 0.30, 0.10, 0.22))
    # Hips + legs (frame bottom, fades below).
    field = np.maximum(field, capsule(0.0, 0.44, 0.26, 0.20))
    field = np.maximum(field, capsule(-0.16, 0.74, 0.13, 0.30))
    field = np.maximum(field, capsule(0.16, 0.74, 0.13, 0.30))
    return field


field = torso_field()

# Soft-blur the field for organic edges (roto-quality separation).
field_img = Image.fromarray((np.clip(field, 0, 1) * 255).astype(np.uint8))
field_img = field_img.filter(ImageFilter.GaussianBlur(radius=6))
field = np.asarray(field_img).astype(np.float64) / 255.0

# ----- MASK (alpha) ----------------------------------------------------------
mask = smoothstep(0.35, 0.6, field)
mask_u8 = (np.clip(mask, 0, 1) * 255).astype(np.uint8)
Image.fromarray(mask_u8, mode="L").save(os.path.join(MASKS, "coach-hero.mask.png"))

# ----- DEPTH -----------------------------------------------------------------
# Near = white (1.0), far = black (0.0). Body sits forward of the backdrop; the
# torso center bulges nearest, shoulders forward, head slightly back — giving
# the shader real internal parallax (shoulder forward, face recedes).
body_depth = (
    0.55
    + 0.30 * smoothstep(0.9, 0.0, np.abs(nx))          # centerline nearest
    + 0.14 * smoothstep(0.4, -0.3, ny)                  # upper body forward
    - 0.10 * smoothstep(-0.75, -0.5, ny) * (np.abs(ny + 0.62) < 0.2)  # head back
)
backdrop_depth = 0.12 + 0.06 * smoothstep(1.0, -1.0, ny)  # floor nearer than top
depth = backdrop_depth * (1.0 - mask) + np.clip(body_depth, 0, 1) * mask
depth_img = Image.fromarray((np.clip(depth, 0, 1) * 255).astype(np.uint8), mode="L")
depth_img = depth_img.filter(ImageFilter.GaussianBlur(radius=4))
depth_img.save(os.path.join(DEPTH, "coach-hero.depth.png"))
depth = np.asarray(depth_img).astype(np.float64) / 255.0

# ----- COLOR (warm key + cool rim on near-black) -----------------------------
# Chiaroscuro (Rembrandt/Caravaggio on a physique): the body must EMERGE from
# shadow, sculpted by a warm key on one side and separated from black by a cool
# rim on the other. We combine (a) a form term from the depth-gradient normal
# with (b) a directional position gradient so the figure reads dimensional even
# though the placeholder geometry is smooth.
gy, gx = np.gradient(depth * mask)  # gradient of the SUBJECT depth only
nz = np.ones_like(depth) * 0.45
nlen = np.sqrt(gx ** 2 + gy ** 2 + nz ** 2) + 1e-9
nrmx, nrmy, nrmz = -gx / nlen, -gy / nlen, nz / nlen

# Warm key from upper-left: NdotL against the key direction.
key_dir = np.array([-0.55, -0.55, 0.63]); key_dir /= np.linalg.norm(key_dir)
form = np.clip(nrmx * key_dir[0] + nrmy * key_dir[1] + nrmz * key_dir[2], 0, 1)

# Directional light wash across the figure (left warm-lit → right into shadow),
# with a top-down falloff. This is the dominant chiaroscuro gradient.
key_wash = smoothstep(0.85, -0.65, nx) * smoothstep(0.85, -0.55, ny)
key = np.clip(0.35 * form + 0.85 * key_wash * (0.4 + 0.7 * form), 0, 1) ** 1.25

# Cool rim: a thin separation light hugging the shadow-side (right) edge.
edge = 1.0 - smoothstep(0.0, 0.085, np.abs(field - 0.5))  # near silhouette edge
rim = np.clip(smoothstep(-0.1, 0.75, nx), 0, 1) * edge
rim = np.clip(rim * 1.5, 0, 1)

# A whisper of warm rim on the lit edge too (keeps it from going dead).
warm_edge = np.clip(smoothstep(0.1, -0.75, nx), 0, 1) * edge * 0.5

fill = 0.06  # very low fill — high key:fill ratio for drama, detail preserved

rgb = np.zeros((H, W, 3))
for c in range(3):
    surface = (
        SKIN_MID[c] * (fill + 0.75 * key)
        + WARM_KEY[c] * (key * 0.85 + warm_edge)
        + COOL_RIM[c] * rim
    )
    rgb[:, :, c] = BASE_BG[c] * (1.0 - mask) + surface * mask

# Vignette + subtle grain to sell the photographic, cinematic base.
vignette = 1.0 - 0.5 * smoothstep(0.35, 1.35, np.sqrt(nx ** 2 + ny ** 2))
rgb *= vignette[:, :, None]
rng = np.random.default_rng(42)
rgb += (rng.standard_normal((H, W, 1)) * 0.008)
rgb = np.clip(rgb, 0.0, 1.0)

# sRGB encode (approx) and save (optimized; palette-quantized to keep the
# placeholder file size representative of a compressed production asset).
srgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.power(rgb, 1 / 2.4) - 0.055)
srgb = np.clip(srgb, 0, 1)
color_img = Image.fromarray((srgb * 255).astype(np.uint8), mode="RGB")
color_quant = color_img.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
color_quant.save(os.path.join(PHOTOS, "coach-hero.color.png"), optimize=True)

print("wrote:")
for p in (
    os.path.join(PHOTOS, "coach-hero.color.png"),
    os.path.join(DEPTH, "coach-hero.depth.png"),
    os.path.join(MASKS, "coach-hero.mask.png"),
):
    print("  ", p, f"({os.path.getsize(p)//1024} KB)")
