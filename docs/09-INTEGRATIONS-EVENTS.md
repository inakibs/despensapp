# 09 — Domain Events and Integrations

## 1. Event-driven collaboration

Modules communicate through explicit application contracts and persisted domain events where asynchronous work is needed. Avoid direct cross-module table mutation.

Initial event examples:
- `shopping.list_item_added`
- `shopping.item_purchased`
- `pantry.item_created`
- `pantry.item_expiring`
- `pantry.item_consumed`
- `meal_plan.created`
- `meal_plan.shopping_list_requested`
- `household.task_completed`
- `household.timed_activity_started`
- `household.timed_activity_due`
- `pets.appointment_upcoming`

Events must include:
- event ID
- event type/version
- occurred_at
- actor ID
- scope reference (personal/household)
- resource ID
- minimal non-sensitive metadata
- processing status

Do not include medication names, doses or sensitive personal data in generic events.

## 2. Transactional consistency

For important state changes, write business record and outbox/domain event in one database transaction. Worker processes outbox asynchronously. Use idempotent handlers.

## 3. Initial integrations

MVP:
- Supabase Auth email flows.
- Supabase Storage.
- Web Push.
- Supabase Realtime where appropriate.

Future:
- Bring! or shopping list interoperability only after API/terms review.
- Open Food Facts or another product database, with provenance and licensing review.
- Recipe URL import with source attribution and copyright safeguards.
- Barcode scanning.
- AI assistant through controlled server-side tools.

## 4. Integration principles

- External services are optional; core app works without them.
- Keep provider-specific code behind adapters.
- Never expose API secrets to frontend.
- Validate and normalize external data.
- Respect rate limits, terms and licensing.
- Log failures without sensitive payloads.
- Provide manual fallback.

## 5. Recipe imports and copyright

Do not copy entire recipes, images, captions or videos from third-party sources without rights. A future importer may store user notes, source URL, attribution and permitted factual ingredient/method data subject to legal review. Do not promise universal extraction from social/video platforms.
