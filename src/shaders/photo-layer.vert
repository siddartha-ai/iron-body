// PROJECT ATLAS — PhotoLayer vertex shader (architecture §5).
//
// A subdivided plane displaced along its depth map so the flat photo gains real
// internal parallax as the camera moves (shoulder forward, face recedes). The
// displacement is modulated by the normalized `look` vector (mouse/gyro) and a
// tiny breathing term so the still plate feels alive with zero input — but only
// within the 2–3% range the interaction philosophy allows (never uncanny).

uniform sampler2D uDepth;      // grayscale depth (near = white)
uniform float uDepthScale;     // world-space displacement amount
uniform vec2  uLook;           // normalized look vector, ~[-1..1]
uniform float uParallax;       // look-driven parallax strength
uniform float uBreath;         // breathing phase amount (subtle scale/offset)
uniform float uTime;

varying vec2  vUv;
varying float vDepth;

void main() {
  vUv = uv;

  // Sample depth (0 = far, 1 = near). Center it so mid-plane stays put.
  float depth = texture2D(uDepth, uv).r;
  vDepth = depth;
  float centered = depth - 0.5;

  vec3 pos = position;

  // Push near pixels toward the camera (+Z), far pixels back.
  pos.z += centered * uDepthScale;

  // Look-driven parallax: near layers shift MORE than far ones (depth * look).
  // This is the mechanism that makes the flat photo read dimensional.
  pos.x += uLook.x * uParallax * (0.4 + depth);
  pos.y += uLook.y * uParallax * (0.4 + depth) * 0.6;

  // Breathing: a whisper of vertical scale on the upper body (chest/shoulders),
  // gated to the 2–3% range. uv.y ~0 is top of plate in three's plane mapping.
  float chestMask = smoothstep(0.15, 0.75, uv.y) * depth;
  float breath = sin(uTime * 1.6) * 0.5 + 0.5;
  pos.y += chestMask * uBreath * breath;
  pos.z += chestMask * uBreath * breath * 0.5;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
