# CLAUDE.md — Home & Life Manager

## Mission

Build Home & Life Manager according to `/docs`. Read `README.md` and all relevant documents before implementation. This is a modular monolith, personal-first and multi-tenant.

## Mandatory workflow

Before coding a task:
1. Identify the relevant requirements and constraints in docs.
2. Inspect existing code and migrations.
3. Summarize intended changes, files, schema changes, RLS changes and tests.
4. Flag ambiguity or contradiction rather than inventing product rules.
5. Wait for human approval before destructive or security-sensitive production operations.

After coding:
1. Run lint, typecheck, unit/integration tests and build.
2. Add or update tests.
3. Review authorization/RLS.
4. Update docs if behavior or schema changed.
5. Summarize files changed, migration IDs, tests and remaining risks.

## Architecture rules

- Vue 3 + TypeScript strict + Vite.
- Modular monolith; no microservices without explicit approval.
- Keep business logic out of Vue components.
- Use domain services/repositories for data access.
- No direct cross-module table mutation.
- Use explicit contracts/events.
- Lazy-load module routes.
- Avoid unnecessary dependencies and abstractions.
- Do not create speculative empty modules.

## Security rules

- RLS on every user-data table exposed through Supabase.
- Deny by default.
- Never trust client-provided user_id/household_id for authorization.
- Validate authorization server-side and in database.
- No service-role key, VAPID private key or provider secret in frontend.
- Never commit `.env` files or secrets.
- No hidden admin bypass for tenant data.
- Developer/platform admin does not get implicit access to personal or health data.
- Use synthetic test fixtures.
- Health module remains disabled until explicit approval and security/legal review.
- Expenses module remains disabled until explicit approval.
- Do not put sensitive information in logs, analytics, generic events or push payloads.

## Database rules

- All schema changes via versioned Supabase migrations.
- Do not make manual production schema changes.
- Add constraints and indexes deliberately.
- Review delete behavior and tenant scope.
- Test RLS for SELECT/INSERT/UPDATE/DELETE.
- Do not use SECURITY DEFINER casually. If needed, pin search_path, minimize grants and document why.
- Do not disable RLS to make a test pass.
- Seed catalog data through reproducible scripts/migrations.

## Product rules

- User can register and continue without a household.
- User may belong to multiple households.
- Personal, household and public recipe visibility are distinct.
- Product catalog is global plus household custom products.
- Product categories are hierarchical and database-driven.
- Pantry supports multiple lots per product.
- Meal planning never consumes stock automatically.
- Marking shopping item purchased does not silently create pantry stock.
- Timed activity completion is server-side.
- Notification delivery is idempotent and rechecks authorization.
- Expenses are household-only in planned scope.
- Health is personal-only and private by default.

## UX rules

- Minimal, accessible, mobile-first.
- Support loading, empty, error and offline states.
- Do not rely on color alone.
- Confirm destructive actions.
- Respect reduced motion.
- Keep shared and personal context clearly visible.
- Never show health information on household dashboard.

## Git and delivery

- Use focused feature branches and pull requests.
- Keep commits small and descriptive.
- CI must pass.
- Do not force-push shared branches without approval.
- Do not deploy to production or run destructive migrations without explicit human approval.
- Do not claim a feature is complete without tests.

## Initial task

Do not implement the whole application in one pass. First:
1. Inspect the repository and environment.
2. Read all docs.
3. Identify unresolved technical choices (Cloudflare deployment mode, Supabase region, email provider, push scheduler).
4. Produce a phased implementation plan and initial architecture proposal.
5. Wait for approval before creating the first migration.
