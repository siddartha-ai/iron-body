import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { AppProviders } from '@/components/providers/app-providers';
import { copy } from '@/content/copy';
import { env } from '@/lib/env';
import './globals.css';

/**
 * Root layout (Next.js App Router, architecture §11 — `app/` owns "routes, layout,
 * metadata, SEO"). Server component.
 *
 * Establishes document metadata, the warm-dark base, and mounts the app-wide client
 * providers. Per the persistent-canvas model (§1), the single <Canvas> and the tall
 * scroll container mount below this via SiteExperience.
 *
 * M4 chunk 7 (SEO / first-paint / social) fills the SSR discoverability layer beneath
 * the WebGL film — the review §6 fix for "hard to rank, slow to first paint, previews
 * poorly when shared". Everything human here is sourced from the content layer
 * (architecture §10 — "Copy lives in content, not JSX"): the title/description come
 * from `copy.meta`, the base color mirrors the theme token, and no claim is asserted
 * that the experience does not already make. It closes M0's two planted seams —
 * `copy.meta.description` and the `robots` directive ("opened up in M4 (SEO)").
 */

// Human-readable metadata, all from the content/env layer (no strings invented here).
const siteName = env.siteName;
const description = copy.meta.description;

// Placeholder-first social image: attach an OG/Twitter image ONLY once a real share
// card is registered in the content layer (copy.meta.ogImage). Empty string ⇒ omit,
// so we never emit a broken preview or fabricate photography.
const socialImages = copy.meta.ogImage ? [{ url: copy.meta.ogImage }] : undefined;

export const metadata: Metadata = {
  title: {
    default: siteName,
    template: `%s · ${siteName}`,
  },
  description,
  metadataBase: new URL(env.siteUrl),
  alternates: { canonical: '/' },
  // Chunk 7 opens the experience to crawlers — the M0 seam left this non-indexable,
  // "opened up in M4 (SEO)". metadataBase resolves the canonical + og:url below.
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    siteName,
    title: siteName,
    description,
    url: '/',
    locale: 'en_US',
    ...(socialImages ? { images: socialImages } : {}),
  },
  twitter: {
    card: socialImages ? 'summary_large_image' : 'summary',
    title: siteName,
    description,
    ...(socialImages ? { images: socialImages } : {}),
  },
};

export const viewport: Viewport = {
  themeColor: '#050505',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

/**
 * Minimal, claim-free structured data (roadmap §M4 chunk 7 — "structured data").
 *
 * A schema.org WebSite is the crawlable identity of the site: the brand name, the
 * canonical URL, and the same already-approved description — nothing more. It is
 * deliberately a website record only, never a business-listing, person, product,
 * offer, or rating type, because those would have to assert a location, an identity,
 * a price, or a result that the experience does not (yet) make. Server-rendered, so
 * it is present for crawlers on first byte.
 */
const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: siteName,
  url: env.siteUrl,
  description,
} as const;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // First-paint base (chunk 7): paint the near-black canvas (#050505, the base-bg
    // token, matching `themeColor` above) on the ROOT element so the very first frame
    // is the warm-dark base — no white flash, no layout shift — beneath and before the
    // WebGL film and the existing cinematic loader ("the loader IS Scene 1", §7). The
    // literal mirrors themeColor so it applies before the stylesheet's custom property
    // is parsed; the body/token treatment from M0 still owns everything after paint.
    // The existing loading / reduced-motion architecture is untouched.
    <html lang="en" style={{ backgroundColor: '#050505' }}>
      <body>
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger -- static, app-authored JSON-LD (no user input)
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
