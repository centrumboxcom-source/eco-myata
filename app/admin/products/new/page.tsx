import { configured } from "@/lib/server";
import { getAdminCategories, getAdminSettings } from "@/lib/admin-server";
import { productExtras } from "@/lib/product-admin";
import AdminProductPage from "@/components/admin-product-page";

export const dynamic = "force-dynamic";

export default async function Page() {
  const demo = !configured();
  const [categories, settings] = await Promise.all([
    getAdminCategories(),
    getAdminSettings(),
  ]);

  const initialProduct = {
    ...productExtras.parse({}),
    id: "prod-" + Date.now(),
    slug: "new-" + Date.now(),
    name: "",
    category: categories[0]?.id || "",
    price: 0,
    old_price: null,
    weight: "100 г",
    stock: 0,
    tags: [],
    image: "/images/no-photo.svg",
    description: "",
    ingredients: "",
    nutrition: { kcal: 0, protein: 0, fat: 0, carbs: 0 },
    featured: false,
    active: false,
    discontinued: false,
    brand: "",
    gtin: "",
    mpn: "",
    identifier_exists: true,
    google_category: "",
    merchant_enabled: false,
    additional_images: [],
  };

  return (
    <AdminProductPage
      initialProduct={initialProduct}
      categories={categories}
      origin={settings.site_url || ""}
      demo={demo}
      isNew
    />
  );
}
