-- 0008_household_catalog: sin lista personal, catálogo ampliado y productos del hogar

-- Personal queda para salud; la compra es del hogar
delete from public.shopping_lists where owner_user_id is not null;
drop trigger profiles_list on public.profiles;
drop policy lists_select on public.shopping_lists;
alter table public.shopping_lists drop column owner_user_id;
alter table public.shopping_lists alter column household_id set not null;
create policy lists_select on public.shopping_lists for select to authenticated
  using (private.is_member(household_id));

create or replace function private.can_use_list(lid uuid, writing boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shopping_lists l where l.id = lid and
    case when writing then private.can_write(l.household_id)
         else private.is_member(l.household_id) end)
$$;

create or replace function private.create_list() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.shopping_lists (household_id) values (new.id);
  return null;
end $$;

-- Productos propios de cada hogar
create table public.household_products (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  category_id uuid not null references public.product_categories(id),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index household_products_name_idx on public.household_products (household_id, lower(name));
create index household_products_category_idx on public.household_products (category_id);
create index household_products_creator_idx on public.household_products (created_by);
alter table public.household_products enable row level security;
revoke all on public.household_products from anon, authenticated;
grant select, delete on public.household_products to authenticated;
grant insert (household_id, name, category_id) on public.household_products to authenticated;
create policy hproducts_select on public.household_products for select to authenticated
  using (private.is_member(household_id));
create policy hproducts_insert on public.household_products for insert to authenticated
  with check (private.can_write(household_id));
create policy hproducts_delete on public.household_products for delete to authenticated
  using (private.can_write(household_id));

alter table public.shopping_list_items
  add column household_product_id uuid references public.household_products(id) on delete set null;
create index shopping_items_hproduct_idx on public.shopping_list_items (household_product_id);
grant insert (household_product_id) on public.shopping_list_items to authenticated;

-- Catálogo ampliado
insert into public.product_categories (slug, name, icon, sort_order) values
  ('especias-salsas', 'Especias y salsas', '🧂', 10),
  ('dulces-snacks', 'Dulces y snacks', '🍪', 11),
  ('mascotas', 'Mascotas', '🐾', 12),
  ('otros', 'Otros', '🛒', 99);

insert into public.product_catalog (name, category_id)
select p.name, c.id from (values
  ('fruta-verdura', array['Manzanas','Plátanos','Naranjas','Mandarinas','Limones','Limas','Peras','Uvas','Fresas','Melón','Sandía','Piña','Kiwis','Melocotones','Cerezas','Aguacates','Mango','Arándanos','Frambuesas','Tomates','Tomates cherry','Lechuga','Canónigos','Rúcula','Espinacas','Cebollas','Cebolletas','Puerros','Ajos','Patatas','Boniatos','Zanahorias','Pimientos','Pimientos del piquillo','Calabacín','Berenjenas','Pepino','Brócoli','Coliflor','Col','Repollo','Judías verdes','Champiñones','Setas','Calabaza','Remolacha','Apio','Espárragos','Alcachofas','Maíz','Rábanos','Jengibre','Perejil','Albahaca','Cilantro','Menta','Hierbabuena','Ensalada mixta','Nabos','Acelgas','Guisantes frescos','Granadas','Higos','Ciruelas','Paraguayos','Pomelo','Coco']),
  ('panaderia', array['Pan','Pan de molde','Pan integral','Pan de hamburguesa','Pan de perrito','Baguette','Barra de pan','Pan rallado','Pan tostado','Picos','Regañás','Tortillas de trigo','Tortillas de maíz','Croissants','Magdalenas','Bizcocho','Napolitanas','Donuts','Galletas','Galletas integrales','Tostadas','Pan pita','Masa de pizza','Hojaldre','Masa de empanada','Bollería']),
  ('lacteos-huevos', array['Leche','Leche sin lactosa','Leche de avena','Leche de soja','Leche de almendras','Yogures','Yogur griego','Yogur natural','Queso','Queso rallado','Queso fresco','Queso en lonchas','Queso crema','Mozzarella','Parmesano','Queso de cabra','Requesón','Mantequilla','Margarina','Nata','Nata para cocinar','Huevos','Natillas','Flan','Cuajada','Kéfir','Batido','Leche condensada','Leche evaporada']),
  ('carne-pescado', array['Pollo','Pechuga de pollo','Muslos de pollo','Pavo','Carne picada','Ternera','Filetes de ternera','Cerdo','Lomo','Chuletas','Costillas','Salchichas','Chorizo','Jamón serrano','Jamón York','Bacon','Fiambre de pavo','Salchichón','Morcilla','Hamburguesas','Albóndigas','Cordero','Conejo','Merluza','Salmón','Atún fresco','Bacalao','Lubina','Dorada','Gambas','Langostinos','Mejillones','Calamares','Sepia','Pulpo','Almejas','Sardinas','Boquerones','Rape','Lenguado','Surimi','Pescado empanado']),
  ('despensa', array['Arroz','Arroz integral','Pasta','Espaguetis','Macarrones','Fideos','Lasaña','Pasta fresca','Cuscús','Quinoa','Avena','Cereales','Copos de maíz','Muesli','Harina','Harina de maíz','Levadura','Azúcar','Azúcar moreno','Edulcorante','Miel','Sal','Aceite de oliva','Aceite de girasol','Vinagre','Lentejas','Garbanzos','Alubias','Alubias cocidas','Garbanzos cocidos','Lentejas cocidas','Atún en lata','Sardinas en lata','Mejillones en conserva','Anchoas','Tomate frito','Tomate triturado','Tomate natural','Pimientos en conserva','Espárragos en conserva','Maíz en lata','Aceitunas','Pepinillos','Pan rallado','Caldo','Sopa','Puré','Gazpacho','Fruta en almíbar','Mermelada','Crema de cacao','Cacao en polvo','Café','Café en cápsulas','Café soluble','Té','Infusiones','Manzanilla','Frutos secos','Almendras','Nueces','Pistachos','Cacahuetes','Pipas','Pasas','Dátiles','Orejones','Semillas de chía','Tahini','Mantequilla de cacahuete','Tapioca']),
  ('especias-salsas', array['Pimienta','Pimentón','Pimentón picante','Comino','Orégano','Tomillo','Romero','Laurel','Canela','Nuez moscada','Curry','Cúrcuma','Azafrán','Ajo en polvo','Cebolla en polvo','Perejil seco','Guindilla','Kétchup','Mayonesa','Mostaza','Salsa de soja','Salsa barbacoa','Salsa picante','Salsa de tomate','Pesto','Alioli','Vinagreta','Tabasco','Sal gorda','Sal fina','Caldo de pollo','Caldo de verduras','Caldo de carne','Pastillas de caldo','Colorante']),
  ('bebidas', array['Agua','Agua con gas','Zumo','Zumo de naranja','Refrescos','Cola','Limonada','Tónica','Gaseosa','Cerveza','Cerveza sin alcohol','Vino tinto','Vino blanco','Vino rosado','Cava','Sidra','Ginebra','Ron','Whisky','Vodka','Licor','Isotónica','Bebida energética','Té frío','Leche con cacao']),
  ('congelados', array['Guisantes congelados','Verduras congeladas','Menestra','Patatas congeladas','Croquetas','Empanadillas','Pizza','Lasaña congelada','Helado','Hielo','Pescado congelado','Merluza congelada','Gambas congeladas','Espinacas congeladas','Pollo empanado','Nuggets','Hamburguesas congeladas','Fruta congelada','Barritas de pescado','Churros']),
  ('dulces-snacks', array['Chocolate','Chocolate negro','Chocolate con leche','Bombones','Caramelos','Chicles','Patatas fritas','Palomitas','Ganchitos','Nachos','Galletas de chocolate','Barritas de cereales','Turrón','Polvorones','Gominolas','Regaliz','Helado de vainilla','Tarta','Mazapán','Cacahuetes salados','Tortitas de arroz','Snacks']),
  ('limpieza', array['Detergente','Suavizante','Lavavajillas','Pastillas lavavajillas','Sal lavavajillas','Abrillantador','Lejía','Amoniaco','Limpiacristales','Limpiador multiusos','Limpiahogar','Desengrasante','Fregasuelos','Limpiador de baño','Antical','Desatascador','Papel de cocina','Papel de aluminio','Film transparente','Papel de horno','Bolsas de basura','Bolsas de congelar','Estropajos','Bayetas','Fregona','Escoba','Guantes','Esponjas','Ambientador','Insecticida','Pilas','Bombillas','Velas','Servilletas','Pañuelos de papel']),
  ('higiene', array['Papel higiénico','Champú','Acondicionador','Gel de ducha','Jabón de manos','Pasta de dientes','Cepillo de dientes','Enjuague bucal','Hilo dental','Desodorante','Colonia','Crema hidratante','Crema solar','Maquinillas','Espuma de afeitar','Compresas','Tampones','Discos de algodón','Bastoncillos','Toallitas','Pañales','Toallitas de bebé','Esponja de baño','Peine','Cuchillas','Tiritas','Termómetro','Mascarillas','Gasas','Agua oxigenada','Paracetamol','Ibuprofeno']),
  ('mascotas', array['Pienso para perros','Pienso para gatos','Comida húmeda para gatos','Comida húmeda para perros','Snacks para perros','Arena para gatos','Premios para gatos','Huesos de perro','Bolsas para excrementos','Antiparasitarios','Comida para pájaros','Comida para peces']),
  ('otros', array['Pilas AAA','Pilas AA','Cinta adhesiva','Pegamento','Bolígrafos','Cuaderno','Regalo','Flores','Planta','Cerillas','Encendedor','Carbón','Leña','Cartulina','Sobres','Sellos','Fotocopias','Tinta impresora'])
) as v(slug, names)
join public.product_categories c using (slug)
cross join unnest(v.names) as p(name)
on conflict (name) do nothing;
