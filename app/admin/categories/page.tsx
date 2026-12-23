import { configured } from "@/lib/server";
import { getAdminCategories } from "@/lib/admin-server";
import { getCatalogIndex } from "@/lib/catalog";
import { products as sampleProducts } from "@/lib/data";
import AdminCategoriesPage from "@/components/admin-categories-page";

export const dynamic = "force-dynamic";

export default async function Page() {
  const demo = !configured();
  const [categories, products] = await Promise.all([
    getAdminCategories(),
    demo ? Promise.resolve(sampleProducts) : getCatalogIndex(),
  ]);
  return (
    <AdminCategoriesPage
      initialCategories={categories}
      products={products as Record<string, any>[]}
      demo={demo}
    />
  );
}
