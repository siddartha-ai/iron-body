'use client';

import { useInputStore } from '@/stores/input-store';
import type { Vec2 } from '@/types';

/**
 * useLook (architecture §11 hooks; §9).
 *
 * DOM-side read of the unified look vector (mouse + gyro). Useful for DOM
 * overlays that want to parallax subtly with the same input the 3D world uses
 * (e.g. the cursor-light element, drifting typography). The 3D systems read the
 * input store in useFrame; this is the React accessor for DOM.
 */
export function useLook(): Vec2 {
  return useInputStore((s) => s.look);
}
