import { SiteExperience } from '@/components/layout/site-experience';

/**
 * Site entry route (architecture §11 `app/(site)/page.tsx`).
 *
 * M1 — the hero vertical slice ("The Arrival"). Mounts the full persistent-canvas
 * experience: the single WebGL film, the DOM-side runtime (scroll/input/audio/
 * loader), the tall scroll track, and the hero overlays. Everything is a client
 * composition (WebGL + Lenis need the browser), assembled in SiteExperience so
 * this route stays a thin mount point. Later milestones add chapters below the
 * arrival without changing this file's shape.
 */
export default function Page() {
  return (
    <main>
      <SiteExperience />
    </main>
  );
}
