'use client';

import { useAppStore } from '@/stores/app-store';
import { useInputStore } from '@/stores/input-store';

/**
 * The enter/unmute ceremony logic (architecture §9; risk R5 — "one-tap unmute
 * ceremony that DOUBLES as gyro permission").
 *
 * Browsers block both autoplay audio and (on iOS 13+) DeviceOrientation until a
 * real user gesture. We spend a SINGLE tap on both: the visitor taps "Enter with
 * sound", and inside that gesture we (a) flip audio on and (b) request device-
 * orientation permission, flipping gyro on if granted. One elegant act, two
 * unlocks — no permission nag, no muted-forever trap.
 */

/** iOS 13+ exposes a static requestPermission() on the orientation event ctor. */
type OrientationPermission = 'granted' | 'denied' | 'default';
interface DeviceOrientationEventIOS {
  requestPermission?: () => Promise<OrientationPermission>;
}

function iosOrientationCtor(): DeviceOrientationEventIOS | null {
  if (typeof window === 'undefined') return null;
  const ctor = (window as unknown as { DeviceOrientationEvent?: DeviceOrientationEventIOS })
    .DeviceOrientationEvent;
  return ctor ?? null;
}

/** Whether this device exposes an explicit orientation-permission prompt (iOS). */
export function orientationNeedsPermission(): boolean {
  const ctor = iosOrientationCtor();
  return typeof ctor?.requestPermission === 'function';
}

/** Whether the device is likely gyro-capable at all (coarse pointer / touch). */
export function isLikelyTouchDevice(): boolean {
  if (typeof matchMedia !== 'function') return false;
  return matchMedia('(pointer: coarse)').matches;
}

/**
 * Run the ceremony from within a user-gesture handler. Enables audio immediately
 * (the sticky activation window covers the subsequent play()), then attempts the
 * orientation-permission request on devices that require it, enabling gyro on
 * success. On desktop / non-iOS the gyro step is a no-op and the pointer keeps
 * driving `look`.
 */
export async function runEnterCeremony(): Promise<void> {
  // 1) Audio — flip inside the gesture so AudioSystem's play() is allowed.
  useAppStore.getState().setAudioOn(true);

  // 2) Gyro — request permission where required, else opportunistically enable.
  const ctor = iosOrientationCtor();
  const setGyroActive = useInputStore.getState().setGyroActive;

  if (ctor && typeof ctor.requestPermission === 'function') {
    try {
      const result = await ctor.requestPermission();
      if (result === 'granted') setGyroActive(true);
    } catch {
      /* User dismissed or API unavailable — pointer input remains the fallback. */
    }
  } else if (isLikelyTouchDevice()) {
    // Non-iOS touch devices expose orientation without an explicit prompt.
    setGyroActive(true);
  }
}
