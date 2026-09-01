import { ShaderMaterial, Vector2, Vector3, AdditiveBlending, NormalBlending } from 'three';
import type { Texture } from 'three';
import photoVert from '@/shaders/photo-layer.vert';
import photoFrag from '@/shaders/photo-layer.frag';
import particlesVert from '@/shaders/particles.vert';
import particlesFrag from '@/shaders/particles.frag';
import { withLib } from '@/three/materials/shader-include';

/**
 * Material factories (architecture §5, §11).
 *
 * We construct raw `THREE.ShaderMaterial`s (not drei `shaderMaterial` classes)
 * because the uniforms are driven imperatively from the sampled WorldState every
 * frame via refs — no JSX prop churn, no re-renders. Keeping the factories here
 * gives every system one canonical, typed way to build its material.
 */

/**
 * PhotoLayer material: the relightable 2.5D subject.
 *
 * The fragment shader pulls in the shared library (fog/fbm) via `withLib`. The
 * vertex shader needs no library. Transparent + no depth-write so layers blend
 * over the dark backdrop and each other (foreground/coach/midground/background).
 */
export function createPhotoLayerMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: photoVert,
    fragmentShader: withLib(photoFrag),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: NormalBlending,
    uniforms: {
      uColor: { value: null as Texture | null },
      uDepth: { value: null as Texture | null },
      uMask: { value: null as Texture | null },
      // Vertex displacement / life.
      uDepthScale: { value: 0.6 },
      uLook: { value: new Vector2(0, 0) },
      uParallax: { value: 0.12 },
      uBreath: { value: 0.015 }, // 1.5% — within the 2–3% reactivity cap
      // Relight (fed from world.lighting each frame).
      uKeyColor: { value: new Vector3(1, 0.85, 0.7) },
      uKeyIntensity: { value: 0 },
      uRimColor: { value: new Vector3(0.7, 0.8, 1) },
      uRimIntensity: { value: 0 },
      uFillColor: { value: new Vector3(0.5, 0.5, 0.5) },
      uFillIntensity: { value: 0 },
      // Atmosphere (fed from world.fog).
      uFogColor: { value: new Vector3(0.02, 0.02, 0.02) },
      uFogDensity: { value: 0.15 },
      // Narrative reveal + handoff (fed from world.photo / world.post).
      uReveal: { value: 0 },
      uOpacity: { value: 1 },
      uGrain: { value: 0.05 },
      // Cursor light (fed from input each frame).
      uCursor: { value: new Vector2(0.5, 0.5) },
      uCursorLight: { value: 0 },
      uTime: { value: 0 },
    },
  });
}

/**
 * Particle (dust / chalk) material. Additive so motes read as lit air, not
 * geometry; no depth-write so they never occlude the subject.
 */
export function createParticleMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: particlesVert,
    fragmentShader: particlesFrag,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uDrift: { value: 0 },
      uEmission: { value: 0 },
      uSize: { value: 26 },
      uPixelRatio: { value: 1 },
      uLook: { value: new Vector2(0, 0) },
      // Camera-reactive dust (M5): the camera's bounded per-frame translation, so
      // the field parallaxes against camera movement (the air the camera moves
      // through). Fed 0 in effect under reduced motion via uMotion.
      uCameraShift: { value: new Vector3(0, 0, 0) },
      uKeyColor: { value: new Vector3(1, 0.85, 0.7) },
      // Rim colour so motes are lit by the WHOLE scene rig, not the key alone (M5).
      uRimColor: { value: new Vector3(0.7, 0.8, 1) },
      // Single motion gate: 1 normally, 0 under reduced motion (freezes all drift,
      // look-coupling and camera parallax → still, lit air).
      uMotion: { value: 1 },
      uGrain: { value: 0.05 },
    },
  });
}
