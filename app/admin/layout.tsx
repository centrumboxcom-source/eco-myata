import "@/app/admin.css";
import type { ReactNode } from "react";
import { configured, requireAdmin } from "@/lib/server";
import Account from "@/components/account";
import AdminShell from "@/components/admin-shell";

export const metadata = {
  title: "Керування магазином",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  if (!configured()) {
    return <AdminShell demo>{children}</AdminShell>;
  }
  try {
    await requireAdmin();
    return <AdminShell demo={false}>{children}</AdminShell>;
  } catch {
    return <Account admin />;
  }
}
