"use client";
import { useRouter, useSearchParams } from "next/navigation";
import Customers from "./admin-customers";

type Row = Record<string, any>;

export default function AdminCustomersPage({
  demo,
  subscribers,
  orders,
}: {
  demo: boolean;
  subscribers: boolean;
  orders: Row[];
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const initialQuery = sp.get("q") || "";

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <h1>{subscribers ? "Підписники" : "Клієнти"}</h1>
          <p>Керуйте магазином легко та з турботою.</p>
        </div>
      </div>
      <Customers
        demo={demo}
        subscribers={subscribers}
        initialQuery={initialQuery}
        orders={orders}
        onOpenOrder={(o) =>
          router.push("/admin/orders/" + encodeURIComponent(o.id))
        }
      />
    </>
  );
}
