# Business OS: web app

A multi-tenant CRM for small businesses in Central Asia (TJS, English / Russian / Tajik). Its core is the
**unified inbox** (`/communications`: Telegram, Instagram, WhatsApp, email) linked to contacts, deals and tasks.

This repository is the web frontend. The API lives in the sibling repository `BUSINES OS BECKEND` (.NET 10, EF Core, PostgreSQL).

| | |
|---|---|
| Framework | Next.js 16 (App Router, React 19, React Compiler), TypeScript |
| State / data | Redux Toolkit + RTK Query; SignalR for real time |
| UI | Tailwind CSS 4, shadcn-style components on Base UI, dnd-kit |
| i18n | next-intl, `src/messages/{en,ru,tj}.json` (chat strings in `src/messages/chat/`) |
| Tests | Vitest + Testing Library (components), Playwright (end to end) |

> **This is not the Next.js you may know.** Next 16 renamed `middleware.ts` to `proxy.ts` and has other breaking changes.
> Read the relevant guide in `node_modules/next/dist/docs/` before changing framework-level code (see `AGENTS.md`).

## Quick start (development)

You need Node.js 22+ and a running API.

1. **Start the API** (in the backend repo): `.\scripts\dev.ps1`. It serves `https://localhost:7129`
   (and `http://localhost:5129`), applies EF migrations and needs PostgreSQL plus user-secrets; the backend README lists them.
2. **Configure the web app**: `cp .env.example .env.local` and adjust (see [Configuration](#configuration)).
3. **Install and run**:

   ```bash
   npm ci
   npm run dev          # https://localhost:5173 (Next's experimental HTTPS, self-signed certificate)
   ```

4. Open <https://localhost:5173>, register a company or sign in.

Why HTTPS in development: the refresh-token cookie is set by the API origin. Chrome treats an `http://` API as cross-site to an
`https://` page, so the API runs with `COOKIE_SECURE=true` and `COOKIE_SAMESITE=None`. Keep both on the same scheme.

## Configuration

Only `NEXT_PUBLIC_*` variables are read, and they are **inlined into the browser bundle at build time**
(changing one needs a rebuild, including in Docker).

| Variable | Default | Meaning |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | none (required) | Address the *browser* uses to reach the API, e.g. `https://localhost:7129` |
| `NEXT_PUBLIC_APP_NAME` | `Business OS` | Name shown in call notifications and titles |
| `NEXT_PUBLIC_ENABLE_EXTRA_MODULES` | `false` | `true` shows Inventory, Contracts and Files in the sidebar (hidden for the current MVP; the code is intact) |
| `NEXT_PUBLIC_SHOW_E2E_USERS` | `false` | Show the dev-only `@e2e.test` users in user lists (the Playwright runs set it) |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 5173 with HTTPS |
| `npm run build` / `npm start` | Production build / serve it on 5173 |
| `npm run lint` | ESLint (must have 0 errors; warnings are tolerated) |
| `npx tsc --noEmit` | Type check |
| `npx vitest run` (or `npm run test:components`) | Component and unit tests |
| `npm run test:chat` | Pure-function chat library tests (Node test runner) |
| `npm run e2e`, `e2e:qa`, `e2e:live` | Playwright suites, see [End-to-end tests](#end-to-end-tests) |

CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm run lint`, `npx tsc --noEmit` and `npx vitest run` on pushes to `main` and on pull requests.

## Project layout

```
src/
  app/[locale]/
    (auth)/            login, register, accept-invite
    (dashboard)/       the authenticated app: communications, contacts, deals (+ /deals/[id]), tasks,
                       invoices, calendar, reports, automation, ai, settings/*, ...
    (marketing)/       landing page
  components/<area>/   UI per feature (deals, contacts, tasks, communications, settings, ...); ui/ = primitives
  lib/api/*.api.ts     one RTK Query slice per backend area, all injected into baseApi
  lib/permissions/     role / permission constants and helpers; components/guards/ = RouteGuard, PermissionGuard
  lib/chat/            chat types and pure helpers (SignalR events, channels, formatting)
  messages/            en / ru / tj translations
  store/               Redux store, auth slice, error-toast middleware
  proxy.ts             next-intl locale routing (no auth here)
docs/
  api/swagger.json     machine-readable API contract (regenerated from the backend)
  api/FRONTEND_HANDOFF.md   prose contract: error shapes, events, per-feature notes
  BACKEND_REQUESTS.md  open contract questions for the backend (write here instead of guessing)
tests/components/      Vitest component tests;  e2e/  Playwright specs
```

Authentication is client-side: `SessionProvider` runs `POST /auth/refresh` then `GET /users/me`, and redirects to
`/login?next=...` on failure. Role checks are in `RouteGuard` / `PermissionGuard` / `useCanMutate`; the server enforces them again.

### Conventions worth knowing

- **Three languages for everything.** Add a key to `en.json`, `ru.json` and `tj.json` together.
- **Mutations hide, they do not just disable**, for roles that cannot use them (`useCanMutate`, `PermissionGuard`).
- **Optimistic concurrency.** Deals, contacts and invoices carry `rowVersion`; send it back on edits. A `409 record_modified`
  shows a "changed by someone else" toast and closes the stale form.
- **Errors** are toasted centrally by `src/store/errorMiddleware.ts`; endpoints that handle their own errors are listed in `SILENT_ENDPOINTS`.
- **Pipelines.** `deal.stage` is a legacy six-value enum kept for reports; render `stageName` / `stageColor` and change stages with `POST /deals/{id}/move`.
- **Contract questions** go into `docs/BACKEND_REQUESTS.md`; update `docs/api/` whenever the backend regenerates its swagger and handoff.

## Testing

```bash
npx vitest run          # component tests in tests/components (API replaced by a fetch mock, real Redux store)
npx tsc --noEmit
npm run lint
```

### End-to-end tests

Playwright drives a real browser against a running web app and API (default `https://localhost:5173`, set `E2E_BASE_URL` to change it).
`e2e/global-setup.ts` signs in the dev-only e2e users from `e2e/.env.e2e` and stores their sessions in `e2e/.auth/` (gitignored).
Create those users first with the backend's Development-only seed command (`dotnet run --project apps/api/WebApi -- seed-e2e`). Set `E2E_HEADLESS=1` for a headless run.
Reports and artifacts go to `e2e/report/` (gitignored).

## Docker

`docker-compose.yml` starts PostgreSQL 16, the API (built from the sibling backend repo) and the web app. The API applies its own EF migrations on start.

```bash
cp compose.env.example compose.env          # fill in POSTGRES_PASSWORD and the three secrets (min. 32 characters each)
docker compose --env-file compose.env up --build
```

- web <http://localhost:3000>, API <http://localhost:8080> (Swagger UI at `/docs`), PostgreSQL on `127.0.0.1:5433`.
- The backend is expected at `../BUSINES OS BECKEND`; set `BACKEND_DIR` in `compose.env` if it lives elsewhere.
- Defaults suit local evaluation: `http://localhost` for both apps, uploads on a Docker volume (`ASPNETCORE_ENVIRONMENT=Development`).
  For a real deployment put both behind an HTTPS reverse proxy and set `API_ENVIRONMENT=Production` (needs the `AWS_*` S3 values),
  `COOKIE_SECURE=true`, `TRUST_FORWARDED_HEADERS=true` (only when the API is reachable solely through that proxy),
  and `NEXT_PUBLIC_API_URL` to the API's public address. The web image must be rebuilt after changing it.
- Single images: `docker build -t businessos-web --build-arg NEXT_PUBLIC_API_URL=http://localhost:8080 .` (web) and
  `docker build -t businessos-api "../BUSINES OS BECKEND/apps/api"` (API).
- Telegram, Instagram and WhatsApp webhooks need the API to be reachable from the internet over HTTPS (`PUBLIC_URL`); use a tunnel for local tests.

## Troubleshooting

- **Signed out on every reload / refresh fails**: the API and the web app must share a scheme and the API needs the matching `COOKIE_SECURE` / `COOKIE_SAMESITE` (see above), and `CORS_ORIGIN` must list the web origin.
- **Everything returns 404 or network errors after pulling**: pending EF migrations. Run the API's migrations (`dotnet ef database update` or `scripts/dev.ps1`).
- **Port 5173 busy**: `npm run dev` runs `kill-port 5173` first; stop the other process if it is not yours.
- **`next start` does nothing useful in Docker**: the image uses the standalone server (`node server.js`); `NEXT_OUTPUT=standalone` is set only during the image build.
