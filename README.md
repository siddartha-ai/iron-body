# Iron Body

A cinematic website for a bodybuilding coach, code-named **Project Atlas**. Scrolling plays the page like a film: one persistent WebGL canvas turns real photography into a 2.5D scene using depth maps.

## Status

Milestone 7 is complete. The arrival hero uses real photography; the Discipline, Transformation, Legacy and Decision chapters still use placeholder images. See the [M7 report](M7-REPORT.md) for details.

## Features

- **Scroll-driven film:** a Director samples a typed storyboard and updates the 3D world each frame
- **2.5D photography:** colour, depth and mask plates with displacement, in three quality tiers
- **Conversion flow:** lead form, application form and info panel
- **Accessibility:** reduced-motion support and an `aria-hidden` canvas
- **Analytics layer:** typed events behind a single bridge

## Getting started

Requires Node.js 20.11 or later.

```bash
git clone https://github.com/siddartha-ai/iron-body.git
cd iron-body
npm install
cp .env.example .env.local
npm run dev
```

Then open http://localhost:3000.

## Stack

- **Next.js 15** (App Router) · **React 19** · **TypeScript** (strict)
- **Tailwind CSS** — encodes the locked visual language (warm-dark, `#050505`, gold/crimson)
- **React Three Fiber** + **drei** + **postprocessing** + **three** — the persistent WebGL world
- **GSAP** — DOM typography timelines synced to scroll
- **Lenis** — the *sole* scroll authority (no drei `ScrollControls`)
- **Framer Motion** — UI micro-interactions only
- **Zustand** — focused stores (scroll / quality / input / app)
- **TanStack React Query** — data foundation

## Scripts

```bash
npm run dev          # start the dev server
npm run build        # production build
npm run typecheck    # tsc --noEmit (strict)
npm run lint         # next lint (app + src)
npm run format       # prettier --write
```

Git hooks (Husky): **pre-commit** runs lint-staged (ESLint + Prettier); **commit-msg** enforces Conventional Commits (Commitlint).

## Architecture map

The tree is organized around *the film* (domain), not generic buckets. Key modules:

| Path | Role |
|---|---|
| `src/three/Director.ts` | Samples the storyboard → world state each frame |
| `src/story/schema.ts` | Typed storyboard (the film as data) |
| `src/story/easing.ts` | Bespoke weighted easing registry |
| `src/story/storyboard.ts` | The storyboard instance |
| `src/scroll/` | Lenis config + two-value damping model |
| `src/stores/` | `scroll` / `quality` / `input` / `app` |
| `src/config/` | Quality tiers, perf budgets, feature flags |
| `src/content/` | Content-agnostic slot layer + theme tokens |
| `src/lib/` | env, math/spline utilities |
| `public/assets/` | photos, depth, masks, videos, textures, hdri, fonts, audio |

### Path aliases

`@/*` → `src/*`, plus scoped aliases: `@three/* @story/* @scroll/* @stores/* @systems/* @components/* @hooks/* @content/* @lib/* @config/* @types/*`, and `@app/*` → `app/*`.

## Environment

Copy `.env.example` → `.env.local`. All variables are read through the typed loader in `src/lib/env.ts`; nothing else touches `process.env`.
