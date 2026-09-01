# Maintenance Management

Asset, Maintenance & Repair Management System for printers, machines,
production equipment, vehicles and motorcycles — implementing Version 1
("Must Have") of the [Maintenance System Master Specification v1.0](.).

One `Asset` core with category-specific extensions (e.g. `VehicleDetail`)
backs every repair, PM plan, downtime record, and cost entry, so nothing is
split into per-category databases (spec section 2.1).

## Stack

| Layer | Choice |
|---|---|
| Frontend + Backend | Next.js 16 (App Router), TypeScript, Tailwind CSS |
| Database | PostgreSQL via Prisma ORM |
| Auth | Custom JWT session cookie + bcrypt password hashing |
| File storage | Local disk behind a `StorageAdapter` interface (swap for S3 later) |
| Background jobs | In-process poller (`instrumentation.ts`) reading queue tables — swap for BullMQ/Redis later without touching domain services |
| LINE Messaging | Adapter interface; falls back to a console no-op adapter when no channel token is configured |

The Appendix B tech stack in the spec is a recommendation, not a mandate;
this implementation keeps the same logical architecture (API-first,
event-driven, adapter boundaries) so the stack can be swapped later.

## Getting started

```bash
npm install
cp .env.example .env   # then edit DATABASE_URL / JWT_SECRET for your machine
npm run db:migrate      # applies prisma/migrations
npm run db:seed         # seeds roles, permissions, categories, demo users/assets
npm run dev
```

Default seeded accounts (password `Passw0rd!` for all):

| Email | Role |
|---|---|
| admin@example.com | SUPER_ADMIN |
| manager@example.com | MAINTENANCE_MANAGER |
| technician@example.com | TECHNICIAN |
| production@example.com | PRODUCTION |
| vehicleadmin@example.com | VEHICLE_ADMIN |

Run `npm test` for the Vitest suite (PM due-date calculation, downtime
duration calculation, RBAC matrix integrity, repair state machine,
notification-failure isolation).

## Architecture

```
src/
  app/
    (app)/...          Authenticated pages (Server Components; redirect to /login if no session)
    api/v1/...          REST API route handlers (Route Handlers) -- thin, call into services
    login/               Public login page
  components/            Client Components (forms, interactive widgets)
  lib/                    Cross-cutting: prisma client, auth/JWT, permissions, API error contract
  server/
    services/            Domain/business logic (asset, repair, maintenance, vehicle, downtime, ...)
    notifications/       Central Notification Engine + LINE adapter
    storage/              File storage adapter
prisma/
  schema.prisma           Full logical data model (spec section 13)
  seed.ts                 RBAC + reference data + demo seed
tests/                    Vitest unit tests
```

Following the spec's "AI Coding Agent Rules" (section 19):

- **Database schema first.** `prisma/schema.prisma` models the full logical
  entity list from section 13 before any UI was written.
- **Business logic lives in `src/server/services/*`, never in API routes or
  React components.** Route handlers only do: auth/permission check → zod
  validation → call a service → shape the response.
- **Every API route re-checks permissions server-side** via
  `requirePermission()` / `requireAnyPermission()` (`src/lib/api-auth.ts`).
  The frontend nav (`src/components/NavShell.tsx`) hides links a user can't
  use, but that is UX only — it is never the security boundary.
- **External services go through an adapter interface.** See
  `src/server/notifications/lineAdapter.ts`: business code calls
  `emitEvent()`, never LINE directly.
- **Every domain event gets an audit row and an integration event.**
  `src/server/services/auditService.ts` and the `integration_events` table
  are the foundation for the WinFlow/Machine Gateway phases later.
- **Resilience:** a repair/PM/downtime transaction can never fail because
  a notification or LINE delivery failed — `notificationService.emitEvent`
  catches and logs internally instead of throwing (see
  `tests/notification-resilience.test.ts`).

## Scope & simplifications for V1

The full spec (20 sections + 2 appendices) covers five development phases;
this build targets section 18.1 ("Version 1 - Must Have") plus the
Integration Event Foundation needed for later phases. Deliberate
simplifications, so a future agent/developer doesn't "fix" them by
accident:

- **Parts/Suppliers** are basic inventory (spec explicitly says full
  procurement/warehouse is out of scope for V1).
- **Notification recipients** are resolved by role (a static
  event-type → role-list map in `notificationService.ts`) rather than a
  fully dynamic rule UI; `NotificationRule` rows can still override the
  LINE on/off default per event type + asset category, and the schema
  supports per-user/per-group rules if that UI is added later.
- **LINE image delivery** is a text summary only in V1 — the "send up to 3
  photos" cap from spec 6.2 is implemented, but photo URLs aren't pushed to
  LINE because files are stored behind auth, not on a public host; wiring
  this up needs either a signed public URL scheme or a media proxy.
- **Background worker** is an in-process interval poller
  (`instrumentation.ts`), not Redis/BullMQ — correct for a single-instance
  deployment, but must be swapped before running more than one app
  instance (otherwise every instance double-processes the queue).
- **`maintenance_tasks`** (spec 13's per-occurrence PM task entity) is
  folded into computing "next due" directly on `MaintenancePlan` plus a
  `MaintenanceRecord` per completion, instead of materializing a row per
  future occurrence.
- **WinFlow / Machine Gateway / IoT** (spec sections 15, 16) are not
  implemented — only the `integration_events`, `webhook_logs`, and
  `external_id`/`external_event_id` columns needed to bolt them on later
  exist today.
- **Reports** (spec 12.4) cover Repair Summary, Repair Cost by Asset,
  Technician Workload, and PM Compliance; Downtime and Vehicle Renewal
  reporting exist as dashboard widgets rather than separate report pages,
  and MTTR/MTBF/Repeat Failure Rate are explicitly Phase 2 KPIs per spec.

## API

All endpoints are under `/api/v1/*`, JSON in/out, and return errors as
`{ "error": { "code", "message", "details?" } }`. See `openapi.yaml` for a
summary of the resource endpoints; every route additionally requires the
`mms_session` auth cookie (set by `POST /api/v1/auth/login`).
