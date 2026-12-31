# AGENTS.md

Guidance for coding agents working in this repository. `CLAUDE.md` is a symlink to this file.

## Commands

### Development

```bash
# Start all services (frontend + backend) in parallel
pnpm dev

# Frontend only
cd frontend && pnpm dev

# Backend only
cd backend && pnpm dev
```

### Build & Lint

```bash
# Build backend
cd backend && pnpm build

# Build frontend
cd frontend && pnpm build

# Lint frontend
cd frontend && pnpm lint

# Type check (either workspace). Do not use the build for this.
npx tsc --noEmit
```

### Testing

```bash
# Run backend tests (Vitest)
cd backend && pnpm test

# Run a single test file
cd backend && pnpm vitest run src/path/to/file.test.ts

# Run frontend tests (Vitest; pure functions under lib/, hooks/ and components/)
cd frontend && pnpm test
```

Tests that call the HTTP app (`app.request(...)`) pass through the rate limiter, so they need Redis on `localhost:6379`. Service-level tests mock the repositories and need nothing running.

### Docker

```bash
# Start full stack (frontend, backend, MongoDB, Redis)
docker-compose up
```

## Architecture

This is a **pnpm monorepo** with two workspaces: `backend/` and `frontend/`.

### Backend (`backend/src/`)

Hono HTTP framework with clean architecture layers:

- **`routes/`** — Endpoint definitions; grouped by feature, mounted in `index.ts`
- **`controllers/`** — Input validation and delegation to services
- **`services/`** — Business logic; most complexity lives here
- **`repositories/`** — Data access abstraction over Mongoose models
- **`models/`** — Mongoose schemas (User, Log, Plan, Workout, WorkoutSession, Exercise, Buddy, PushSubscription, Post, etc.)
- **`middlewares/`** — Auth (JWT), error handling, logging, rate limiting (Redis-backed)
- **`lib/`** — Database connection, S3 client, external service setup
- **`utils/`** — Shared types, constants, error classes, helpers

Request flow: `routes → controllers → services → repositories → models`

Key integrations: OpenAI (AI coaching), AWS S3 (file storage), Google OAuth, Redis (caching + rate limiting), Web Push (rest-timer alerts).

Static routes must be registered before a `/:id` route on the same prefix (`/plans/order`, `/buddies/activity`), or the word is validated as an id and rejected.

### Frontend (`frontend/`)

Next.js 16 App Router with React 19.

- **`app/(private)/`** — Auth-protected routes: `dashboard`, `buddies`, `log`, `logs`, `plans`, `library`, `profile`, `stats`, `coach`, `utility`, `feedback`. `feed` still exists but nothing links to it; `buddies` replaced it in the nav.
- **`app/(public)/`** — `login`, `register`
- **`app/onboarding/`** — First-time user flow
- **`components/ui/`** — Radix UI + Shadcn base components
- **`components/`** — Feature-aware shared components (BottomNav, PageHeader, TimerPill, etc.)
- **`hooks/query/`** — React Query hooks per feature
- **`lib/api.ts`** — Central `apiFetch` wrapper: handles token refresh on 401, rate-limit retries (429), and error toasts
- **`lib/store.ts`** — Zustand global client state
- **`lib/offlineQueue.ts`** — Offline support: which queries are cached on the device, and the mutation defaults that let a queued save run after a reload
- **`lib/workoutSession.ts`** — The running workout clock, per-session exercise swaps, and grouping logs into sessions
- **`contexts/`** — React Context for shared timer state

State management: React Query for server state, Zustand for client state, React Context for ephemeral shared state (timer).

### Offline

New logs and finished sessions are queued, not sent directly. Their request, retry and cache-refresh logic is registered once with `queryClient.setMutationDefaults` in `lib/offlineQueue.ts`, and the hooks (`useCreateLog`, `useSaveWorkoutSession`) only pass a `mutationKey`. Keep it that way: a save restored after a reload has only those defaults to run with, so logic put in a hook's own options is lost. Pass UI reactions to `mutate(...)` instead.

Each queued log carries a device-made `clientId`; the server returns the saved log when it sees the same id again, so retries cannot duplicate.

Rules for anything that can be saved offline:

- The device makes the id, and the endpoint accepts the same request twice without a second record.
- Never disable a button on `isPending` for a queued save. With no signal it stays pending, and the button stays dead.
- Do not patch the cache with `setQueryData` in `onMutate` for a queued save. Read the queue and merge it into the list, as `lib/food/` does.
- A query a screen needs with no signal goes in `OFFLINE_QUERY_KEYS`.

### Phone UI rules

- **Back:** use `BackButton` or `useGoBack`. After a save or delete, go back or `router.replace`; a `push` makes the back swipe reopen the form.
- **Loading:** show `Skeleton` shapes, only while there is no data. Cached data stays on screen during a refetch.
- **Tap areas:** 44px. If the control must look smaller, add `hit-slop`.
- **Bottom padding:** pages use `pb-nav`, which clears the nav and the home bar.
- **Inputs:** set `inputMode`, `enterKeyHint` and `autoComplete`.
- **Motion:** 200ms or less, on `transform` and `opacity`. Do not animate what the user does many times a day.

### Authentication

JWT stored in HttpOnly cookies: a 15-minute `access_token` and a 30-day `refresh_token`. The `apiFetch` wrapper in `lib/api.ts` automatically refreshes tokens on 401 and retries the original request — no manual handling needed in feature code.

A page guard must treat either cookie as signed in. The access cookie is usually gone after 15 idle minutes while the session is still valid, and guarding on it alone logs the user out. Only a 401 from `/api/auth/refresh` means the session is over; a failed refresh for any other reason is a network problem.

### API Base URL

- **Dev (Docker):** `http://backend:4000`
- **Production:** relative paths (same origin)

Configured in `lib/api.ts`; do not hardcode URLs in feature code.

### Path Alias

Frontend uses `@/*` → `./*`, the `frontend/` folder itself (configured in `tsconfig.json`).

## CI/CD

`.github/workflows/ci.yml` runs on every push to `main` and every pull request.

- **Pull request:** backend type check and tests, frontend lint and type check. Nothing is built or deployed.
- **Push to `main`:** the same checks, then both Docker images are built from the repo root and pushed, then the EC2 server pulls and restarts, then `/api/health` and the home page are checked.

Every push to `main` deploys to production, so land changes through a pull request. Secrets, the `DOMAIN` variable and rollback are described in `deployed/README.MD`.
