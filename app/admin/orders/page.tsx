import { configured } from "@/lib/server";
import { getAdminOrders } from "@/lib/admin-server";
import AdminOrdersPage from "@/components/admin-orders-page";

export const dynamic = "force-dynamic";

export default async function Page() {
  const demo = !configured();
  const orders = await getAdminOrders(200);
  return <AdminOrdersPage initialOrders={orders} demo={demo} />;
}
