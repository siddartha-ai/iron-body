// PROJECT ATLAS — particle fragment shader (dust / chalk motes).
//
// Soft round sprite (no texture — cheap procedural falloff), tinted by the scene
// key light so dust belongs to the same lighting world as the subject. Additive
// blending is set on the material; here we just emit premultiplied-ish glow.

uniform vec3  uKeyColor;   // warm key so motes read as lit dust, not gray specks
uniform vec3  uRimColor;   // cool rim so motes are lit by the WHOLE rig, not key alone
uniform float uGrain;      // shimmer variance

varying float vAlpha;
varying float vSeed;

void main() {
  // gl_PointCoord: 0..1 across the sprite. Soft round falloff from center.
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float sprite = smoothstep(0.5, 0.0, d);
  sprite *= sprite; // tighter, softer core

  if (sprite < 0.01) discard;

  // Per-mote warmth variance + faint shimmer so the field isn't uniform.
  float warmth = 0.75 + vSeed * 0.25;
  // Lit by the whole rig: warm key by default, a touch of cool rim per mote so the
  // field reads three-dimensional (some motes catch the back light). vSeed*0.30 keeps
  // it a minority tint — the dust stays predominantly key-warm, never cold/gray.
  vec3 tint = mix(uKeyColor, uRimColor, vSeed * 0.30);
  vec3 col = tint * warmth;

  float a = sprite * vAlpha * (0.5 + vSeed * 0.5);
  gl_FragColor = vec4(col * a, a);
}
