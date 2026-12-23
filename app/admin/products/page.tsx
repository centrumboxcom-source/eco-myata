import { configured } from "@/lib/server";
import { getAdminCategories } from "@/lib/admin-server";
import { products as sampleProducts } from "@/lib/data";
import AdminProductsPage from "@/components/admin-products-page";

export const dynamic = "force-dynamic";

export default async function Page() {
  const demo = !configured();
  const categories = await getAdminCategories();
  return (
    <AdminProductsPage
      categories={categories}
      initialProducts={demo ? (sampleProducts as Record<string, any>[]) : []}
      demo={demo}
    />
  );
}
