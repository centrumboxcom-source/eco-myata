"use client";
import { useState } from "react";
import AdminDashboard from "./admin-dashboard";

export default function AdminDashboardPage({ demo }: { demo: boolean }) {
  const [period, setPeriod] = useState("1");
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <h1>Вітаємо у вашому магазині 🌿</h1>
          <p>Усе важливе про вашу крамницю — в одному місці.</p>
        </div>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          style={{ fontSize: 12 }}
        >
          <option value="1">Сьогодні</option>
          <option value="7">Останні 7 днів</option>
          <option value="30">Останні 30 днів</option>
        </select>
      </div>
      <AdminDashboard
        demo={demo}
        period={period}
        onPeriodChange={setPeriod}
      />
    </>
  );
}
