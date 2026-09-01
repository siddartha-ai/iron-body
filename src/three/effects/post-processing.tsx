'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import {
  EffectComposer,
  Bloom,
  DepthOfField,
  Vignette,
  Noise,
  ToneMapping,
} from '@react-three/postprocessing';
import {
  ToneMappingMode,
  BlendFunction,
  type BloomEffect,
  type DepthOfFieldEffect,
  type VignetteEffect,
  type NoiseEffect,
} from 'postprocessing';
import { useWorld } from '@/three/world-context';
import { useQualityStore } from '@/stores/quality-store';
import { MathUtils } from 'three';

/**
 * PostProcessing (architecture §5, §6, §8 — the post stack with tier toggles).
 *
 * The grade that turns lit geometry into cinema: bloom (light blooming in the
 * dark), depth-of-field (rack focus / shallow lens), vignette (drawing the eye),
 * film grain, and a filmic tone-map. Intensities are DIRECTED — bloom, DOF
 * bokeh, vignette weight, and grain are all pushed from the sampled WorldState
 * each frame via effect refs (no re-renders).
 *
 * Tier gating (§8):
 *   - high   → full: DOF + Bloom + Vignette + Noise + ToneMapping
 *   - medium → reduced: Bloom + (light) DOF + Vignette + ToneMapping
 *   - low    → off: no composer at all (R3F renders the scene directly), so the
 *              cheapest devices pay zero post cost. Art direction still reads
 *              because the look is carried by the shader + lighting, not post.
 */
export function PostProcessing() {
  const { worldRef } = useWorld();
  const postLevel = useQualityStore((s) => s.settings.post);
  const dofEnabled = useQualityStore((s) => s.settings.dof);

  const bloomRef = useRef<BloomEffect>(null);
  const dofRef = useRef<DepthOfFieldEffect>(null);
  const vignetteRef = useRef<VignetteEffect>(null);
  const noiseRef = useRef<NoiseEffect>(null);

  useFrame(() => {
    const { post, dof } = worldRef.current;

    if (bloomRef.current) {
      bloomRef.current.intensity = post.bloom;
    }
    if (dofRef.current) {
      // Aperture → bokeh scale (higher aperture = shallower = more blur).
      dofRef.current.bokehScale = MathUtils.clamp(dof.aperture * 2.2, 0, 12);
    }
    if (vignetteRef.current) {
      const darkness = vignetteRef.current.uniforms.get('darkness');
      if (darkness) darkness.value = MathUtils.clamp(post.vignette, 0, 1);
    }
    if (noiseRef.current) {
      noiseRef.current.blendMode.opacity.value = MathUtils.clamp(post.grain * 3, 0, 1);
    }
  });

  // Low tier: no post at all.
  if (postLevel === 'off') return null;

  const full = postLevel === 'full';

  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {dofEnabled ? (
        <DepthOfField
          ref={dofRef}
          focusDistance={0.02}
          focalLength={full ? 0.05 : 0.035}
          bokehScale={2}
        />
      ) : (
        <></>
      )}
      <Bloom
        ref={bloomRef}
        intensity={0.6}
        luminanceThreshold={0.55}
        luminanceSmoothing={0.3}
        mipmapBlur
      />
      <Vignette ref={vignetteRef} eskil={false} offset={0.3} darkness={0.6} />
      {full ? <Noise ref={noiseRef} premultiply blendFunction={BlendFunction.OVERLAY} /> : <></>}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
