"use client";
import { useRouter } from "next/navigation";
import AdminSyncLog from "./admin-sync-log";

export default function AdminSyncLogPage({ demo }: { demo: boolean }) {
  const router = useRouter();
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <h1>Синхронізація</h1>
          <p>Журнал реальних змін залишків із Торгсофту по магазинах.</p>
        </div>
      </div>
      <AdminSyncLog
        demo={demo}
        onOpenProduct={(id) =>
          router.push("/admin/products/" + encodeURIComponent(id))
        }
      />
    </>
  );
}
