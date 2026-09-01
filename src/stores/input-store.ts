import { create } from 'zustand';
import type { Vec2 } from '@/types';

/**
 * useInputStore (architecture §2, §9).
 *
 * Input abstraction: mouse (pointer) and device orientation (gyro) both feed
 * the SAME normalized `look` vector, so reactive systems are input-agnostic.
 * Components (a later milestone) write `look`; systems read it. M0 defines the
 * contract; no listeners are attached yet.
 */
export interface InputState {
  /** Normalized look vector, each axis roughly -1..1, centered at 0. */
  look: Vec2;
  /** Whether a pointer is currently active (hover-capable device). */
  pointerActive: boolean;
  /** Whether gyro is the active input source (mobile). */
  gyroActive: boolean;
  /** Id of the currently hovered interactive target, if any. */
  hoverTarget: string | null;

  setLook: (look: Vec2) => void;
  setPointerActive: (active: boolean) => void;
  setGyroActive: (active: boolean) => void;
  setHoverTarget: (target: string | null) => void;
}

export const useInputStore = create<InputState>((set) => ({
  look: { x: 0, y: 0 },
  pointerActive: false,
  gyroActive: false,
  hoverTarget: null,

  setLook: (look) => set({ look }),
  setPointerActive: (pointerActive) => set({ pointerActive }),
  setGyroActive: (gyroActive) => set({ gyroActive }),
  setHoverTarget: (hoverTarget) => set({ hoverTarget }),
}));
