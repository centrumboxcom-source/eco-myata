import { configured } from "@/lib/server";
import AdminCustomersPage from "@/components/admin-customers-page";

export const dynamic = "force-dynamic";

export default function Page() {
  return <AdminCustomersPage demo={!configured()} subscribers orders={[]} />;
}
