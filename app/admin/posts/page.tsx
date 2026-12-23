import { configured } from "@/lib/server";
import { getAdminTable } from "@/lib/admin-server";
import AdminSimpleResource from "@/components/admin-simple-resource";

export const dynamic = "force-dynamic";

export default async function Page() {
  const demo = !configured();
  const rows = await getAdminTable("posts");
  return <AdminSimpleResource view="posts" initialRows={rows} demo={demo} />;
}
