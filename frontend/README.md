# TUFF frontend

The TUFF web app: a strength-training log built for the gym floor. Next.js App Router, React Query, Tailwind, shadcn/ui. Installable as a PWA.

## Run

```bash
pnpm install        # from the repo root
cd frontend && pnpm dev
```

The app expects the backend on `http://localhost:4000`; set `API_URL` to point elsewhere.

## Check

```bash
pnpm lint
npx tsc --noEmit
pnpm build
```

## Layout

| Path | Holds |
|---|---|
| `app/(private)/` | Signed-in screens: dashboard, log, plans, library, buddies and the rest |
| `app/(public)/` | Login and register |
| `components/` | Shared components; `components/ui/` is shadcn |
| `hooks/query/` | React Query hooks, one file per resource |
| `lib/` | API wrapper, offline queue, workout session logic |

Product intent is in `PRODUCT.md` and the visual system in `DESIGN.md`. Architecture notes are in the root `AGENTS.md`.
