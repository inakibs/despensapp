# 10 — Testing and Acceptance

## 1. Test layers

- Unit: domain rules, validators, calculations.
- Component: forms, dialogs, state and accessibility.
- Integration: repositories, RLS and database behavior.
- E2E: onboarding, household flows, shopping, pantry, recipes, planning, tasks, pets.
- Security: cross-tenant access, role escalation, storage policies.
- PWA: install/update/offline fallback/push permission.
- Regression: migrations and critical workflows.

## 2. Required acceptance tests

### Account
- Register, verify email, login, logout.
- Password recovery.
- User can continue without household.
- User can later create or join household.

### Multi-tenancy
- User A cannot read/write household B.
- Viewer cannot mutate.
- Removed member loses access.
- Multi-household context switching never leaks data.
- Invitation expires/revokes/succeeds once.
- Last owner cannot accidentally leave.

### Shopping/catalog
- Global catalog readable.
- Only trusted catalog manager can edit global catalog.
- Household custom products isolated.
- List items preserve snapshots.
- Personal list inaccessible to other users.

### Pantry
- Multiple lots per product.
- Different dates/locations.
- Movements reconcile quantities.
- Expiry alert deduplicated.
- No automatic unsafe date calculation.

### Recipes
- Private recipe owner-only.
- Household recipe visible to active household members.
- Public recipe visible according to publication policy.
- Unauthorized user cannot edit.
- Favorites are personal.

### Meal planning
- Plan can include public/private/household recipes only when caller is authorized.
- Shopping list consolidation handles units safely.
- Plan creation does not consume stock.

### Tasks/timed activities
- Assignment authorization.
- Recurrence creates correct occurrences.
- Timed activity notification is server-triggered and idempotent.

### Pets
- Pet records isolated by household.
- Reminder recipients authorized.

### Future disabled modules
- Expenses and health routes absent/disabled for ordinary users.
- Health data never appears in household APIs, logs, activity feed or push payload.
- Platform admin cannot read private/health records through ordinary privileges.

## 3. Test data

Use synthetic users, households, recipes, products and pets. Never seed production with real health data. Keep fixtures reproducible and isolated per test.

## 4. Definition of Done

A feature is done only when:
- acceptance criteria pass;
- authorization and RLS are tested;
- loading/empty/error states exist;
- mobile layout is checked;
- accessibility basics are met;
- migrations are committed;
- no secrets are introduced;
- documentation is updated;
- CI passes.

## 5. Production release gate

- Restore from backup tested.
- RLS audit completed.
- Secrets scanned.
- Auth redirect URLs configured.
- Storage policies reviewed.
- Push behavior tested on target platforms.
- Error monitoring configured without sensitive payloads.
- Privacy/legal documentation reviewed.
- Rollback plan documented.
