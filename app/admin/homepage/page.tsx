import { configured } from "@/lib/server";
import { getAdminSettings } from "@/lib/admin-server";
import { getCatalogIndex } from "@/lib/catalog";
import { products as sampleProducts } from "@/lib/data";
import AdminHomepagePage from "@/components/admin-homepage-page";

export const dynamic = "force-dynamic";

export default async function Page() {
  const demo = !configured();
  const [settings, products] = await Promise.all([
    getAdminSettings(),
    demo ? Promise.resolve(sampleProducts) : getCatalogIndex(),
  ]);
  return (
    <AdminHomepagePage
      initialSettings={settings}
      products={products as Record<string, any>[]}
      demo={demo}
    />
  );
}
