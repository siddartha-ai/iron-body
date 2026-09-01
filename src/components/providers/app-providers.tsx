'use client';

import type { ReactNode } from 'react';
import { QueryProvider } from '@/components/providers/query-provider';

/**
 * Root client-provider composition.
 *
 * A single mount point for app-wide client providers, kept separate from the
 * server `layout.tsx` so the layout stays a server component. M0 wires only
 * React Query; later milestones add more here (e.g. an input/gyro provider)
 * without touching the layout.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return <QueryProvider>{children}</QueryProvider>;
}
