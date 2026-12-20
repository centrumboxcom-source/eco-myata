-- Sync total stock in public.products from public.store_stock (matched by gtin)
create or replace function public.sync_product_stock_from_stores()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_gtin text;
  total_qty integer;
begin
  target_gtin := coalesce(new.gtin, old.gtin);
  if target_gtin is null or target_gtin = '' then
    return coalesce(new, old);
  end if;

  select coalesce(sum(quantity), 0)::integer
    into total_qty
    from public.store_stock
   where gtin = target_gtin;

  update public.products
     set stock = greatest(0, total_qty)
   where gtin = target_gtin
     and track_stock = true;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_sync_product_stock_from_stores on public.store_stock;
create trigger trg_sync_product_stock_from_stores
after insert or update or delete on public.store_stock
for each row
execute function public.sync_product_stock_from_stores();
