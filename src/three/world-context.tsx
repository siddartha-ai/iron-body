'use client';

import { createContext, useContext, useRef, type ReactNode } from 'react';
import type { MutableRefObject } from 'react';
import { Director } from '@/three/Director';
import { storyboard } from '@/story/storyboard';
import { IDENTITY_WORLD_STATE } from '@/story/identity-state';
import type { WorldState } from '@/story/schema';

/**
 * WorldContext (architecture §1 — Persistent Canvas + Director).
 *
 * Holds the single Director instance and a MUTABLE ref to the current
 * WorldState. The DirectorDriver samples the storyboard once per frame and
 * writes the result into `worldRef.current`; every system reads that ref inside
 * its own useFrame. Nothing here goes through React state, so sampling the film
 * 60×/sec never triggers a re-render — the render path stays clean (§2).
 *
 * Coordination is strictly one-directional: DirectorDriver → worldRef → systems.
 * Systems never read each other; they only read the world.
 */
interface WorldContextValue {
  readonly director: Director;
  /** The latest sampled world state. Read-only for systems; written by driver. */
  readonly worldRef: MutableRefObject<WorldState>;
}

const WorldContext = createContext<WorldContextValue | null>(null);

export function WorldProvider({ children }: { children: ReactNode }) {
  // Director + world ref are created once and live for the canvas's lifetime.
  const directorRef = useRef<Director | null>(null);
  if (directorRef.current === null) {
    directorRef.current = new Director(storyboard);
  }
  const worldRef = useRef<WorldState>(IDENTITY_WORLD_STATE);

  const valueRef = useRef<WorldContextValue | null>(null);
  if (valueRef.current === null) {
    valueRef.current = { director: directorRef.current, worldRef };
  }

  return <WorldContext.Provider value={valueRef.current}>{children}</WorldContext.Provider>;
}

/** Access the Director + world ref. Throws if used outside the provider. */
export function useWorld(): WorldContextValue {
  const ctx = useContext(WorldContext);
  if (!ctx) {
    throw new Error('useWorld must be used within a <WorldProvider>');
  }
  return ctx;
}
