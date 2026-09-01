import { conversion } from '@/content/conversion';
import type { ConversionIntent } from '@/stores/conversion-store';

/**
 * Intent → surface header copy (M4 chunk 2, "Conversion Surface Shell").
 *
 * The shell is intent-routed: `useConversionStore` records WHY the visitor opened
 * the surface (`apply` | `consult` | `email` | `info`), and the surface shows the
 * matching header words. This is the ONE piece of the surface that is pure,
 * content-only logic, so it lives beside the component as its own module — that
 * keeps the mapping node-testable (the offline smoke exercises it without a DOM)
 * and keeps the component free of a copy-selection `switch`.
 *
 * It only chooses WHICH already-authored copy slot to read; it invents no strings
 * (architecture §10 — "copy lives in content, not JSX"). The bodies those headers
 * introduce — the application form, the lead-capture email path, the rational-brain
 * program/process/pricing surface — are LATER M4 chunks; this chunk renders only
 * the header + a placeholder body region for them to mount into.
 */

/** The resolved header words the surface renders for a given intent. */
export interface ConversionHeader {
  readonly eyebrow: string;
  readonly title: string;
  readonly intro: string;
}

/**
 * Resolve the header copy for an intent, reading straight from the locked M4
 * `conversion` content module. `consult` shares the application header for now (it
 * is the same high-intent ask — a dedicated consultation variant is a later chunk);
 * a null/unknown intent falls back to `apply` so the surface always has real words.
 */
export function headerForIntent(intent: ConversionIntent | null): ConversionHeader {
  switch (intent) {
    case 'email':
      return {
        eyebrow: conversion.leadCapture.eyebrow,
        title: conversion.leadCapture.title,
        intro: conversion.leadCapture.intro,
      };
    case 'info':
      return {
        eyebrow: conversion.investment.eyebrow,
        title: conversion.investment.headline,
        intro: conversion.investment.detail,
      };
    case 'apply':
    case 'consult':
    default:
      return {
        eyebrow: conversion.apply.eyebrow,
        title: conversion.apply.title,
        intro: conversion.apply.intro,
      };
  }
}
