import { create } from 'zustand';

/**
 * useAppStore (architecture §2).
 *
 * Global session/app flags: audio on/off (muted by default per autoplay
 * policy), reduced-motion, intro-complete, and asset-loaded state. Set by the
 * loader, the sound toggle, and the reduced-motion hook in later milestones.
 */
export interface AppState {
  /** Audio enabled by the user (always starts false — muted by default). */
  audioOn: boolean;
  /** User/system prefers reduced motion → calm variant. */
  reducedMotion: boolean;
  /** The loader-as-intro (Scene 1) has completed. */
  introComplete: boolean;
  /** Critical assets have finished loading. */
  loaded: boolean;
  /** Load progress 0..1 (drives the loader-as-intro emergence). */
  loadProgress: number;

  setAudioOn: (on: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  setIntroComplete: (complete: boolean) => void;
  setLoaded: (loaded: boolean) => void;
  setLoadProgress: (progress: number) => void;
}

export const useAppStore = create<AppState>((set) => ({
  audioOn: false,
  reducedMotion: false,
  introComplete: false,
  loaded: false,
  loadProgress: 0,

  setAudioOn: (audioOn) => set({ audioOn }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setIntroComplete: (introComplete) => set({ introComplete }),
  setLoaded: (loaded) => set({ loaded }),
  setLoadProgress: (loadProgress) => set({ loadProgress }),
}));
