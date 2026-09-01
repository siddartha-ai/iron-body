'use client';

import { useAppStore } from '@/stores/app-store';
import { featureFlags } from '@/config/feature-flags';

/**
 * SoundToggle (architecture §4 AudioSystem; §9).
 *
 * A persistent, unobtrusive control in the corner to mute/unmute the ambient bed
 * after the entry ceremony. Two thin bars that shift to an "×"-crossed rest state
 * when muted — no icon font, no dependency, legible at a glance. Hidden entirely
 * when the audio subsystem is flagged off.
 *
 * It only toggles state; the AudioSystem owns the element and the volume ramp.
 */
export function SoundToggle() {
  const audioOn = useAppStore((s) => s.audioOn);
  const setAudioOn = useAppStore((s) => s.setAudioOn);

  if (!featureFlags.audio) return null;

  return (
    <button
      type="button"
      onClick={() => setAudioOn(!audioOn)}
      aria-pressed={audioOn}
      aria-label={audioOn ? 'Mute sound' : 'Unmute sound'}
      style={{
        position: 'fixed',
        top: '1.5rem',
        right: '1.5rem',
        zIndex: 30,
        display: 'inline-flex',
        alignItems: 'flex-end',
        gap: '3px',
        height: '20px',
        padding: '6px',
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
      }}
    >
      {[0.5, 0.85, 1, 0.7].map((h, i) => (
        <span
          key={i}
          aria-hidden
          style={{
            display: 'block',
            width: '2px',
            height: `${(audioOn ? h : 0.28) * 16}px`,
            background: audioOn ? 'var(--color-gold)' : 'var(--color-ink-muted)',
            transition: 'height 420ms cubic-bezier(0.22, 1, 0.36, 1), background-color 300ms ease',
          }}
        />
      ))}
    </button>
  );
}
