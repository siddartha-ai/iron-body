# PROJECT ATLAS

Cinematic bodybuilding-coach experience — a persistent-canvas, scroll-as-playhead, 2.5D-from-real-photography web experience.

> **Status: Milestone M0 — Foundations.** This repository currently contains the project *foundation only*: tooling, configuration, the architectural spine (stores, scroll bridge, Director, storyboard/content schemas), and the design-system tokens. **There is no website yet** — no hero, no scenes, no chapters, no placeholder sections. Those are built from M1 onward on top of this spine.

## Stack

- **Next.js 15** (App Router) · **React 19** · **TypeScript** (strict)
- **Tailwind CSS** — encodes the locked visual language (warm-dark, `#050505`, gold/crimson)
- **React Three Fiber** + **drei** + **postprocessing** + **three** — the persistent WebGL world
- **GSAP** — DOM typography timelines synced to scroll
- **Lenis** — the *sole* scroll authority (no drei `ScrollControls`)
- **Framer Motion** — UI micro-interactions only
- **Zustand** — focused stores (scroll / quality / input / app)
- **TanStack React Query** — data foundation (conversion, later milestones)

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

The tree is organized around *the film* (domain), not generic buckets. See `PROJECT ATLAS — Production Architecture` for the full design; key M0 modules:

| Path | Role (architecture §) |
|---|---|
| `src/three/Director.ts` | Samples the storyboard → world state each frame (§1, §3) |
| `src/story/schema.ts` | Typed storyboard (the film as data) (§3) |
| `src/story/easing.ts` | Bespoke weighted easing registry (§3) |
| `src/story/storyboard.ts` | The storyboard instance (empty in M0) |
| `src/scroll/` | Lenis config + two-value damping model (§2) |
| `src/stores/` | `scroll` / `quality` / `input` / `app` (§2) |
| `src/config/` | Quality tiers, perf budgets, feature flags (§8) |
| `src/content/` | Content-agnostic slot layer + theme tokens (§10) |
| `src/lib/` | env, math/spline utilities |
| `public/assets/` | photos, depth, masks, videos, textures, hdri, fonts, audio |

### Path aliases

`@/*` → `src/*`, plus scoped aliases: `@three/* @story/* @scroll/* @stores/* @systems/* @components/* @hooks/* @content/* @lib/* @config/* @types/*`, and `@app/*` → `app/*`.

## Environment

Copy `.env.example` → `.env.local`. All variables are read through the typed loader in `src/lib/env.ts`; nothing else touches `process.env`.
