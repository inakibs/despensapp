-- Lo quitado de la lista se conserva como «removed» para mostrarlo en «Añadidos recientemente».
alter table public.shopping_list_items drop constraint shopping_list_items_status_check;
alter table public.shopping_list_items
  add constraint shopping_list_items_status_check
  check (status in ('pending','purchased','removed'));
