-- INSERT ... RETURNING: la función estable no ve la fila recién insertada, así que
-- la propiedad se comprueba también en línea para que la autora lea su receta.
drop policy recipes_select on public.recipes;
create policy recipes_select on public.recipes for select to authenticated
  using (owner_user_id = auth.uid() or private.can_see_recipe(id));
