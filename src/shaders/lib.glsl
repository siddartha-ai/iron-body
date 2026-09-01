// PROJECT ATLAS — shared shader helpers (architecture §11 "shared shader chunks").
// Included via string concatenation by material factories so we never duplicate
// noise/fog math across the PhotoLayer, particle, and environment shaders.

// -- hash / value noise (cheap, GPU-friendly; for grain, dust, edge warp) -----
float atlasHash(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}

float atlasValueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = atlasHash(i);
  float b = atlasHash(i + vec2(1.0, 0.0));
  float c = atlasHash(i + vec2(0.0, 1.0));
  float d = atlasHash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// -- fractal brownian motion (soft, layered atmosphere) -----------------------
float atlasFbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    v += amp * atlasValueNoise(p);
    p *= 2.0;
    amp *= 0.5;
  }
  return v;
}

// -- exponential fog blend toward a color (atmospheric perspective) -----------
vec3 atlasApplyFog(vec3 color, vec3 fogColor, float depth01, float density) {
  // depth01: 0 = near, 1 = far. Heavier fog with distance.
  float f = 1.0 - exp(-density * depth01 * 4.0);
  return mix(color, fogColor, clamp(f, 0.0, 1.0));
}

// -- luminance ---------------------------------------------------------------
float atlasLuma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}
