import { configured } from "@/lib/server";
import { getAdminCategories, getAdminSettings } from "@/lib/admin-server";
import { getCatalogIndex } from "@/lib/catalog";
import { products as sampleProducts } from "@/lib/data";
import AdminCategoryPage from "@/components/admin-category-page";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ parent?: string }>;
}) {
  const sp = await searchParams;
  const demo = !configured();
  const [categories, products, settings] = await Promise.all([
    getAdminCategories(),
    demo ? Promise.resolve(sampleProducts) : getCatalogIndex(),
    getAdminSettings(),
  ]);

  const initialCategory = {
    id: "",
    name: "",
    parent_id: sp.parent || null,
    sort_order: categories.length,
    description: "",
    image: "",
    seo_title: "",
    seo_description: "",
    noindex: false,
    _existing: false,
  };

  return (
    <AdminCategoryPage
      initialCategory={initialCategory}
      categories={categories}
      products={products as Record<string, any>[]}
      origin={settings.site_url || ""}
      demo={demo}
      isNew
    />
  );
}
