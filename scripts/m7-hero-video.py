#!/usr/bin/env python3
"""
Arrival hero VIDEO ingest (offline, deterministic) — M7 follow-on, VIDEO-ONLY revision.

Replaces ONLY the Arrival hero's reveal-video media with the user's uploaded
production clip `coach.MOV`, per-tier and web-ready. Sibling of scripts/m7-ingest.py
(the photo pipeline); reuses the SAME tool that pipeline already uses (ffmpeg) — no
new dependency, no new runtime system.

Source (probed): coach.MOV — MOV, h264 yuv420p 2160x3840 (9:16 PORTRAIT) 24fps
19.0s ~40.5 Mbps, + PCM_s24le stereo audio + an iPhone timed-metadata data stream,
~97 MB. It is the user's real footage, used EXACTLY as the source — no fabrication,
no regeneration, no re-cutting, no content edits.

WHY THIS REVISION (the earlier crop was rejected on-device):
The first attempt cover-cropped the 9:16 source into a 16:9 band (crop=2160:1215:0:650).
On the user's Mac that sliced a thin horizontal strip through Randy's body — head and
proportions were wrong. The source is a VERTICALLY-framed reel (subject standing,
head-to-thigh), so forcing it into a 16:9 letterbox-free crop destroys the composition.

NEW COMPOSITION — full-height CONTAIN + a video-derived blurred surround, baked in:
  * The subject is shown FULL HEIGHT, centered, undistorted (scale=-2:H, aspect
    preserved) — head always visible, body naturally framed, nothing important cut.
  * The 16:9 frame is FILLED by a surround derived FROM THE VIDEO ITSELF (never
    another photograph, per the directive): a center slice of the same frame, scaled
    up, heavily Gaussian-blurred, darkened + slightly desaturated, with a soft
    vignette. It reads as an out-of-focus continuation of the gym — cinematic depth,
    not dead black bars, and not a second image.
  * The delivered file is a true 16:9 mp4, so it drops onto the EXISTING 16:9
    VideoLayer plane [12,6.75] with NO render-code / aspect change.

  filtergraph (per tier target WxH):
    [0:v]split=2[bg][fg];
    [bg]scale=W:-2,crop=W:H:(iw-W)/2:(ih-H)/2,gblur=sigma=S,eq=brightness=-0.16:saturation=0.88[b];
    [fg]scale=-2:H[f];
    [b][f]overlay=(W-w)/2:0,vignette=PI/5,format=yuv420p
  Blur sigma scales with width (S = 32 * W/1280) so the surround looks identical at
  every tier. eq/vignette are tone ops, not content edits.

Other treatments (all standard, non-content-altering transcode ops):
  * STRIP audio (-an) — the hero is muted/decorative; DROP the non-AV iPhone data
    stream (-map 0:v:0 -dn -sn) so only video ships.
  * PER-TIER downscale: high 1280x720 (matches the previous reveal variant's dims, so
    the manifest memory math is unchanged), medium 960x540, low 640x360.
  * H.264 High, yuv420p, +faststart (moov at front -> first frame decodable almost
    immediately, so the loader's onloadeddata resolves fast and first paint is not held
    up). NO baked fade: the compositor's emergence fades the hero up from black, and
    the reveal now PLAYS ONCE and holds its final frame (loop=false in VideoLayer) — so
    there is no visible jump back to frame 0 (the reel does not loop cleanly).

POSTER / LOADING + REDUCED-MOTION STILL — video-derived, matching the composition:
  A single representative frame (t=2.0s: front-facing standing pose, head clear) is run
  through the SAME composite filter and written per-tier as a JPG. This is:
    (a) the loading visual shown UNDER the video so the hero is never blank/white while
        the clip buffers (StillLayer), and
    (b) the prefers-reduced-motion still (video is not mounted at all under reduced
        motion; the poster IS the calm hero) — a frame FROM THE VIDEO, never the old
        side-profile photograph.
  The legacy poster filename is refreshed to the same video-derived high frame so no
  stale (crop/photo-derived) artifact lingers on disk.

NOT done here (by constraint): loop-seam smoothing (source does not loop cleanly —
flagged, not "fixed" by fabricating frames; the player holds the last frame instead),
KTX2, any content edit, removal of burned-in kinetic text / behind-the-scenes tripods
(baked into the footage; unremovable without a forbidden content edit — flagged).

Run:  python3 scripts/m7-hero-video.py
"""

import os
import subprocess
import json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPLOADS = "/sessions/elegant-cool-brahmagupta/mnt/uploads"
SRC = os.path.join(UPLOADS, "coach.MOV")
VIDEOS = os.path.join(ROOT, "public", "assets", "videos")
PHOTOS = os.path.join(ROOT, "public", "assets", "photos")
os.makedirs(VIDEOS, exist_ok=True)

# Per-tier 16:9 delivery sizes (w, h, video-crf, poster-qscale). High matches the prior
# reveal variant (1280x720) so the manifest's resident-memory estimate is unchanged.
TIERS = {
    "high": (1280, 720, 23, 3),
    "medium": (960, 540, 23, 4),
    "low": (640, 360, 24, 5),
}

# Poster / reduced-motion still: a front-facing standing frame, head clearly visible.
POSTER_T = 2.0

# Legacy poster path kept green / refreshed (video-derived) so nothing stale remains.
LEGACY_POSTER = os.path.join(VIDEOS, "coach_arrival_hero_reveal.poster.jpg")


def composite_filter(w, h):
    """Full-height contained subject over a video-derived blurred/darkened surround."""
    sigma = round(32.0 * w / 1280.0, 2)
    return (
        f"[0:v]split=2[bg][fg];"
        f"[bg]scale={w}:-2,crop={w}:{h}:(iw-{w})/2:(ih-{h})/2,"
        f"gblur=sigma={sigma},eq=brightness=-0.16:saturation=0.88[b];"
        f"[fg]scale=-2:{h}[f];"
        f"[b][f]overlay=(W-w)/2:0,vignette=PI/5,format=yuv420p"
    )


def ffprobe(path):
    out = subprocess.run(
        [
            "ffprobe", "-v", "error", "-show_entries",
            "format=size,duration:stream=index,codec_type,codec_name,width,height,r_frame_rate",
            "-of", "json", path,
        ],
        check=True, capture_output=True, text=True,
    ).stdout
    return json.loads(out)


def transcode(tier, w, h, crf):
    out = os.path.join(VIDEOS, f"coach_arrival_hero_video_{tier}.mp4")
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-i", SRC,
        "-filter_complex", composite_filter(w, h),
        "-map", "0:v:0", "-an", "-dn", "-sn",   # video only: no audio, no data, no subs
        "-r", "24",
        "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", str(crf),
        "-pix_fmt", "yuv420p",
        "-write_tmcd", "0",       # no QuickTime timecode track -> output is pure video, 1 stream
        "-map_metadata", "-1",    # drop source container/stream metadata (incl. iPhone tags)
        "-movflags", "+faststart",
        out,
    ]
    subprocess.run(cmd, check=True, capture_output=True)
    return out


def poster(tier, w, h, qscale):
    out = os.path.join(PHOTOS, f"coach_arrival_hero_poster_{tier}.jpg")
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-ss", str(POSTER_T), "-i", SRC,
        "-frames:v", "1",
        "-filter_complex", composite_filter(w, h),
        "-q:v", str(qscale),
        out,
    ]
    subprocess.run(cmd, check=True, capture_output=True)
    return out


if __name__ == "__main__":
    src_info = ffprobe(SRC)
    print("=== SOURCE coach.MOV ===")
    print(f"  container size {int(src_info['format']['size']):,} B  "
          f"duration {float(src_info['format']['duration']):.2f}s")
    for s in src_info["streams"]:
        dims = f"{s.get('width','')}x{s.get('height','')}" if s.get("width") else ""
        print(f"  stream {s['index']}: {s['codec_type']:5s} {s.get('codec_name',''):8s} "
              f"{dims} {s.get('r_frame_rate','')}")

    print("\n=== COMPOSITION: full-height CONTAIN + video-derived blurred surround (16:9) ===")
    print("=== ARRIVAL HERO VIDEO (per tier, audio+data stripped, play-once) ===")
    total = 0
    for tier, (w, h, crf, _q) in TIERS.items():
        p = transcode(tier, w, h, crf)
        info = ffprobe(p)
        codecs = "+".join(s["codec_type"] for s in info["streams"])
        size = int(info["format"]["size"])
        total += size
        vs = next(s for s in info["streams"] if s["codec_type"] == "video")
        print(f"  {tier:6s} {vs['width']}x{vs['height']}  {size:>10,d} B  "
              f"streams=[{codecs}]  {os.path.relpath(p, ROOT)}")
    print(f"  ---- all tiers total {total:,} B (source was {int(src_info['format']['size']):,} B)")

    print(f"\n=== VIDEO-DERIVED POSTER / REDUCED-MOTION STILL (t={POSTER_T:.1f}s) ===")
    for tier, (w, h, _crf, q) in TIERS.items():
        p = poster(tier, w, h, q)
        info = ffprobe(p)
        vs = next(s for s in info["streams"] if s["codec_type"] == "video")
        print(f"  {tier:6s} {vs['width']}x{vs['height']}  {int(info['format']['size']):>9,d} B  "
              f"{os.path.relpath(p, ROOT)}")
    # Refresh the legacy poster filename with the same video-derived high frame so no
    # stale (previously crop/photo-derived) artifact remains on disk.
    hw, hh, _c, hq = TIERS["high"]
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-ss", str(POSTER_T), "-i", SRC, "-frames:v", "1",
            "-filter_complex", composite_filter(hw, hh), "-q:v", str(hq),
            LEGACY_POSTER,
        ],
        check=True, capture_output=True,
    )
    print(f"  legacy  refreshed (video-derived)  {os.path.relpath(LEGACY_POSTER, ROOT)}")
    print("DONE")
