'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

/**
 * React Query provider (roadmap M0 — "Configure React Query").
 *
 * Data-fetching foundation for later milestones (e.g. M4 conversion: booking,
 * lead capture, analytics). Created once per client via useState so the client
 * survives re-renders but is not shared across requests on the server.
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
