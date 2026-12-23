import { configured } from "@/lib/server";
import { getAdminSettings } from "@/lib/admin-server";
import AdminSettingsPage from "@/components/admin-settings-page";

export const dynamic = "force-dynamic";

export default async function Page() {
  const demo = !configured();
  const settings = await getAdminSettings();
  return (
    <AdminSettingsPage
      initialSettings={settings}
      view="notifications"
      demo={demo}
    />
  );
}
