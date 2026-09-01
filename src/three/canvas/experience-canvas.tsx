'use client';

import { Canvas } from '@react-three/fiber';
import { NoToneMapping } from 'three';
import type { ReactNode } from 'react';
import { WorldProvider } from '@/three/world-context';
import { DirectorDriver } from '@/three/director-driver';
import { DprManager } from '@/three/canvas/dpr-manager';
import { useQualityStore } from '@/stores/quality-store';

/**
 * ExperienceCanvas (architecture §1 — the ONE persistent <Canvas>).
 *
 * Mounted once for the whole site and never unmounted between chapters — this is
 * the heart of the persistent-canvas model. Chapters are ranges on the scroll
 * timeline, not separate mounts, so there is zero WebGL context churn as the
 * user travels the film.
 *
 * Structure inside the canvas:
 *   WorldProvider          — Director + shared world ref (context, canvas-local)
 *     DprManager           — adaptive resolution
 *     DirectorDriver       — samples the film into the world ref every frame
 *     {children}           — the systems (camera/lighting/env/particles/photo/
 *                            post), injected by SceneRoot; each reads the world.
 *
 * We disable R3F's automatic tone mapping (NoToneMapping): tone mapping is owned
 * by the post stack's ToneMapping effect so the whole look is graded in one
 * place (§5/§6). Color space stays the R3F default (sRGB output).
 */
export function ExperienceCanvas({ children }: { children?: ReactNode }) {
  const maxDpr = useQualityStore((s) => s.settings.maxDpr);

  return (
    <Canvas
      // Start clamped to the tier ceiling; DprManager refines it live.
      dpr={[1, maxDpr]}
      // We drive the loop continuously (scroll-linked film, idle life, particles).
      frameloop="always"
      gl={{
        antialias: false, // SMAA/post handles edges; MSAA is wasteful here
        alpha: false,
        powerPreference: 'high-performance',
        stencil: false,
        depth: true,
        preserveDrawingBuffer: false,
      }}
      // Camera is DIRECTED (CameraSystem drives it from the world state); these
      // are only sane initial values so the first frame isn't degenerate.
      camera={{ position: [0, 0, 5], fov: 40, near: 0.1, far: 100 }}
      onCreated={({ gl }) => {
        gl.toneMapping = NoToneMapping;
      }}
      // The canvas is purely decorative relative to the DOM content layer.
      aria-hidden
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%' }}
    >
      <WorldProvider>
        <DprManager />
        <DirectorDriver />
        {children}
      </WorldProvider>
    </Canvas>
  );
}
