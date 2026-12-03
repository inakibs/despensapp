# 03 — Technical Architecture

## 1. Architectural style

Adopt a **modular monolith**. One deployable frontend and a small set of server-side functions, with strict domain boundaries. Do not introduce microservices for the MVP.

## 2. Stack

- Vue 3 (stable release) + TypeScript strict.
- Vite.
- Vue Router.
- Pinia only for genuinely shared client state.
- Tailwind CSS.
- Reka UI and project-owned accessible components.
- Lucide icons.
- Zod for schemas; VeeValidate where form complexity warrants it.
- Supabase Auth, PostgreSQL, RLS, Storage, Realtime and Edge Functions where suitable.
- Cloudflare Pages or Workers Static Assets for frontend hosting; choose one deployment model and document it.
- Cloudflare Workers for edge/server tasks only when there is a clear responsibility.
- Vitest, Vue Test Utils and Playwright.
- GitHub Actions.

Do not target Vue 4. Use stable compatible versions and lock dependencies.

## 3. High-level topology

Browser/PWA -> Cloudflare-hosted Vue app -> Supabase client -> Supabase Auth/Postgres RLS/Storage/Realtime.

Trusted server operations -> Supabase Edge Functions or Cloudflare Worker, chosen per use case. Never expose service-role keys to browser.

Database scheduled processing -> one selected scheduler/worker mechanism. Avoid duplicate cron ownership.

## 4. Layers

Presentation:
- Views and components.
- No direct SQL/business logic in UI components.

Application:
- Use cases and composables.
- Orchestrate domain services.

Domain:
- Types, business rules, validation and domain events.
- Avoid framework-specific dependencies where practical.

Infrastructure:
- Supabase repositories/adapters.
- Storage adapter.
- Notification adapter.
- External API adapters.

All data access must pass through repositories/services. RLS remains the final authorization boundary.

## 5. Suggested repository structure

```text
home-life-manager/
  CLAUDE.md
  README.md
  docs/
  public/
    icons/
  src/
    app/
      router/
      layouts/
      providers/
    core/
      auth/
      context/
      permissions/
      notifications/
      events/
      activity/
      feature-flags/
    modules/
      dashboard/
      shopping/
      catalog/
      pantry/
      recipes/
      meal-planning/
      household/
      pets/
      expenses/       # disabled domain
      health/         # disabled domain
    shared/
      components/
      composables/
      types/
      utils/
      validation/
    infrastructure/
      supabase/
      storage/
      push/
    styles/
  supabase/
    migrations/
    functions/
    seed/
    tests/
  tests/
    unit/
    integration/
    e2e/
  .env.example
```

Each module may use `components/`, `views/`, `services/`, `repositories/`, `schemas/`, `types/` and `index.ts`. Do not create empty folders without a concrete need.

## 6. Domain boundaries

- Identity owns profile and auth lifecycle.
- Tenancy owns households, membership and invitations.
- Catalog owns global product categories/products.
- Shopping owns lists and list items.
- Pantry owns locations, lots and stock movements.
- Recipes owns recipes, ingredients, steps and publication visibility.
- Meal planning owns plans and entries; it calls recipe/catalog/shopping contracts.
- Household owns tasks and timed activities.
- Pets owns pet records and appointments.
- Notifications owns delivery preferences, subscriptions and delivery state.
- Expenses and Health remain isolated modules and disabled.

Modules must not directly mutate another module's tables as a shortcut. Use service contracts or persisted domain events.

## 7. State management

- Server state should be fetched through services/repositories and cached deliberately.
- Pinia for active context, session/profile and selected cross-view state only.
- Do not duplicate the database as a giant client-side store.
- Invalidate/refetch affected queries after mutations.
- Realtime subscriptions must be scoped, cleaned up and authorized.
- Do not trust client-provided household IDs.

## 8. API and backend

Supabase client may be used for ordinary RLS-protected CRUD. Use trusted server functions for:
- Invitation token generation/verification.
- Push delivery.
- Scheduled reminders.
- privileged administrative operations.
- external integrations requiring secrets.

Every server function must authenticate caller, validate input, authorize resource and rate-limit where appropriate.

## 9. Configuration and environments

Separate Supabase projects for development, staging and production. Separate Cloudflare environments/domains. Keep migrations identical across environments. Never use production data as test fixtures.

Frontend env:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (publishable key only)

Server-only secrets:
- Supabase service role key if absolutely required.
- VAPID private key.
- Email provider credentials if later used.
Never prefix server secrets with `VITE_`.

## 10. Performance and maintainability

- Paginate potentially large lists.
- Index foreign keys, tenant keys, status and date filters.
- Avoid N+1 queries.
- Use image transformations/resizing and sensible limits.
- Lazy-load module routes.
- Use database constraints for invariants.
- Use migrations for schema changes.
- Avoid premature abstraction and generic mega-tables.
