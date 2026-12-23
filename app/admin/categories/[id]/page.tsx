import { notFound } from "next/navigation";
import { configured } from "@/lib/server";
import { getAdminCategories, getAdminSettings } from "@/lib/admin-server";
import { getCatalogIndex } from "@/lib/catalog";
import { products as sampleProducts } from "@/lib/data";
import AdminCategoryPage from "@/components/admin-category-page";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const demo = !configured();
  const [categories, products, settings] = await Promise.all([
    getAdminCategories(),
    demo ? Promise.resolve(sampleProducts) : getCatalogIndex(),
    getAdminSettings(),
  ]);
  const found = categories.find((c) => c.id === decodedId);
  if (!found) notFound();

  return (
    <AdminCategoryPage
      initialCategory={{ ...found, _existing: true }}
      categories={categories}
      products={products as Record<string, any>[]}
      origin={settings.site_url || ""}
      demo={demo}
    />
  );
}
