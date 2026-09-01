'use client';

import type { CSSProperties, ReactNode } from 'react';

/**
 * ScrollContainer (architecture §1 — "the scrollable DOM content renders ABOVE
 * the fixed canvas"; §2 — Lenis needs real document height to derive progress).
 *
 * The persistent <Canvas> is fixed and full-viewport BEHIND everything. This
 * container is the tall foreground track that (a) gives the document the height
 * Lenis turns into normalized 0→1 progress, and (b) hosts the DOM overlays that
 * ride above the film. For the M1 hero slice the track is a few viewports tall so
 * the seven-beat reveal has room to scrub; later chapters extend it.
 *
 * It renders nothing visible itself (the film is the background) — it is pure
 * scroll real-estate plus a positioning context for the overlays.
 */

const HERO_TRACK_VH = 320; // scroll distance the arrival reveal scrubs across

export function ScrollContainer({
  children,
  heightVh = HERO_TRACK_VH,
}: {
  children?: ReactNode;
  heightVh?: number;
}) {
  const style: CSSProperties = {
    position: 'relative',
    width: '100%',
    minHeight: `${heightVh}vh`,
  };

  return (
    <div data-scroll-track style={style}>
      {children}
    </div>
  );
}
