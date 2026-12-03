# 06 — Multi-tenancy and Authorization

## 1. Core rule

A user identity is not a tenant. A household is a collaboration context. A personal space is independent. A user may belong to zero, one or many households.

## 2. Context types

- `PERSONAL`: current user's private workspace.
- `HOUSEHOLD`: one household.
- `PUBLIC_LIBRARY`: public recipe catalogue/read context.

The active context is a UI convenience. Every backend operation independently authorizes access.

## 3. Membership roles

Initial household roles:
- `owner`: ownership, transfer and full administration.
- `admin`: manage members/settings and household resources.
- `member`: ordinary collaboration.
- `viewer`: read-only access where supported.

Do not equate role with every resource permission. Add permission checks for sensitive actions.

## 4. Membership lifecycle

- invited
- active
- left
- removed

Invitation acceptance must bind the invitation to the intended email or otherwise verify possession and eligibility. Token is single-use, hashed at rest and expires.

Owner lifecycle:
- Household must always have at least one owner.
- Transfer ownership explicitly.
- Prevent accidental orphaned household.
- Archive/delete household through explicit owner flow and retention rules.

## 5. Resource scope

Each resource must declare its scope:
- personal owner,
- household,
- public (only for supported content such as recipes).

Enforce exactly one scope where applicable. Do not implement ambiguous nullable tenant IDs without constraints.

Examples:
- Shopping list: personal or household.
- Pantry location/item: personal or household.
- Recipe: private, household or public.
- Household task: household only.
- Pet: household only.
- Health: personal only, future.
- Expense: household only in planned MVP scope, future.

## 6. Cross-household behavior

A person belonging to two households sees separate data. No implicit sharing between homes. Copying a recipe from one household to another creates a new authorized copy or reference according to product rules; it does not grant cross-household access to the original.

## 7. Invitations

- Invite by email.
- Choose role.
- Expiration and revocation.
- Prevent duplicate active membership.
- Handle existing and new accounts.
- Do not reveal account existence to unauthorized callers.
- Audit inviter, acceptance and revocation.

## 8. Test matrix

Test:
- user with no household;
- user in one household;
- user in multiple households;
- removed member;
- viewer attempting write;
- member attempting admin action;
- household A user querying household B IDs;
- user leaving household;
- owner transfer;
- expired/revoked invitation;
- public recipe versus private/household recipe.

## 9. Platform administrator

Platform admin/developer role is not a household role and must not grant access to tenant data. Operational metrics should be aggregated and avoid personal content. Support impersonation is out of scope unless later designed with explicit user consent, time limitation and audit.
