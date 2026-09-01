// PROJECT ATLAS — particle vertex shader (dust / chalk motes; architecture §5 ParticleSystem).
//
// Slow-drifting atmospheric dust that catches the key light. Each mote carries a
// random seed (aSeed) and a base position (position). We advect it on a gentle
// looping drift, attenuate its size by distance, and hand a soft round sprite to
// the fragment stage. Emission/drift come from the storyboard via uEmission/uDrift.

uniform float uTime;
uniform float uDrift;       // storyboard drift amount (0..1)
uniform float uEmission;    // storyboard emission (0..1) — scales count via alpha/size
uniform float uSize;        // base point size (px at unit distance)
uniform float uPixelRatio;  // dpr, so points are dpr-correct
uniform vec2  uLook;        // parallax coupling with the rest of the scene
uniform vec3  uCameraShift; // camera per-frame translation (world) → dust-with-camera
uniform float uMotion;      // 1 normally, 0 under reduced motion (single motion gate)

attribute float aSeed;      // per-particle random 0..1
attribute float aScale;     // per-particle size multiplier

varying float vAlpha;
varying float vSeed;

void main() {
  vSeed = aSeed;

  vec3 pos = position;

  // Single gate: reduced motion freezes ALL animated offsets → still, lit air.
  float m = uMotion;

  // Gentle looping drift — each mote on its own slow orbit + vertical rise.
  float t = uTime * (0.05 + aSeed * 0.08);
  float amp = 0.6 * uDrift;
  pos.x += sin(t + aSeed * 6.2831) * amp * m;
  pos.y += (cos(t * 0.8 + aSeed * 6.2831) * amp * 0.7
         + mod(uTime * 0.02 * (0.5 + aSeed), 2.0) - 1.0) * m; // slow rise, wraps
  pos.z += sin(t * 1.3 + aSeed * 3.14) * amp * 0.5 * m;

  // Parallax coupling so dust shares the world's look-shift (depth cue).
  pos.x += uLook.x * 0.15 * (0.5 + aSeed) * m;
  pos.y += uLook.y * 0.10 * (0.5 + aSeed) * m;

  // Camera-reactive parallax (architecture §5 "drift + camera-reactive motion"):
  // motes lag the camera's own translation so the field reads as a real VOLUME the
  // camera moves through, not a flat card. Weighted per mote so nearer dust lags
  // more (depth spread); the shift is bounded upstream so a fast scrub can't fling it.
  pos.x -= uCameraShift.x * (0.5 + aSeed) * m;
  pos.y -= uCameraShift.y * (0.5 + aSeed) * m;
  pos.z -= uCameraShift.z * (0.5 + aSeed) * m;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);

  // Fade motes near the camera and far in the fog; peak mid-field.
  float dist = -mv.z;
  vAlpha = uEmission * smoothstep(0.0, 2.0, dist) * smoothstep(14.0, 4.0, dist);

  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * aScale * uPixelRatio * (1.0 / max(dist, 0.5));
}
