"use client";
import Link from "next/link";
import FormattedText from "./formatted-text";
import { inStock, quantityLimit } from "@/lib/inventory";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Check,
  Truck,
  ShieldCheck,
  Plus,
  Minus,
  ShoppingBag,
  Heart,
  Flame,
  Sprout,
  Droplet,
  Wheat,
  Leaf,
  FileText,
  ListChecks,
  Paperclip,
} from "lucide-react";
import { money, type Product, categories } from "@/lib/data";
import { useShop } from "@/lib/store";
import { usePrice, useShopConfig } from "./shop-config";
import AnalyticsEvent from "./analytics-event";
import { item } from "@/lib/analytics";
import { resolveProductImage } from "@/lib/product-placeholders";
export default function ProductDetail({
  product: p,
  variants = [],
}: {
  product: Product;
  variants?: Product[];
}) {
  const money = usePrice();
  const { freeShipping, categories, commerce } = useShopConfig();
  const [photo, setPhoto] = useState(() =>
    resolveProductImage(p.id, p.image),
  );
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState(false);
  const showNutrition =
    p.category !== "care" ||
    !!(
      p.nutrition &&
      (p.nutrition.kcal > 0 ||
        p.nutrition.protein > 0 ||
        p.nutrition.fat > 0 ||
        p.nutrition.carbs > 0)
    );
  const { add, setCartOpen, toggleFavorite, favorites } = useShop();
  const router = useRouter();
  return (
    <>
      <AnalyticsEvent
        name="view_item"
        data={{ currency: "UAH", value: p.price, items: [item(p)] }}
      />
      <div className="detail-layout">
        <div>
          <div className="detail-image">
            <Image
              src={photo}
              alt={p.name}
              fill
              priority
              sizes="(max-width:800px) 100vw,50vw"
              style={{ objectFit: zoom ? "cover" : "contain" }}
            />
          </div>
          <div className="gallery-thumbnails">
            {[p.image, ...(p.additional_images || [])].map((src) => (
              <button
                key={src}
                className={photo === src ? "active" : ""}
                onClick={() => {
                  setPhoto(src);
                  setZoom(false);
                }}
                aria-label="Фото товару"
              >
                <Image src={src} alt="" width={72} height={72} />
              </button>
            ))}
            <button
              className={!zoom ? "active" : ""}
              onClick={() => setZoom(false)}
              aria-label="Повне фото"
            >
              <Image src={p.image} alt="Повне фото" width={72} height={72} />
            </button>
            <button
              className={zoom ? "active" : ""}
              onClick={() => setZoom(true)}
              aria-label="Роздивитися деталі"
            >
              <Image
                src={p.image}
                alt="Деталі продукту"
                width={72}
                height={72}
                style={{ objectFit: "cover" }}
              />
            </button>
          </div>
        </div>
        <div className="detail-info">
          <span className="eyebrow">
            {categories.find((c) => c.id === p.category)?.name}
          </span>
          <h1>{p.name}</h1>
          <span className="availability">
            <Check size={15} />
            {inStock(p) ? commerce.stock_label : commerce.soldout_label} ·{" "}
            {p.weight}
          </span>
          <div className="tag-list">
            {p.tags.map((t) => (
              <span className="tag" key={t}>
                {t}
              </span>
            ))}
          </div>
          {commerce.show_sku && p.sku && (
            <p className="field-help">Артикул: {p.sku}</p>
          )}
          {variants.length > 1 && (
            <div className="store-variants">
              <span>Оберіть варіант</span>
              {variants.map((v) => (
                <Link
                  key={v.id}
                  className={v.id === p.id ? "active" : ""}
                  href={"/product/" + v.slug}
                >
                  {v.variant_label || v.weight || v.name}
                </Link>
              ))}
            </div>
          )}
          <FormattedText text={p.description.split("\n\n")[0]} />
          <div className="detail-price">
            <strong>{money(p.price)}</strong>
            {p.old_price && <del>{money(p.old_price)}</del>}
          </div>
          <div className="detail-buy">
            <div className="quantity">
              <button
                onClick={() => setQty(Math.max(1, qty - 1))}
                aria-label="Менше"
              >
                <Minus size={16} />
              </button>
              <span>{qty}</span>
              <button
                onClick={() => setQty(Math.min(quantityLimit(p), qty + 1))}
                aria-label="Більше"
              >
                <Plus size={16} />
              </button>
            </div>
            <button
              className="button"
              disabled={!inStock(p)}
              onClick={() => add(p, qty)}
            >
              <ShoppingBag size={18} /> Додати в кошик
            </button>
            <button
              className="icon-button"
              onClick={() => toggleFavorite(p.id)}
              aria-label="Додати в обране"
            >
              <Heart
                fill={favorites.includes(p.id) ? "currentColor" : "none"}
                size={21}
              />
            </button>
          </div>
          <button
            className="button outline"
            disabled={!inStock(p)}
            onClick={() => {
              add(p, qty);
              setCartOpen(false);
              router.push("/checkout?quick=1");
            }}
          >
            Купити в 1 клік
          </button>
          <div className="detail-delivery">
            <span>
              <Truck size={18} /> Нова пошта, Укрпошта та кур’єр по Україні
            </span>
            <span>
              <ShieldCheck size={18} /> Оплата при отриманні або онлайн
            </span>
            <span>
              <Check size={18} /> Безкоштовна доставка від {money(freeShipping)}
            </span>
          </div>
        </div>
      </div>
      <div className="detail-sections">
        {!!p.description?.trim() && (
          <section className="detail-section">
            <h2 className="detail-section-title">
              <FileText size={18} strokeWidth={1.8} />
              Опис товару
            </h2>
            <div className="detail-section-body">
              <FormattedText text={p.description} />
            </div>
          </section>
        )}

        {!!p.ingredients?.trim() && (
          <section className="detail-section detail-section-card">
            <h2 className="detail-section-title">
              <Leaf size={18} strokeWidth={1.8} />
              Склад
            </h2>
            <div className="detail-section-body">
              <p>{p.ingredients}</p>
            </div>
          </section>
        )}

        {showNutrition && (
          <section className="detail-section">
            <h2 className="detail-section-title">
              <Sprout size={18} strokeWidth={1.8} />
              Харчова цінність <small>на 100 г продукту</small>
            </h2>
            <div className="nutrition">
              {[
                {
                  label: "Енергія",
                  value: `${p.nutrition.kcal} ккал`,
                  Icon: Flame,
                  tone: "energy",
                },
                {
                  label: "Білки",
                  value: `${p.nutrition.protein} г`,
                  Icon: Sprout,
                  tone: "protein",
                },
                {
                  label: "Жири",
                  value: `${p.nutrition.fat} г`,
                  Icon: Droplet,
                  tone: "fat",
                },
                {
                  label: "Вуглеводи",
                  value: `${p.nutrition.carbs} г`,
                  Icon: Wheat,
                  tone: "carbs",
                },
              ].map(({ label, value, Icon, tone }) => (
                <div key={label} className={`nutrition-card nutrition-${tone}`}>
                  <span className="nutrition-icon" aria-hidden="true">
                    <Icon size={19} strokeWidth={2} />
                  </span>
                  <small>{label}</small>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
          </section>
        )}

        {!!p.attributes?.length && (
          <section className="detail-section">
            <h2 className="detail-section-title">
              <ListChecks size={18} strokeWidth={1.8} />
              Характеристики
            </h2>
            <dl className="attributes-list">
              {p.attributes.map((a, i) => (
                <div key={i}>
                  <dt>{a.name}</dt>
                  <dd>{a.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {!!p.attachments?.length && (
          <section className="detail-section">
            <h2 className="detail-section-title">
              <Paperclip size={18} strokeWidth={1.8} />
              Документи
            </h2>
            <div className="detail-files">
              {p.attachments.map((a) => (
                <a
                  key={a.url}
                  href={a.url}
                  target="_blank"
                  rel="noreferrer"
                  className="detail-file-link"
                >
                  <Paperclip size={15} />
                  <span>{a.name}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
