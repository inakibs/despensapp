-- 0006_catalog: categorías y productos globales (solo lectura desde el cliente)
create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.product_categories(id),
  slug text not null unique,
  name text not null,
  icon text not null,
  sort_order int not null default 0,
  is_active boolean not null default true
);
create index product_categories_parent_idx on public.product_categories (parent_id);

create table public.product_catalog (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category_id uuid not null references public.product_categories(id),
  is_active boolean not null default true
);
create index product_catalog_category_idx on public.product_catalog (category_id);

alter table public.product_categories enable row level security;
alter table public.product_catalog enable row level security;
revoke all on public.product_categories, public.product_catalog from anon, authenticated;
grant select on public.product_categories, public.product_catalog to authenticated;
create policy categories_select on public.product_categories
  for select to authenticated using (true);
create policy catalog_select on public.product_catalog
  for select to authenticated using (true);

insert into public.product_categories (slug, name, icon, sort_order) values
  ('fruta-verdura', 'Fruta y verdura', '🥕', 1),
  ('panaderia', 'Panadería', '🥖', 2),
  ('lacteos-huevos', 'Lácteos y huevos', '🥛', 3),
  ('carne-pescado', 'Carne y pescado', '🐟', 4),
  ('despensa', 'Despensa', '🥫', 5),
  ('bebidas', 'Bebidas', '🧃', 6),
  ('congelados', 'Congelados', '🧊', 7),
  ('limpieza', 'Limpieza', '🧽', 8),
  ('higiene', 'Higiene', '🧼', 9);

insert into public.product_catalog (name, category_id)
select p.name, c.id
from (values
  ('fruta-verdura', array['Manzanas','Plátanos','Naranjas','Limones','Tomates','Lechuga','Cebollas','Ajos','Patatas','Zanahorias','Pimientos','Calabacín']),
  ('panaderia', array['Pan','Pan de molde','Galletas','Magdalenas']),
  ('lacteos-huevos', array['Leche','Yogures','Queso','Mantequilla','Nata','Huevos']),
  ('carne-pescado', array['Pollo','Carne picada','Ternera','Jamón','Merluza','Salmón']),
  ('despensa', array['Arroz','Pasta','Aceite de oliva','Sal','Azúcar','Harina','Café','Cacao','Lentejas','Garbanzos','Atún','Tomate frito']),
  ('bebidas', array['Agua','Zumo','Cerveza','Vino','Refrescos']),
  ('congelados', array['Guisantes','Pizza','Helado']),
  ('limpieza', array['Detergente','Lavavajillas','Papel de cocina','Bolsas de basura']),
  ('higiene', array['Papel higiénico','Champú','Gel','Pasta de dientes'])
) as v(slug, names)
join public.product_categories c using (slug)
cross join unnest(v.names) as p(name);
