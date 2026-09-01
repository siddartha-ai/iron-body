import { create } from 'zustand';

/**
 * useConversionStore (architecture §2 — "small, focused stores, not one
 * god-store"; roadmap §M4 — "Conversion System"). The M4 conversion STATE spine.
 *
 * A single, minimal source of truth for whether a conversion surface is open and
 * WHICH intent the visitor arrived with, so every entry point — the persistent
 * `ConversionCTA` "Begin" primitive (M1), the express skip-to-apply affordance, the
 * Decision chapter's climactic ask, and the not-ready lead path — routes through
 * one place instead of each owning its own local open/close state.
 *
 * Kept deliberately tiny (mirrors `useAppStore`'s flag-and-setter shape): the
 * surface it controls, the forms, validation, and the scheduler/email/CRM submit
 * seams are all LATER M4 chunks. Defining the contract now — before any consumer —
 * follows the M3 precedent (the content-foundation chunk defined manifest factories
 * that no runtime path used yet); it lets the surface-shell chunk focus purely on
 * UI + wiring.
 *
 * INTEGRATION SEAM (wired in the next M4 chunk, NOT here): the M1 primitive already
 * dispatches a `window` CustomEvent `'atlas:begin'` as an explicit placeholder seam
 * (see `components/ui/conversion-cta.tsx`). The conversion surface will listen for
 * that event and call `openConversion('apply')`. This chunk changes ZERO runtime
 * behavior — the store simply exists, unsubscribed, until that consumer lands.
 */

/**
 * Why the visitor opened the conversion surface — routes which content the surface
 * shows (a later chunk maps each to `content/conversion` + `content` slots):
 *  - `apply`   — high-intent application (the Decision ask, express CTA).
 *  - `consult` — book a conversation / consultation.
 *  - `email`   — low-commitment lead capture for the ~95% not ready to apply.
 *  - `info`    — the rational-brain surface (program breakdown, process, pricing).
 */
export type ConversionIntent = 'apply' | 'consult' | 'email' | 'info';

export interface ConversionState {
  /** Whether a conversion surface is currently open. */
  open: boolean;
  /** The intent the surface was opened with (null while closed). */
  intent: ConversionIntent | null;

  /** Open the conversion surface with a given intent. */
  openConversion: (intent: ConversionIntent) => void;
  /** Close the conversion surface and clear the intent. */
  closeConversion: () => void;
}

export const useConversionStore = create<ConversionState>((set) => ({
  open: false,
  intent: null,

  openConversion: (intent) => set({ open: true, intent }),
  closeConversion: () => set({ open: false, intent: null }),
}));
