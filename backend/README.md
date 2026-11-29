# TUFF backend

REST API for TUFF, a strength-training log. Hono on Node, MongoDB through Mongoose, Redis for rate limiting.

## Run

```bash
pnpm install        # from the repo root
cd backend && pnpm dev
```

Environment variables are listed in `.env.example`. Development reads `.env.local`; production reads `.env`.

## Check

```bash
npx tsc --noEmit    # type check
pnpm test           # Vitest
```

Tests that call the HTTP app need Redis on `localhost:6379`.

## Layout

Request flow: `routes → controllers → services → repositories → models`.

| Folder | Holds |
|---|---|
| `routes/` | Endpoint wiring, one file per resource |
| `controllers/` | Input validation and HTTP responses |
| `services/` | Business rules |
| `repositories/` | All database reads and writes |
| `models/` | Mongoose schemas and types |
| `middlewares/` | Auth, error handling, logging, rate limiting |
| `lib/` | Database, S3, web push and other external clients |
| `utils/` | Shared helpers and error classes |

The rules for each layer are in `AGENTS.md`.
