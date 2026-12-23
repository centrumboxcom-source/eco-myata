import { configured } from "@/lib/server";
import { getAdminOrders } from "@/lib/admin-server";
import AdminCustomersPage from "@/components/admin-customers-page";

export const dynamic = "force-dynamic";

export default async function Page() {
  const demo = !configured();
  const orders = await getAdminOrders(200);
  return <AdminCustomersPage demo={demo} subscribers={false} orders={orders} />;
}
