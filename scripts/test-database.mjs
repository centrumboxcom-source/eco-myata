import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(
  `create role anon;create role authenticated;create role service_role;create schema auth;create schema storage;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid default gen_random_uuid(),bucket_id text);`,
);
const sql = (
  await fs.readFile("supabase/migrations/001_store.sql", "utf8")
).replace("create extension if not exists pgcrypto;", "");
await db.exec(sql);
await db.exec(await fs.readFile("supabase/migrations/002_launch.sql", "utf8"));
await db.exec(
  await fs.readFile("supabase/migrations/003_catalog_editor.sql", "utf8"),
);
await db.exec(
  await fs.readFile("supabase/migrations/004_commerce_settings.sql", "utf8"),
);
await db.exec(
  await fs.readFile("supabase/migrations/005_order_notifications.sql", "utf8"),
);
await db.exec(
  await fs.readFile("supabase/migrations/006_integration_secrets.sql", "utf8"),
);
await db.exec(await fs.readFile("supabase/seed.sql", "utf8"));
assert.equal(
  (await db.query("select count(*)::int n from posts")).rows[0].n,
  3,
);
await db.exec(
  `insert into categories(id,name) values('test','Test');insert into products(id,slug,name,category,price,weight,stock,image) values('a','a','Almond','test',100,'100 г',5,'/images/almond.jpg');insert into promocodes(code,type,value,max_uses) values('MINT10','percent',10,1);`,
);
const base = {
  requestId: "00000000-0000-4000-8000-000000000001",
  name: "Тест",
  lastName: "Тест",
  phone: "+380000000000",
  email: "test@example.invalid",
  city: "Київ",
  address: "Test",
  delivery: "np",
  payment: "cod",
  items: [{ id: "a", quantity: 2 }],
  promo: "MINT10",
};
const call = async (payload) => {
  const r = await db.query("select place_order($1::jsonb) as result", [
    JSON.stringify(payload),
  ]);
  return r.rows[0].result;
};
const order = await call(base);
assert.equal(order.total, 180);
assert.equal(
  (await db.query("select stock from products where id='a'")).rows[0].stock,
  3,
);
assert.deepEqual(await call(base), order);
assert.equal(
  (await db.query("select stock from products where id='a'")).rows[0].stock,
  3,
);
await assert.rejects(
  () =>
    call({
      ...base,
      requestId: crypto.randomUUID(),
      items: [{ id: "a", quantity: 99 }],
      promo: "",
    }),
  /STOCK/,
);
await assert.rejects(
  () => call({ ...base, requestId: crypto.randomUUID() }),
  /PROMO/,
);
await assert.rejects(
  () =>
    call({
      ...base,
      requestId: crypto.randomUUID(),
      items: [{ id: "a", quantity: 0 }],
      promo: "",
    }),
  /QUANTITY/,
);
assert.equal(
  (await db.query("select count(*)::int n from orders")).rows[0].n,
  1,
);
await db.exec(
  `grant usage on schema public,auth to anon,authenticated;grant select,insert,update,delete on all tables in schema public to anon,authenticated;set role anon;`,
);
assert.equal((await db.query("select * from orders")).rows.length, 0);
await assert.rejects(() =>
  db
    .query("update products set stock=999 where id='a' returning *")
    .then((r) => {
      assert.equal(r.rows.length, 1);
    }),
);
await assert.rejects(
  () => call({ ...base, requestId: crypto.randomUUID() }),
  /permission denied/,
);
await db.exec(
  `reset role;insert into auth.users(id) values('00000000-0000-4000-8000-000000000002');set role authenticated;select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);`,
);
await assert.rejects(() =>
  db
    .query("update profiles set role='admin' returning *")
    .then((r) => assert.equal(r.rows.length, 1)),
);
await assert.rejects(
  () => db.query("select update_order_status($1,$2)", [order.id, "Скасовано"]),
  /FORBIDDEN/,
);
await db.exec(
  `reset role;update profiles set role='admin' where id='00000000-0000-4000-8000-000000000002';set role authenticated;`,
);
await db.query("select update_order_status($1,$2)", [order.id, "Скасовано"]);
assert.equal(
  (await db.query("select stock from products where id='a'")).rows[0].stock,
  5,
);
await db.query("select update_order_status($1,$2)", [order.id, "Скасовано"]);
assert.equal(
  (await db.query("select stock from products where id='a'")).rows[0].stock,
  5,
);
await assert.rejects(
  () => db.query("select update_order_status($1,$2)", [order.id, "Нове"]),
  /CANNOT_REOPEN/,
);

await db.exec("reset role");
await db.exec(
  "insert into categories(id,name) values('parent','Parent');insert into categories(id,name,parent_id) values('child','Child','parent')",
);
await assert.rejects(
  () => db.exec("update categories set parent_id='child' where id='parent'"),
  /CATEGORY_CYCLE/,
);
const online = await call({
  ...base,
  requestId: crypto.randomUUID(),
  promo: "",
  payment: "mono",
  items: [{ id: "a", quantity: 1 }],
});
assert.equal(
  (await db.query("select claim_payment_attempt($1) ok", [online.id])).rows[0]
    .ok,
  true,
);
assert.equal(
  (await db.query("select claim_payment_attempt($1) ok", [online.id])).rows[0]
    .ok,
  false,
);
await db.exec("set role authenticated");
await assert.rejects(
  () => db.query("select update_order_status($1,$2)", [online.id, "Скасовано"]),
  /PAYMENT_PENDING/,
);
await db.exec("reset role");
await db.query("select record_payment($1,$2)", [online.id, "paid"]);
await db.query("select record_payment($1,$2)", [online.id, "failed"]);
assert.equal(
  (await db.query("select payment_status from orders where id=$1", [online.id]))
    .rows[0].payment_status,
  "paid",
);
await db.exec("set role authenticated");
await assert.rejects(
  () => db.query("select update_order_status($1,$2)", [online.id, "Скасовано"]),
  /REFUND_REQUIRED/,
);
await db.query("select set_manual_payment($1,$2)", [online.id, "refunded"]);
await db.query("select update_order_status($1,$2)", [online.id, "Скасовано"]);
const stats = (await db.query("select dashboard_stats(30) s")).rows[0].s;
assert.equal(stats.orders, 2);
assert.equal(stats.days.length, 30);
assert.equal(stats.revenue, 0);
await db.exec("reset role");
await db.exec(
  "update settings set value=value || jsonb_build_object('ga4_id','G-TEST123','legal_name','Test seller') where id='store'",
);
assert.equal(
  (await db.query("select value->>'ga4_id' id from settings where id='store'"))
    .rows[0].id,
  "G-TEST123",
);
await db.exec("set role anon");
await assert.rejects(
  () => db.query("select dashboard_stats(30)"),
  /permission denied/,
);
await assert.rejects(
  () => db.query("select record_payment($1,$2)", [online.id, "paid"]),
  /permission denied/,
);
await db.exec("reset role");
console.log(
  "PASS: launch migration, category cycles, payment claim concurrency guard, signed callback state, refund/cancellation, complete dashboard and saved settings.",
);
console.log(
  "PASS: server prices, coupon, inventory, idempotency, rollback, RLS, role protection, cancellation restore exactly once.",
);
// A verified customer may review the store, but not a product they never purchased.
await db.exec(
  "insert into auth.users(id) values('00000000-0000-4000-8000-000000000003')",
);
const purchased = await call({
  ...base,
  requestId: crypto.randomUUID(),
  promo: "",
  items: [{ id: "a", quantity: 1 }],
  user_id: "00000000-0000-4000-8000-000000000003",
});
await db.query("update orders set status='Виконано' where id=$1", [
  purchased.id,
]);
await db.exec(
  "set role authenticated;select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false)",
);
await db.exec(
  "insert into reviews(user_id,name,rating,body) values(auth.uid(),'Test',5,'Store review')",
);
await db.exec(
  "insert into reviews(user_id,product_id,name,rating,body) values(auth.uid(),'a','Test',5,'Product review')",
);
await assert.rejects(
  () =>
    db.exec(
      "insert into reviews(user_id,product_id,name,rating,body) values(auth.uid(),'chia','Test',5,'Unpurchased review')",
    ),
  /row-level security/,
);
await assert.rejects(
  () =>
    db.exec(
      "insert into reviews(user_id,name,rating,body,approved) values(auth.uid(),'Test',5,'Self approval',true)",
    ),
  /row-level security/,
);
await db.exec("reset role");
console.log(
  "PASS: purchase-verified store/product reviews and moderation protection.",
);

await db.exec(
  "set role authenticated;select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false)",
);
const product = (await db.query("select * from products where id='a'")).rows[0];
const saveProduct = async (p) =>
  (
    await db.query("select save_catalog_product($1::jsonb,$2,$3) p", [
      JSON.stringify(p),
      "Private supplier details",
      "VAT-TEST",
    ])
  ).rows[0].p;
const saved = await saveProduct({
  ...product,
  slug: "almond-renamed",
  sku: "ALMOND-TEST",
  attributes: [{ name: "Origin", value: "Ukraine" }],
});
assert.equal(saved.internal_note, "Private supplier details");
assert.equal(
  (await db.query("select product_id from product_slug_history where slug='a'"))
    .rows[0].product_id,
  "a",
);
await assert.rejects(() => saveProduct(product), /PRODUCT_CHANGED/);
await assert.rejects(
  () => saveProduct({ ...saved, category_ids: ["missing"] }),
  /INVALID_CATEGORY/,
);
await db.exec("reset role");
await db.exec(
  "insert into products(id,slug,name,category,price,weight,stock,image,track_stock,sku) values('unlimited','unlimited','Unlimited','test',10,'100 g',0,'/images/chia.jpg',false,'U-1')",
);
const unlimited = await call({
  ...base,
  requestId: crypto.randomUUID(),
  promo: "",
  items: [{ id: "unlimited", quantity: 4 }],
});
assert.equal(unlimited.total, 40);
assert.equal(
  (await db.query("select stock from products where id='unlimited'")).rows[0]
    .stock,
  0,
);
await db.exec("set role authenticated");
await db.query("select update_order_status($1,$2)", [
  unlimited.id,
  "Скасовано",
]);
assert.equal(
  (await db.query("select stock from products where id='unlimited'")).rows[0]
    .stock,
  0,
);
await db.exec(
  "reset role;update products set available=false where id='unlimited'",
);
await assert.rejects(
  () =>
    call({
      ...base,
      requestId: crypto.randomUUID(),
      promo: "",
      items: [{ id: "unlimited", quantity: 1 }],
    }),
  /STOCK/,
);
await db.exec("set role anon");
assert.equal((await db.query("select * from product_private")).rows.length, 0);
await assert.rejects(
  () =>
    db.query("select save_catalog_product($1::jsonb)", [JSON.stringify(saved)]),
  /permission denied/,
);
await db.exec("reset role");
console.log(
  "PASS: catalog editor transaction, private notes, stale inventory rejection, slug history, categories and tracked/untracked stock.",
);

await db.exec(
  'update products set available=true where id=\'unlimited\';update settings set value=jsonb_set(value,\'{commerce}\',\'{"minimum_order":30,"extra_fields":[{"id":"gift","label":"Пакування","type":"select","required":true,"options":["Крафт"]}]}\') where id=\'store\'',
);
const fresh = {
  ...base,
  promo: "",
  items: [{ id: "unlimited", quantity: 4 }],
  custom_fields: { gift: "Крафт" },
};
await assert.rejects(
  () => call({ ...fresh, requestId: crypto.randomUUID(), custom_fields: {} }),
  /CHECKOUT_FIELD_REQUIRED/,
);
await assert.rejects(
  () =>
    call({
      ...fresh,
      requestId: crypto.randomUUID(),
      custom_fields: { gift: "invalid" },
    }),
  /CHECKOUT_FIELD_INVALID/,
);
await assert.rejects(
  () =>
    call({
      ...fresh,
      requestId: crypto.randomUUID(),
      items: [{ id: "unlimited", quantity: 2 }],
    }),
  /MINIMUM_ORDER/,
);
await db.exec(
  'update settings set value=jsonb_set(value,\'{notifications}\',\'{"telegram_enabled":true,"telegram_chat_id":"123","customer_email_enabled":true,"sender_email":"orders@example.invalid","email_heading":"Дякуємо","email_footer":"До зустрічі"}\') where id=\'store\'',
);
const lastKey = crypto.randomUUID();
const custom = await call({ ...fresh, requestId: lastKey });
assert.equal(
  (
    await db.query(
      "select custom_fields->'gift'->>'label' as label from orders where id=$1",
      [custom.id],
    )
  ).rows[0].label,
  "Пакування",
);
assert.equal(
  (
    await db.query(
      "select count(*)::int n from order_notifications where order_id=$1",
      [custom.id],
    )
  ).rows[0].n,
  2,
);
await call({ ...fresh, requestId: lastKey });
assert.equal(
  (
    await db.query(
      "select count(*)::int n from order_notifications where order_id=$1",
      [custom.id],
    )
  ).rows[0].n,
  2,
);
const claimed = (await db.query("select * from claim_order_notifications()"))
  .rows;
assert.equal(claimed.length, 2);
assert.equal(
  (await db.query("select * from claim_order_notifications()")).rows.length,
  0,
);
await db.exec(
  "update order_notifications set claimed_at=now()-interval '10 minutes' where status='sending'",
);
assert.equal(
  (await db.query("select * from claim_order_notifications()")).rows.length,
  0,
);
assert.equal(
  (
    await db.query(
      "select count(*)::int n from order_notifications where status='uncertain'",
    )
  ).rows[0].n,
  2,
);
await db.exec("set role anon");
assert.equal(
  (await db.query("select * from order_notifications")).rows.length,
  0,
);
await assert.rejects(
  () => db.query("select * from claim_order_notifications()"),
  /permission denied/,
);
await db.exec("reset role");
console.log(
  "PASS: checkout field validation, minimum after discount, historical field labels, notification queue deduplication, exclusive claims, uncertain delivery and private access.",
);

const actor = "00000000-0000-4000-8000-000000000002";
const cipherFixture =
  "encrypted-fixture-not-a-real-secret-xxxxxxxxxxxxxxxxxxxx";
await db.query("select write_integration_secret($1,$2,$3,$4)", [
  "NOVA_POSHTA_API_KEY",
  cipherFixture,
  null,
  actor,
]);
const version = (
  await db.query(
    "select version from integration_secrets where id='NOVA_POSHTA_API_KEY'",
  )
).rows[0].version;
await assert.rejects(
  () =>
    db.query("select write_integration_secret($1,$2,$3,$4)", [
      "NOVA_POSHTA_API_KEY",
      cipherFixture,
      null,
      actor,
    ]),
  /SECRET_CHANGED/,
);
await db.query("select write_integration_secret($1,$2,$3,$4)", [
  "NOVA_POSHTA_API_KEY",
  cipherFixture + "2",
  version,
  actor,
]);
await assert.rejects(
  () =>
    db.query("select write_integration_secret($1,$2,$3,$4)", [
      "NOVA_POSHTA_API_KEY",
      null,
      version,
      actor,
    ]),
  /SECRET_CHANGED/,
);
await db.exec("set role authenticated");
assert.equal(
  (await db.query("select * from integration_secrets")).rows.length,
  0,
);
assert.equal(
  (await db.query("select * from integration_secret_audit")).rows.length,
  0,
);
await assert.rejects(
  () =>
    db.query("select write_integration_secret($1,$2,$3,$4)", [
      "MONOBANK_TOKEN",
      cipherFixture,
      null,
      actor,
    ]),
  /permission denied/,
);
await db.exec("reset role");
assert.equal(
  (await db.query("select count(*)::int n from integration_secret_audit"))
    .rows[0].n,
  2,
);
console.log(
  "PASS: secret storage RLS, administrative audit, exclusive server writes and stale-update protection.",
);

// 007: Discontinued products + store_stock auto-reactivation to inactive queue
await db.exec(
  "create table if not exists public.store_stock (store_code text not null, gtin text not null, quantity numeric not null default 0, synced_at timestamptz default now(), primary key (store_code, gtin));",
);
await db.query(
  "insert into products (id,slug,name,category,price,weight,stock,image,gtin,active,track_stock) values ($1,$2,$3,(select id from categories limit 1),$4,$5,$6,$7,$8,$9,$10)",
  ["disc-1", "disc-1", "Old Zero Item", 50, "100g", 0, "/images/no-photo.svg", "4820000000011", true, true],
);
await db.exec(
  await fs.readFile("supabase/migrations/007_discontinued_products.sql", "utf8"),
);
const discBefore = (
  await db.query("select active, discontinued, stock from products where id=$1", ["disc-1"])
).rows[0];
assert.equal(discBefore.active, false);
assert.equal(discBefore.discontinued, true);
assert.equal(discBefore.stock, 0);

await db.query(
  "insert into store_stock (store_code, gtin, quantity) values ($1,$2,$3)",
  ["store-1", "4820000000011", 1],
);
const discAfter = (
  await db.query("select active, discontinued, stock from products where id=$1", ["disc-1"])
).rows[0];
assert.equal(discAfter.stock, 1);
assert.equal(discAfter.discontinued, false);
assert.equal(discAfter.active, false);
console.log(
  "PASS: discontinued migration and auto-reactivation to inactive queue on store_stock sync.",
);

// 008: Store stock sync change journal
await db.exec(
  await fs.readFile("supabase/migrations/008_store_stock_log.sql", "utf8"),
);
// Same quantity update, 0-qty insert, or negative initial insert -> should NOT log
await db.query(
  "update store_stock set quantity = 1 where store_code = $1 and gtin = $2",
  ["store-1", "4820000000011"],
);
await db.query(
  "insert into store_stock (store_code, gtin, quantity) values ($1,$2,$3)",
  ["store-1", "4820000000099", 0],
);
await db.query(
  "insert into store_stock (store_code, gtin, quantity) values ($1,$2,$3)",
  ["store-1", "4820000000088", -2],
);
assert.equal(
  (await db.query("select count(*)::int n from store_stock_log")).rows[0].n,
  0,
);
// Restock 1 -> 5
await db.query(
  "update store_stock set quantity = 5 where store_code = $1 and gtin = $2",
  ["store-1", "4820000000011"],
);
// DELETE+INSERT with SAME quantity (5 -> 5) -> should NOT log
await db.query(
  "delete from store_stock where store_code = $1 and gtin = $2",
  ["store-1", "4820000000011"],
);
await db.query(
  "insert into store_stock (store_code, gtin, quantity) values ($1,$2,$3)",
  ["store-1", "4820000000011", 5],
);
// DELETE+INSERT sale (5 -> 3) -> should log old_qty=5, new_qty=3, delta=-2, sale!
await db.query(
  "delete from store_stock where store_code = $1 and gtin = $2",
  ["store-1", "4820000000011"],
);
await db.query(
  "insert into store_stock (store_code, gtin, quantity) values ($1,$2,$3)",
  ["store-1", "4820000000011", 3],
);
// Discontinued product reactivated
await db.query(
  "insert into products (id,slug,name,category,price,weight,stock,image,gtin,active,discontinued,track_stock) values ($1,$2,$3,(select id from categories limit 1),$4,$5,$6,$7,$8,$9,$10,$11)",
  ["disc-2", "disc-2", "Reactivated Item", 80, "200g", 0, "/images/no-photo.svg", "4820000000028", false, true, true],
);
await db.query(
  "insert into store_stock (store_code, gtin, quantity) values ($1,$2,$3)",
  ["store-1", "4820000000028", 2],
);
// UPSERT (INSERT ... ON CONFLICT DO UPDATE) 3 -> 1 -> must log ONCE, not twice!
await db.query(
  "insert into store_stock (store_code, gtin, quantity) values ($1,$2,$3) on conflict (store_code, gtin) do update set quantity = excluded.quantity",
  ["store-1", "4820000000011", 1],
);
// Weighted item sale (8.354 -> 8.154 kg) -> must log -0.2 sale!
await db.query(
  "insert into store_stock (store_code, gtin, quantity) values ($1,$2,$3)",
  ["store-1", "2970150009148", 8.354],
);
await db.query(
  "update store_stock set quantity = 8.154 where store_code = $1 and gtin = $2",
  ["store-1", "2970150009148"],
);
const syncLogs = (
  await db.query("select event_type, old_qty, new_qty, delta, product_id from store_stock_log order by id")
).rows;
assert.equal(syncLogs.length, 6);
assert.equal(syncLogs[0].event_type, "restock");
assert.equal(Number(syncLogs[0].delta), 4);
assert.equal(syncLogs[1].event_type, "sale");
assert.equal(Number(syncLogs[1].delta), -2);
assert.equal(syncLogs[2].event_type, "reactivated");
assert.equal(syncLogs[2].product_id, "disc-2");
assert.equal(Number(syncLogs[2].delta), 2);
assert.equal(syncLogs[3].event_type, "sale");
assert.equal(Number(syncLogs[3].old_qty), 3);
assert.equal(Number(syncLogs[3].new_qty), 1);
assert.equal(Number(syncLogs[3].delta), -2);
assert.equal(syncLogs[5].event_type, "sale");
assert.equal(Number(syncLogs[5].old_qty), 8.354);
assert.equal(Number(syncLogs[5].new_qty), 8.154);
assert.equal(Number(Number(syncLogs[5].delta).toFixed(3)), -0.2);
console.log(
  "PASS: store_stock_log records only real quantity deltas (sale, restock, reactivated).",
);
await db.close();
