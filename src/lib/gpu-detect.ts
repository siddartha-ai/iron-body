/**
 * Boot-time GPU capability heuristic (architecture §8 PerformanceManager —
 * "GPU tier detection at boot").
 *
 * A lightweight, dependency-free guess at the right STARTING quality tier so the
 * first seconds render sensibly before live FPS sampling takes over. It is only
 * a seed: the PerformanceManager's rolling-average sampler + hysteresis is the
 * real authority and will correct an optimistic or pessimistic guess quickly.
 *
 * Signals used (best-effort, all optional across browsers):
 *   - coarse pointer / mobile UA  → lean lower (thermal + memory constrained)
 *   - navigator.deviceMemory      → RAM proxy
 *   - navigator.hardwareConcurrency → CPU proxy
 *   - unmasked WebGL renderer string → obvious software / low-end GPUs
 */
import type { QualityTier } from '@/types';

interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
}

function isMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) {
    // Coarse pointer strongly implies touch/mobile.
    return true;
  }
  return /Android|iPhone|iPad|iPod|Mobile|Silk/i.test(navigator.userAgent);
}

function rendererString(): string {
  if (typeof document === 'undefined') return '';
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ?? (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return 'no-webgl';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return '';
    return String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '').toLowerCase();
  } catch {
    return '';
  }
}

/** Best-effort initial tier. Conservative on mobile; generous on strong desktop. */
export function detectInitialTier(): QualityTier {
  if (typeof window === 'undefined') return 'high'; // SSR guard (never actually runs)

  const renderer = rendererString();
  if (
    renderer === 'no-webgl' ||
    renderer.includes('swiftshader') ||
    renderer.includes('llvmpipe')
  ) {
    return 'low';
  }

  const nav = navigator as NavigatorWithMemory;
  const memory = nav.deviceMemory ?? 4;
  const cores = nav.hardwareConcurrency ?? 4;
  const mobile = isMobile();

  if (mobile) {
    // Modern phones can do the lite 2.5D path; weak ones fall to video.
    if (memory >= 4 && cores >= 6) return 'medium';
    return 'low';
  }

  // Desktop / laptop.
  if (memory <= 4 || cores <= 4) return 'medium';
  return 'high';
}
