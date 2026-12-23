import { notFound } from "next/navigation";
import { configured } from "@/lib/server";
import { getAdminOrderById } from "@/lib/admin-server";
import AdminOrderDetailPage from "@/components/admin-order-detail-page";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const demo = !configured();
  const { order, products } = await getAdminOrderById(decodeURIComponent(id));
  if (!order) notFound();
  return (
    <AdminOrderDetailPage
      initialOrder={order}
      products={products}
      demo={demo}
    />
  );
}
