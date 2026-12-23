import { configured } from "@/lib/server";
import AdminSyncLogPage from "@/components/admin-sync-log-page";

export const dynamic = "force-dynamic";

export default function Page() {
  return <AdminSyncLogPage demo={!configured()} />;
}
