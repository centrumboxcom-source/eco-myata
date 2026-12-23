-- 008: Torgsoft store_stock sync change journal

create table if not exists public.store_stock_log (
  id bigserial primary key,
  store_code text not null,
  gtin text not null,
  product_id text,
  product_name text not null default '',
  old_qty integer,
  new_qty integer not null default 0,
  delta integer not null default 0,
  event_type text not null check (event_type in ('sale', 'restock', 'reactivated', 'new_gtin', 'removed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_store_stock_log_created_at
  on public.store_stock_log (created_at desc);

create index if not exists idx_store_stock_log_store_created
  on public.store_stock_log (store_code, created_at desc);

create index if not exists idx_store_stock_log_gtin
  on public.store_stock_log (gtin);

alter table public.store_stock_log enable row level security;

drop policy if exists "admin read store_stock_log" on public.store_stock_log;
create policy "admin read store_stock_log"
  on public.store_stock_log
  for select
  to authenticated
  using (public.is_admin());

create or replace function public.log_store_stock_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gtin text;
  v_store text;
  v_old integer;
  v_new integer;
  v_delta integer;
  v_event text;
  v_prod_id text;
  v_prod_name text;
  v_discontinued boolean;
begin
  if tg_op = 'UPDATE' and old.quantity is not distinct from new.quantity then
    return new;
  end if;

  v_gtin := coalesce(new.gtin, old.gtin);
  v_store := coalesce(new.store_code, old.store_code);
  if v_gtin is null or v_gtin = '' then
    return coalesce(new, old);
  end if;

  v_old := case when tg_op = 'INSERT' then null else coalesce(old.quantity, 0) end;
  v_new := case when tg_op = 'DELETE' then 0 else coalesce(new.quantity, 0) end;
  v_delta := v_new - coalesce(v_old, 0);

  if v_delta = 0 then
    return coalesce(new, old);
  end if;

  select id, name, discontinued
    into v_prod_id, v_prod_name, v_discontinued
    from public.products
   where gtin = v_gtin
   limit 1;

  if tg_op = 'DELETE' then
    v_event := 'removed';
  elsif v_prod_id is null then
    v_event := 'new_gtin';
  elsif v_discontinued = true and v_new > 0 then
    v_event := 'reactivated';
  elsif v_delta < 0 then
    v_event := 'sale';
  else
    v_event := 'restock';
  end if;

  insert into public.store_stock_log (
    store_code, gtin, product_id, product_name, old_qty, new_qty, delta, event_type
  ) values (
    v_store,
    v_gtin,
    v_prod_id,
    coalesce(v_prod_name, ''),
    v_old,
    v_new,
    v_delta,
    v_event
  );

  if random() < 0.05 then
    delete from public.store_stock_log
     where created_at < now() - interval '7 days'
        or id in (
          select id from public.store_stock_log
           order by id desc
           offset 5000
        );
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_log_store_stock_change on public.store_stock;
create trigger trg_log_store_stock_change
before insert or update or delete on public.store_stock
for each row
execute function public.log_store_stock_change();

delete from public.store_stock_log where delta = 0;
