'use client';

import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

/**
 * CanvasMount (architecture §1, §11).
 *
 * WebGL cannot render on the server, so the entire experience canvas is loaded
 * client-side only (`ssr: false`). This wrapper is the single seam between the
 * server-rendered document (fast first paint of the dark shell + copy) and the
 * client-only 3D film. A quiet near-black fallback fills the frame until the
 * canvas hydrates, so there is never a flash of white.
 *
 * The persistent canvas is fixed and full-viewport (see ExperienceCanvas); the
 * scrollable DOM content and overlays render ABOVE it in the normal document
 * flow. This is what lets one canvas back the entire scroll journey.
 */
const ExperienceCanvas = dynamic(
  () => import('@/three/canvas/experience-canvas').then((m) => m.ExperienceCanvas),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden
        style={{
          position: 'fixed',
          inset: 0,
          background: '#050505',
        }}
      />
    ),
  },
);

export function CanvasMount({ children }: { children?: ReactNode }) {
  return <ExperienceCanvas>{children}</ExperienceCanvas>;
}
