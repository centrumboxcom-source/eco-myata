import { notFound } from "next/navigation";
import { configured } from "@/lib/server";
import {
  getAdminCategories,
  getAdminProductById,
  getAdminSettings,
} from "@/lib/admin-server";
import { productExtras } from "@/lib/product-admin";
import AdminProductPage from "@/components/admin-product-page";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const demo = !configured();

  const [product, categories, settings] = await Promise.all([
    getAdminProductById(decodedId),
    getAdminCategories(),
    getAdminSettings(),
  ]);

  if (!product) notFound();

  const normalized = {
    ...productExtras.parse({}),
    ...product,
    internal_note: product.internal_note || "",
    tax_codes: product.tax_codes || "",
  };

  return (
    <AdminProductPage
      initialProduct={normalized}
      categories={categories}
      origin={settings.site_url || ""}
      demo={demo}
    />
  );
}
