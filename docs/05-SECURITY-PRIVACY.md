# 05 — Security and Privacy

## 1. Security baseline

Security is a core product requirement. Apply least privilege and deny-by-default.

- Supabase Auth for credentials and sessions.
- Email verification.
- Password reset using Supabase's secure flow.
- MFA optional initially; make architecture compatible.
- Rate limits for sensitive actions.
- Secure invitation tokens (random, hashed at rest, expiring, revocable, single-use).
- Server-side validation for all trusted operations.
- RLS on every table exposed through Supabase API.
- Private Storage buckets and scoped policies.
- No service-role key in browser or Git.
- Audit high-impact changes.
- Dependency and secret scanning in CI.

## 2. RLS requirements

RLS is mandatory for all user data. Policies must cover SELECT, INSERT, UPDATE and DELETE independently.

Household records:
- User must be an active member of the relevant household.
- Role/permission must authorize the requested operation.
- Validate both old and new row scope on UPDATE.
- Do not trust a household ID sent by client.
- Avoid recursive RLS policy patterns.
- Review every `SECURITY DEFINER` function, fix search_path and minimize grants.

Personal records:
- Only `auth.uid() = owner_user_id` can access.
- No household admin bypass.
- No platform admin bypass.
- Health tables, if implemented later, require stricter isolated policies and storage.

Public recipes:
- Public SELECT only for records with `visibility='public'` and publication state approved.
- Owner can modify own content.
- Public users cannot mutate another author's content.
- Household/private records remain inaccessible to public query.

Global catalog:
- Authenticated users may read active catalog.
- Writes restricted to trusted catalog managers/server operations.
- Household custom products protected by household membership.

## 3. Administrator distinction

There are separate roles:
- Product/platform operator.
- Developer/tester.
- Household owner/admin.
- Content/catalog moderator.

Platform operator is not automatically a member of a household and cannot read household data. Developer/tester must not receive implicit access to production personal or health data.

For support:
- Prefer synthetic fixtures and user-provided diagnostic metadata.
- Any exceptional access process must be explicit, time-limited, purpose-bound, audited and legally reviewed.
- Never create a hidden universal bypass policy for developers.

## 4. Health privacy

Health/medication is disabled in MVP. Before activation:
- Determine lawful basis and Article 9 GDPR condition.
- Complete data protection impact assessment if required.
- Define retention/deletion/export.
- Review processor agreements and hosting region/transfers.
- Separate database schema/bucket/policies where appropriate.
- No access by household admins or platform developers by default.
- No sensitive notification text on lock screen unless user explicitly opts in.
- Avoid logging medication names, doses or health details.
- Test with synthetic data only.

## 5. GDPR and user rights

Design for:
- Access.
- Rectification.
- Erasure.
- Portability.
- Restriction/objection where applicable.
- Consent and preference records where relevant.
- Data minimization.
- Purpose limitation.
- Retention schedules.
- Processor/subprocessor transparency.

Do not claim compliance solely because these features exist. Legal review is required before production.

## 6. Storage

- Private buckets by default.
- Randomized object paths; no public sensitive URLs.
- Short-lived signed URLs after authorization.
- Validate file type, size and content.
- Do not trust extension or client MIME type alone.
- Remove orphaned files through controlled cleanup.
- Separate health attachments from household attachments if health is later enabled.

## 7. Application security

- Validate inputs with shared schemas, but repeat validation server-side.
- Escape/render user content safely.
- Avoid unsafe HTML rendering.
- Use CSP and secure headers where deployment permits.
- Protect against CSRF where cookie-based custom endpoints are introduced.
- Rate-limit login, invitation, password reset and public publishing.
- Avoid leaking whether arbitrary emails have accounts.
- Use secure session handling provided by Supabase.
- Keep dependencies patched.

## 8. Backups and incident response

- Define database backup and restore objectives.
- Test restore process.
- Document secret rotation.
- Have an incident response procedure.
- Keep production and staging isolated.
- Never use production personal data in local development.
