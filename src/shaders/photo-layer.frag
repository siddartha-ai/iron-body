// PROJECT ATLAS — PhotoLayer fragment shader (architecture §5, cinematic language).
//
// Turns the color+depth+mask plate into a relightable 2.5D subject:
//   - clean subject separation via the mask (soft roto edge)
//   - warm key / cool rim relight driven by the storyboard's lighting state
//   - a traveling reveal light-mask (Scene 1: shoulder → chest → face → whole)
//   - a cursor / touch light that adds a local warm bloom + rim
//   - atmospheric fog between layers
//   - subtle grain so it reads photographic, never clinical
//
// #include ATLAS_LIB — the lib.glsl helpers are prepended by the material
// factory at build time (atlasFbm / atlasApplyFog / atlasLuma).

uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform sampler2D uMask;

uniform vec3  uKeyColor;    // warm key rgb
uniform float uKeyIntensity;
uniform vec3  uRimColor;    // cool rim rgb
uniform float uRimIntensity;
uniform vec3  uFillColor;
uniform float uFillIntensity;

uniform vec3  uFogColor;
uniform float uFogDensity;

uniform float uReveal;      // 0..1 traveling reveal position (Scene 1)
uniform float uOpacity;     // layer master opacity (fade in/handoff)
uniform float uGrain;       // grain amount

uniform vec2  uCursor;      // cursor/touch position in uv space (0..1)
uniform float uCursorLight; // cursor light strength (0 on touch-less idle)

uniform float uTime;

varying vec2  vUv;
varying float vDepth;

void main() {
  vec4 tex = texture2D(uColor, vUv);
  float mask = texture2D(uMask, vUv).r;
  float depth = texture2D(uDepth, vUv).r;

  // Pseudo-normal from the depth gradient (screen-space) for relighting.
  vec2 texel = vec2(1.0 / 1024.0);
  float dzx = texture2D(uDepth, vUv + vec2(texel.x, 0.0)).r
            - texture2D(uDepth, vUv - vec2(texel.x, 0.0)).r;
  float dzy = texture2D(uDepth, vUv + vec2(0.0, texel.y)).r
            - texture2D(uDepth, vUv - vec2(0.0, texel.y)).r;
  vec3 nrm = normalize(vec3(-dzx * 4.0, dzy * 4.0, 1.0));

  // Warm key from upper-left; cool rim from the right/edges (fresnel-ish).
  vec3 keyDir = normalize(vec3(-0.5, 0.5, 0.7));
  float ndotl = max(dot(nrm, keyDir), 0.0);
  float rimTerm = pow(1.0 - max(nrm.z, 0.0), 2.0);

  vec3 base = tex.rgb;
  vec3 lit = base;
  lit += uKeyColor * uKeyIntensity * ndotl * base;
  lit += uRimColor * uRimIntensity * rimTerm;
  lit += uFillColor * uFillIntensity * base * 0.5;

  // Cursor / touch light: a soft warm pool that also lifts the local rim,
  // tying the cursor into the lighting language (interaction philosophy).
  float cd = distance(vUv, uCursor);
  float pool = smoothstep(0.28, 0.0, cd) * uCursorLight;
  lit += uKeyColor * pool * 0.6 * (0.4 + ndotl);
  lit += uRimColor * pool * rimTerm * 0.5;

  // Traveling reveal light-mask (Scene 1): a soft vertical band of light that
  // sweeps DOWN the figure. Above the band = still in darkness. uReveal travels
  // 0 (nothing) → 1 (fully revealed). vUv.y: 0 top, 1 bottom of the plate.
  // We reveal from the top (shoulders/face region is upper-mid) outward.
  float revealEdge = uReveal * 1.25 - 0.15;
  float band = smoothstep(revealEdge + 0.18, revealEdge - 0.02, vUv.y);
  // Warm glow riding the leading edge of the reveal.
  float glow = smoothstep(0.10, 0.0, abs(vUv.y - revealEdge)) * (1.0 - step(1.0, uReveal));
  lit += uKeyColor * glow * 0.5;
  float revealMask = mix(band, 1.0, step(1.0, uReveal));

  // Fog between layers (atmospheric depth): far pixels sink toward fog color.
  lit = atlasApplyFog(lit, uFogColor, 1.0 - depth, uFogDensity);

  // Grain (photographic).
  float g = (atlasFbm(vUv * 900.0 + uTime * 12.0) - 0.5) * uGrain;
  lit += g;

  // Final alpha: subject mask × reveal × master opacity, with a soft roto edge.
  float edge = smoothstep(0.15, 0.55, mask);
  float alpha = edge * revealMask * uOpacity;

  if (alpha < 0.003) discard;
  gl_FragColor = vec4(lit, alpha);
}
