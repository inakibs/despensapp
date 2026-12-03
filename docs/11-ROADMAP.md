# 11 — Implementation Roadmap

## Phase 0 — Discovery and environment
- Confirm Supabase region/project setup.
- Confirm Cloudflare deployment mode.
- Create GitHub repository.
- Configure development/staging/production separation.
- Initialize Vue 3, TypeScript strict, Vite, Tailwind, lint, test and CI.
- Add docs and CLAUDE.md.
Exit: clean build, lint, typecheck and test pipeline.

## Phase 1 — Identity and personal-first onboarding
- Supabase Auth.
- Profile and personal space.
- Register/login/recovery/verification.
- Onboarding choice: create household, join, continue personal.
Exit: user can operate without household.

## Phase 2 — Tenancy and security foundation
- Households, memberships, invitations.
- Roles and context switcher.
- RLS policies and storage policy framework.
- Cross-tenant integration tests.
Exit: isolation tests pass before feature modules.

## Phase 3 — Design shell
- App shell, responsive navigation, context switcher.
- Empty states and reusable primitives.
- Feature/module registry.
Exit: routes and navigation work for personal and household contexts.

## Phase 4 — Catalog and shopping
- Categories and seed catalog.
- Household custom products.
- Personal/household lists.
- Realtime collaboration.
Exit: shopping workflow end-to-end.

## Phase 5 — Pantry
- Locations, lots and movements.
- Expiry dashboard and alert scheduling.
Exit: stock movement invariants and alert deduplication tested.

## Phase 6 — Recipes and meal planning
- Recipe visibility scopes.
- Public recipe library with controlled publication.
- Meal plans and entries.
- Shopping list generation.
- Basic batch cooking.
Exit: menu-to-shopping flow tested.

## Phase 7 — Household tasks and pets
- Tasks, assignments, recurrence and occurrences.
- Timed activities.
- Pet profiles, appointments and reminders.
Exit: household collaboration workflows pass.

## Phase 8 — PWA and notifications
- Manifest/service worker.
- Push subscriptions.
- Notification preferences and scheduler.
- Platform-specific validation.
Exit: supported platforms tested; fallback states exist.

## Phase 9 — Hardening and launch
- Accessibility, performance, security review.
- Backup/restore test.
- Privacy/legal review.
- Production deploy and monitoring.
Exit: production release gate passes.

## Deferred
- Expenses module activation.
- Health/medication activation.
- Advanced offline writes.
- Barcode and external catalog integrations.
- Recipe imports.
- AI assistant.
- Subscription/billing (not planned).

## Delivery discipline

Implement one phase at a time. At each phase:
1. Claude reviews relevant docs.
2. Claude proposes files/schema/policies/tests.
3. Human reviews plan and security-sensitive changes.
4. Implement.
5. Run checks and tests.
6. Update docs.
7. Commit with focused changes.
Do not start later phases while core security tests are failing.
