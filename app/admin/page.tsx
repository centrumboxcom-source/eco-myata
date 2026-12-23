import { configured } from "@/lib/server";
import AdminDashboardPage from "@/components/admin-dashboard-page";

export const dynamic = "force-dynamic";

export default function Page() {
  return <AdminDashboardPage demo={!configured()} />;
}
