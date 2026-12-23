-- 007: Discontinued ("Вийшли з обігу") status + auto-reactivation to inactive review queue on stock sync

alter table public.products
  add column if not exists discontinued boolean not null default false;

create index if not exists idx_products_discontinued_active
  on public.products (discontinued, active);

-- Move all existing zero-stock products into permanently inactive ("discontinued")
update public.products
   set active = false,
       discontinued = true
 where stock = 0
   and discontinued = false;

-- Auto-move discontinued products into inactive review queue (active=false, discontinued=false)
-- whenever stock becomes > 0 during sync
create or replace function public.reactivate_discontinued_on_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.discontinued = true
     and new.discontinued = true
     and coalesce(old.stock, 0) <= 0
     and coalesce(new.stock, 0) > 0 then
    new.discontinued := false;
    new.active := false;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_products_reactivate_discontinued on public.products;
create trigger trg_products_reactivate_discontinued
before update on public.products
for each row
execute function public.reactivate_discontinued_on_stock();

-- Keep store_stock -> products sync aligned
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
     set stock = greatest(0, total_qty),
         discontinued = case
           when discontinued = true and total_qty > 0 then false
           else discontinued
         end,
         active = case
           when discontinued = true and total_qty > 0 then false
           else active
         end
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

-- Include discontinued column in save_catalog_product RPC
create or replace function public.save_catalog_product(
  p_product jsonb,
  p_internal_note text default '',
  p_tax_codes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  old_product products%rowtype;
  saved products%rowtype;
begin
  if not is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into old_product from products where id = p_product->>'id' for update;
  if found and (p_product->>'updated_at' is null or old_product.updated_at <> (p_product->>'updated_at')::timestamptz) then
    raise exception 'PRODUCT_CHANGED';
  end if;

  insert into products(
    id,slug,name,category,price,old_price,weight,stock,tags,image,description,ingredients,nutrition,
    featured,active,discontinued,brand,gtin,mpn,identifier_exists,google_category,merchant_enabled,
    additional_images,sku,badge,seo_title,seo_description,search_keywords,noindex,category_ids,
    attributes,attachments,related_mode,related_ids,related_category,related_limit,
    variant_group,variant_label,track_stock,available
  )
  select
    r.id,r.slug,r.name,r.category,r.price,r.old_price,r.weight,r.stock,r.tags,r.image,r.description,r.ingredients,r.nutrition,
    r.featured,r.active,coalesce(r.discontinued,false),r.brand,r.gtin,r.mpn,r.identifier_exists,r.google_category,r.merchant_enabled,
    r.additional_images,r.sku,r.badge,r.seo_title,r.seo_description,r.search_keywords,r.noindex,r.category_ids,
    r.attributes,r.attachments,r.related_mode,r.related_ids,r.related_category,r.related_limit,
    r.variant_group,r.variant_label,r.track_stock,r.available
  from jsonb_populate_record(null::products, p_product) r
  on conflict(id) do update set
    slug=excluded.slug,name=excluded.name,category=excluded.category,price=excluded.price,old_price=excluded.old_price,
    weight=excluded.weight,stock=excluded.stock,tags=excluded.tags,image=excluded.image,description=excluded.description,
    ingredients=excluded.ingredients,nutrition=excluded.nutrition,featured=excluded.featured,active=excluded.active,
    discontinued=excluded.discontinued,brand=excluded.brand,gtin=excluded.gtin,mpn=excluded.mpn,
    identifier_exists=excluded.identifier_exists,google_category=excluded.google_category,merchant_enabled=excluded.merchant_enabled,
    additional_images=excluded.additional_images,sku=excluded.sku,badge=excluded.badge,seo_title=excluded.seo_title,
    seo_description=excluded.seo_description,search_keywords=excluded.search_keywords,noindex=excluded.noindex,
    category_ids=excluded.category_ids,attributes=excluded.attributes,attachments=excluded.attachments,
    related_mode=excluded.related_mode,related_ids=excluded.related_ids,related_category=excluded.related_category,
    related_limit=excluded.related_limit,variant_group=excluded.variant_group,variant_label=excluded.variant_label,
    track_stock=excluded.track_stock,available=excluded.available
  returning * into saved;

  insert into product_private(product_id, internal_note, tax_codes)
  values (saved.id, p_internal_note, p_tax_codes)
  on conflict(product_id) do update set
    internal_note = excluded.internal_note,
    tax_codes = excluded.tax_codes;

  return to_jsonb(saved) || jsonb_build_object('internal_note', p_internal_note, 'tax_codes', p_tax_codes);
end;
$$;
