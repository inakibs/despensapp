-- Fase 9: rendimiento de RLS e índices. Sin cambios de comportamiento: mismas reglas,
-- evaluadas una vez por consulta ((select auth.uid())) y con una sola política permisiva por acción.

-- 1) auth.uid() evaluado una vez por consulta.
drop policy notification_preferences_select on public.notification_preferences;
create policy notification_preferences_select on public.notification_preferences for select to authenticated
  using (user_id = (select auth.uid()));

drop policy notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and private.is_member(household_id));

drop policy push_subscriptions_select on public.push_subscriptions;
create policy push_subscriptions_select on public.push_subscriptions for select to authenticated
  using (user_id = (select auth.uid()));

drop policy favorites_select on public.recipe_favorites;
drop policy favorites_insert on public.recipe_favorites;
drop policy favorites_delete on public.recipe_favorites;
create policy favorites_select on public.recipe_favorites for select to authenticated
  using (user_id = (select auth.uid()));
create policy favorites_insert on public.recipe_favorites for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_see_recipe(recipe_id));
create policy favorites_delete on public.recipe_favorites for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy recipes_select on public.recipes;
drop policy recipes_insert on public.recipes;
drop policy recipes_update on public.recipes;
drop policy recipes_delete on public.recipes;
create policy recipes_select on public.recipes for select to authenticated
  using (owner_user_id = (select auth.uid()) or private.can_see_recipe(id));
create policy recipes_insert on public.recipes for insert to authenticated
  with check (owner_user_id = (select auth.uid()) and visibility = any (array['private','household'])
    and (household_id is null or private.can_write(household_id)));
create policy recipes_update on public.recipes for update to authenticated
  using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()) and visibility = any (array['private','household'])
    and (household_id is null or private.can_write(household_id)));
create policy recipes_delete on public.recipes for delete to authenticated
  using (owner_user_id = (select auth.uid()));

-- 2) Una sola política permisiva por acción: la de escritura ya no cubre SELECT.
drop policy ingredients_write on public.recipe_ingredients;
create policy ingredients_insert on public.recipe_ingredients for insert to authenticated
  with check (private.owns_recipe(recipe_id));
create policy ingredients_update on public.recipe_ingredients for update to authenticated
  using (private.owns_recipe(recipe_id)) with check (private.owns_recipe(recipe_id));
create policy ingredients_delete on public.recipe_ingredients for delete to authenticated
  using (private.owns_recipe(recipe_id));

drop policy steps_write on public.recipe_steps;
create policy steps_insert on public.recipe_steps for insert to authenticated
  with check (private.owns_recipe(recipe_id));
create policy steps_update on public.recipe_steps for update to authenticated
  using (private.owns_recipe(recipe_id)) with check (private.owns_recipe(recipe_id));
create policy steps_delete on public.recipe_steps for delete to authenticated
  using (private.owns_recipe(recipe_id));

drop policy tags_write on public.recipe_tags;
create policy tags_insert on public.recipe_tags for insert to authenticated
  with check (private.owns_recipe(recipe_id));
create policy tags_update on public.recipe_tags for update to authenticated
  using (private.owns_recipe(recipe_id)) with check (private.owns_recipe(recipe_id));
create policy tags_delete on public.recipe_tags for delete to authenticated
  using (private.owns_recipe(recipe_id));

drop policy profiles_select_own on public.profiles;
drop policy profiles_select_comembers on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_household(id));

-- 3) Índices para claves foráneas compuestas (borrados en cascada y uniones).
create index activity_watchers_activity_idx on public.activity_watchers (activity_id, household_id);
create index batch_cooking_sessions_plan_idx on public.batch_cooking_sessions (meal_plan_id, household_id);
create index batch_cooking_tasks_session_fk_idx on public.batch_cooking_tasks (session_id, household_id);
create index meal_plan_entries_plan_fk_idx on public.meal_plan_entries (meal_plan_id, household_id);
create index pet_appointments_pet_fk_idx on public.pet_appointments (pet_id, household_id);
create index pet_reminders_pet_fk_idx on public.pet_reminders (pet_id, household_id);
create index task_assignments_task_fk_idx on public.task_assignments (task_id, household_id);
create index task_occurrences_task_fk_idx on public.task_occurrences (task_id, household_id);
