# 04 — Database Model

## 1. General conventions

- PostgreSQL via Supabase.
- UUID primary keys (`gen_random_uuid()`).
- `timestamptz` for instants; store user timezone separately for display/scheduling.
- `created_at`, `updated_at` on mutable entities.
- `created_by`/`owner_user_id` where accountability or ownership is required.
- Foreign keys and check constraints for invariants.
- Use `numeric` only where appropriate; financial amounts should use integer minor units.
- Use soft-delete/archive only where product semantics require it; do not soft-delete everything.
- Add indexes for all tenant foreign keys and common filters.
- Never use client-supplied values as proof of authorization.

## 2. Identity and tenancy

### `profiles`
- `id uuid primary key references auth.users(id)`
- `display_name text`
- `avatar_path text null`
- `locale text default 'es-ES'`
- `timezone text`
- timestamps

### `personal_spaces`
- `id uuid primary key`
- `user_id uuid unique references profiles(id)`
- timestamps

### `households`
- `id uuid primary key`
- `name text not null`
- `created_by uuid references profiles(id)`
- `status text` (`active`, `archived`)
- timestamps

### `household_members`
- `household_id uuid references households(id)`
- `user_id uuid references profiles(id)`
- `role text` (`owner`, `admin`, `member`, `viewer`)
- `status text` (`active`, `pending`, `left`, `removed`)
- `joined_at timestamptz`
- composite unique `(household_id, user_id)`

### `household_invitations`
- `id uuid`
- `household_id uuid`
- `email_normalized text`
- `token_hash text unique`
- `role text`
- `expires_at timestamptz`
- `accepted_at timestamptz null`
- `revoked_at timestamptz null`
- `created_by uuid`
Never store raw invitation token.

### `household_settings`, `household_modules`, `user_preferences`
Store validated settings. Prefer typed columns for security-critical settings; JSONB only for non-critical extensible preferences.

## 3. Catalog

### `product_categories`
- `id uuid`
- `parent_id uuid null references product_categories(id)`
- `slug text unique`
- `name text`
- `description text null`
- `sort_order int`
- `is_active boolean`
- `scope text` (`system`)
- timestamps

### `product_units`
- `id uuid`
- `code text unique` (unit, g, kg, ml, l, pack, etc.)
- `name text`
- `dimension text` (count, mass, volume, other)

### `product_catalog`
- `id uuid`
- `name text`
- `normalized_name text`
- `category_id uuid references product_categories(id)`
- `default_unit_id uuid null`
- `image_path text null`
- `barcode text null`
- `is_active boolean`
- timestamps

### `household_products`
- `id uuid`
- `household_id uuid`
- `catalog_product_id uuid null`
- `custom_name text null`
- `preferred_brand text null`
- `default_quantity numeric null`
- `default_unit_id uuid null`
- `notes text null`
- `created_by uuid`
At least one of `catalog_product_id` or `custom_name` must be present. Add a uniqueness strategy that prevents duplicate links per household while allowing intentional variants.

## 4. Shopping

### `shopping_lists`
- `id uuid`
- `household_id uuid null`
- `owner_user_id uuid null`
- `name text`
- `status text` (`active`, `completed`, `archived`)
- `created_by uuid`
Exactly one scope must be set: personal owner or household.

### `shopping_list_items`
- `id uuid`
- `list_id uuid`
- `catalog_product_id uuid null`
- `household_product_id uuid null`
- `name_snapshot text not null`
- `category_id uuid null`
- `quantity numeric null`
- `unit_id uuid null`
- `note text null`
- `status text` (`pending`, `purchased`, `discarded`)
- `assigned_to uuid null`
- `created_by uuid`
- `purchased_at timestamptz null`
Preserve snapshot fields when catalog data changes.

## 5. Pantry

### `pantry_locations`
- `id uuid`
- scope: `household_id uuid null`, `owner_user_id uuid null`
- `name text`
- exactly one scope set.

### `pantry_items`
- `id uuid`
- scope: household or personal, exactly one
- `catalog_product_id uuid null`
- `household_product_id uuid null`
- `name_snapshot text`
- `location_id uuid`
- `quantity numeric`
- `unit_id uuid`
- `date_type text` (`expiry`, `best_before`, `unknown`)
- `date_value date null`
- `status text` (`available`, `frozen`, `consumed`, `wasted`, `archived`)
- `purchased_at date null`
- `created_by uuid`

### `pantry_movements`
- `id uuid`
- `pantry_item_id uuid`
- `movement_type text` (`in`, `consume`, `adjust`, `waste`, `transfer`)
- `quantity_delta numeric`
- `occurred_at timestamptz`
- `created_by uuid`
- `reason text null`
Use transaction/RPC for stock mutations so movement and current quantity remain consistent.

## 6. Recipes

### `recipes`
- `id uuid`
- `owner_user_id uuid`
- `household_id uuid null`
- `visibility text` (`private`, `household`, `public`)
- `title text`
- `description text null`
- `servings numeric null`
- `prep_minutes int null`
- `cook_minutes int null`
- `difficulty text null`
- `image_path text null`
- `instructions_notes text null`
- `published_at timestamptz null`
- timestamps

Constraint:
- `private`: owner required, household null.
- `household`: household required; owner remains author.
- `public`: owner required; household null unless an explicit future co-authoring model is designed.

### `recipe_ingredients`
- `id uuid`
- `recipe_id uuid`
- `catalog_product_id uuid null`
- `ingredient_name text`
- `quantity numeric null`
- `unit_id uuid null`
- `preparation_note text null`
- `sort_order int`

### `recipe_steps`
- `id uuid`
- `recipe_id uuid`
- `step_number int`
- `instruction text`

### `recipe_tags`, `recipe_favorites`
Use join tables with unique constraints.

Public recipes require moderation/reporting capability before opening public user-generated publishing at scale.

## 7. Meal planning

### `meal_plans`
- `id uuid`
- scope: household or personal, exactly one
- `name text`
- `start_date date`
- `end_date date`
- `created_by uuid`

### `meal_plan_entries`
- `id uuid`
- `meal_plan_id uuid`
- `recipe_id uuid null`
- `title_snapshot text null`
- `scheduled_date date`
- `meal_type text`
- `servings numeric null`
- `notes text null`
- `status text`

### `batch_cooking_sessions`, `batch_cooking_tasks`
Track selected plan/recipes and preparation checklist. Do not automatically consume pantry stock.

## 8. Household tasks and timed activities

### `household_tasks`
- `id uuid`
- `household_id uuid`
- `title text`
- `description text null`
- `category_id uuid null`
- `priority text`
- `recurrence_rule text null`
- `created_by uuid`
- `is_active boolean`

### `task_assignments`
- `task_id uuid`
- `user_id uuid`
- unique pair.

### `task_occurrences`
- `id uuid`
- `task_id uuid`
- `due_at timestamptz null`
- `status text`
- `completed_at timestamptz null`
- `completed_by uuid null`

### `timed_activities`
- `id uuid`
- `household_id uuid`
- `activity_type text`
- `title text`
- `started_at timestamptz`
- `expected_duration_seconds int`
- `expected_end_at timestamptz`
- `status text`
- `started_by uuid`
- `completed_at timestamptz null`

## 9. Pets

- `pets`: household_id, name, species, breed, birth_date nullable, photo_path, notes.
- `pet_appointments`: pet_id, starts_at, provider_label, reason, notes, created_by.
- `pet_health_records`: pet_id, record_type, occurred_on, notes, attachment_path.
- `pet_reminders`: pet_id, title, due_at, recurrence, status.

## 10. Future disabled domains

### Expenses
Potential tables: `expense_groups`, `expense_group_members`, `expenses`, `expense_splits`, `settlements`. MVP scope only household expenses. Amounts stored as integer minor units with currency code. No payment processing.

### Health
Potential tables: `medications`, `medication_schedules`, `medication_intakes`, `medication_reminders`. Every record must have `owner_user_id`; no household scope. Keep schema and storage policies separate. Do not create or enable until security/legal review.

## 11. Shared infrastructure

- `notifications`
- `notification_preferences`
- `push_subscriptions`
- `domain_events`
- `scheduled_jobs` (or selected queue abstraction)
- `activity_log`
- `audit_logs`
- `attachments`

Do not put sensitive payloads into generic activity/event logs. Use opaque resource references and fetch details only after authorization.

## 12. Required indexes and constraints

At minimum:
- Index all `household_id`, `owner_user_id`, foreign keys and date/status query combinations.
- Unique membership `(household_id, user_id)`.
- Unique category slug.
- Unique product barcode where non-null and valid.
- Constraints enforcing exactly-one scope for personal/household entities.
- Constraints for valid enum/status values.
- Check quantity is non-negative where appropriate.
- Foreign keys with deliberate delete behavior.
- Prevent deletion of a household owner if it leaves no owner.
- Validate recipe visibility/scope consistency.

Final schema must be implemented through ordered SQL migrations and reviewed before production.
