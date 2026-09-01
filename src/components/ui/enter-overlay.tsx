'use client';

import { useEffect, useState } from 'react';
import { useAppStore } from '@/stores/app-store';
import { runEnterCeremony } from '@/lib/enter-ceremony';
import { copy } from '@/content/copy';

/**
 * EnterOverlay (architecture §9; risk R5; cinematic language — the threshold).
 *
 * The quiet threshold before the film. A single centered invitation, "Enter with
 * sound", sits over the dark opening. Tapping it runs the enter ceremony — audio
 * on + gyro permission in one gesture — then the overlay dissolves, never to
 * return. There is also a whisper-quiet "enter silently" path so sound is an
 * invitation, never a toll booth.
 *
 * It fades itself out once the ceremony has run OR the visitor chooses silence,
 * and it never blocks the reveal from beginning — the film is already breathing
 * behind it. Under reduced motion it still appears (the choice matters) but with
 * no transition flourish.
 */
export function EnterOverlay() {
  const audioOn = useAppStore((s) => s.audioOn);
  const loaded = useAppStore((s) => s.loaded);
  const [dismissed, setDismissed] = useState(false);
  const [entering, setEntering] = useState(false);

  // If audio gets enabled by any path, consider the threshold crossed.
  useEffect(() => {
    if (audioOn) setDismissed(true);
  }, [audioOn]);

  const enterWithSound = () => {
    setEntering(true);
    void runEnterCeremony().finally(() => setDismissed(true));
  };

  const enterSilently = () => setDismissed(true);

  const gone = dismissed;

  return (
    <div
      aria-hidden={gone}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 40,
        display: 'grid',
        placeItems: 'center',
        background: 'radial-gradient(120% 90% at 50% 45%, rgba(5,5,5,0.55), rgba(5,5,5,0.92) 70%)',
        opacity: gone ? 0 : 1,
        pointerEvents: gone ? 'none' : 'auto',
        transition: 'opacity 1100ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '1.4rem',
          textAlign: 'center',
          transform: gone ? 'translateY(-6px)' : 'none',
          transition: 'transform 1100ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-sans)',
            fontSize: '0.7rem',
            letterSpacing: '0.42em',
            textTransform: 'uppercase',
            color: 'var(--color-ink-muted)',
          }}
        >
          {copy.brand.name}
        </span>

        <button
          type="button"
          onClick={enterWithSound}
          disabled={entering || !loaded}
          // Keyboard/SR guard (M6 Ch5): once the threshold has dissolved (`gone`) the
          // container is aria-hidden + pointer-inert, but the buttons stay mounted for
          // the fade — so they must leave the tab order too, or Tab could land on an
          // invisible control inside an aria-hidden subtree. Before dismissal they are
          // fully reachable (they're the first affordance).
          tabIndex={gone ? -1 : 0}
          style={{
            appearance: 'none',
            cursor: loaded ? 'pointer' : 'default',
            background: 'transparent',
            border: '1px solid rgba(201,162,75,0.5)',
            color: 'var(--color-ink)',
            padding: '0.95rem 2.4rem',
            borderRadius: '999px',
            fontFamily: 'var(--font-sans)',
            fontSize: '0.82rem',
            letterSpacing: '0.24em',
            textTransform: 'uppercase',
            opacity: loaded ? 1 : 0.4,
            transition: 'opacity 600ms ease, border-color 400ms ease, background-color 400ms ease',
          }}
        >
          {copy.hero.enter}
        </button>

        <button
          type="button"
          onClick={enterSilently}
          tabIndex={gone ? -1 : 0}
          style={{
            appearance: 'none',
            cursor: 'pointer',
            background: 'transparent',
            border: 'none',
            color: 'var(--color-ink-muted)',
            fontFamily: 'var(--font-sans)',
            fontSize: '0.68rem',
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            opacity: 0.8,
          }}
        >
          Enter silently
        </button>
      </div>
    </div>
  );
}
