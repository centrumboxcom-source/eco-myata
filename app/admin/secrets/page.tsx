import { configured } from "@/lib/server";
import AdminSecrets from "@/components/admin-secrets";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <h1>Ключі сервісів</h1>
          <p>Захищене зберігання токенів платіжних та поштових сервісів.</p>
        </div>
      </div>
      <AdminSecrets demo={!configured()} />
    </>
  );
}
