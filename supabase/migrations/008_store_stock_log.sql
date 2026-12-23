-- 008: Torgsoft store_stock sync change journal (handles both UPSERT and DELETE+INSERT scripts)

create table if not exists public.store_stock_last_qty (
  store_code text not null,
  gtin text not null,
  last_qty numeric not null default 0,
  updated_at timestamptz not null default now(),
  primary key (store_code, gtin)
);

alter table public.store_stock_last_qty
  alter column last_qty type numeric using last_qty::numeric;

-- Seed baseline from current store_stock so first DELETE+INSERT cycle does not spam
insert into public.store_stock_last_qty (store_code, gtin, last_qty)
select store_code, gtin, coalesce(quantity, 0)
  from public.store_stock
 where gtin is not null and gtin <> ''
on conflict (store_code, gtin) do update
  set last_qty = excluded.last_qty,
      updated_at = now();

create table if not exists public.store_stock_log (
  id bigserial primary key,
  store_code text not null,
  gtin text not null,
  product_id text,
  product_name text not null default '',
  old_qty numeric,
  new_qty numeric not null default 0,
  delta numeric not null default 0,
  event_type text not null check (event_type in ('sale', 'restock', 'reactivated', 'new_gtin', 'removed')),
  created_at timestamptz not null default now()
);

alter table public.store_stock_log
  alter column old_qty type numeric using old_qty::numeric,
  alter column new_qty type numeric using new_qty::numeric,
  alter column delta type numeric using delta::numeric;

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
  v_old numeric;
  v_new numeric;
  v_delta numeric;
  v_event text;
  v_prod_id text;
  v_prod_name text;
  v_discontinued boolean;
  v_had_prev boolean := false;
begin
  v_gtin := coalesce(new.gtin, old.gtin);
  v_store := coalesce(new.store_code, old.store_code);
  if v_gtin is null or v_gtin = '' or v_store is null or v_store = '' then
    return coalesce(new, old);
  end if;

  -- On DELETE (e.g. DELETE+INSERT sync), remember old quantity and do not log noise
  if tg_op = 'DELETE' then
    insert into public.store_stock_last_qty (store_code, gtin, last_qty, updated_at)
    values (v_store, v_gtin, coalesce(old.quantity, 0), now())
    on conflict (store_code, gtin) do update
      set last_qty = excluded.last_qty,
          updated_at = now();
    return old;
  end if;

  v_new := coalesce(new.quantity, 0);

  if tg_op = 'UPDATE' then
    if old.quantity is not distinct from new.quantity then
      return new;
    end if;
    v_old := coalesce(old.quantity, 0);
    v_had_prev := true;
  else
    -- TG_OP = 'INSERT': check previous known quantity from store_stock_last_qty
    select last_qty
      into v_old
      from public.store_stock_last_qty
     where store_code = v_store
       and gtin = v_gtin;
    v_had_prev := found;
  end if;

  -- Persist latest quantity
  insert into public.store_stock_last_qty (store_code, gtin, last_qty, updated_at)
  values (v_store, v_gtin, v_new, now())
  on conflict (store_code, gtin) do update
    set last_qty = excluded.last_qty,
        updated_at = now();

  if v_had_prev then
    v_delta := v_new - v_old;
    if v_delta = 0 then
      return new;
    end if;
  else
    -- First time ever seeing this (store_code, gtin): ignore 0 or negative balances
    if v_new <= 0 then
      return new;
    end if;
    v_old := null;
    v_delta := v_new;
  end if;

  select id, name, discontinued
    into v_prod_id, v_prod_name, v_discontinued
    from public.products
   where gtin = v_gtin
   limit 1;

  if v_discontinued = true and v_new > 0 then
    v_event := 'reactivated';
  elsif not v_had_prev and v_prod_id is null then
    v_event := 'new_gtin';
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

  return new;
end;
$$;

-- Ensure alphabetical execution order for AFTER triggers:
-- 1) trg_10_log_store_stock_change logs exact delta and reads products.discontinued before sync
-- 2) trg_20_sync_product_stock_from_stores updates products.stock / reactivates discontinued
drop trigger if exists trg_log_store_stock_change on public.store_stock;
drop trigger if exists trg_10_log_store_stock_change on public.store_stock;
create trigger trg_10_log_store_stock_change
after insert or update or delete on public.store_stock
for each row
execute function public.log_store_stock_change();

drop trigger if exists trg_sync_product_stock_from_stores on public.store_stock;
drop trigger if exists trg_20_sync_product_stock_from_stores on public.store_stock;
create trigger trg_20_sync_product_stock_from_stores
after insert or update or delete on public.store_stock
for each row
execute function public.sync_product_stock_from_stores();

delete from public.store_stock_log where delta = 0 or old_qty is null;
