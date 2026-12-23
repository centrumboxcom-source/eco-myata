"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  FolderTree,
  TicketPercent,
  Truck,
  BookOpen,
  Settings,
  ArrowUpRight,
  Leaf,
  Users,
  Wallet,
  ChartNoAxesCombined,
  LogOut,
  Check,
  MessageCircle,
  Menu,
  X,
  RefreshCw,
} from "lucide-react";
import { Logo } from "./shop";
import { browserClient } from "@/lib/supabase-browser";

const nav = [
  ["/admin", "Загальна інформація", LayoutDashboard],
  ["/admin/homepage", "Головна сторінка", LayoutDashboard],
  ["/admin/products", "Товари", Package],
  ["/admin/sync-log", "Синхронізація", RefreshCw],
  ["/admin/orders", "Замовлення", ShoppingBag],
  ["/admin/categories", "Категорії", FolderTree],
  ["/admin/promocodes", "Промокоди", TicketPercent],
  ["/admin/payments", "Оплата та доставка", Truck],
  ["/admin/posts", "Блог / Статті", BookOpen],
  ["/admin/reviews", "Відгуки", MessageCircle],
  ["/admin/customers", "Клієнти", Users],
  ["/admin/subscribers", "Підписники", Users],
  ["/admin/settings", "Налаштування", Settings],
  ["/admin/notifications", "Сповіщення та листи", MessageCircle],
  ["/admin/secrets", "Ключі сервісів", Wallet],
  ["/admin/policies", "Дані продавця та умови", BookOpen],
  ["/admin/integrations", "Google та аналітика", ChartNoAxesCombined],
  ["/admin/readiness", "Готовність до запуску", Check],
] as const;

export default function AdminShell({
  demo,
  children,
}: {
  demo: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname() || "/admin";
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const activeEntry =
    nav.find(([href]) =>
      href === "/admin" ? pathname === "/admin" : pathname.startsWith(href),
    ) || nav[0];

  const signOut = async () => {
    const client = browserClient();
    if (client) await client.auth.signOut();
    window.location.href = "/account";
  };

  return (
    <div className="admin-shell">
      {mobileNavOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside className={`admin-sidebar ${mobileNavOpen ? "mobile-open" : ""}`}>
        <div className="admin-sidebar-head">
          <Logo />
          <button
            type="button"
            className="admin-sidebar-close"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Закрити меню"
          >
            <X size={20} />
          </button>
        </div>
        {nav.map(([href, label, Icon]) => {
          const isActive =
            href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={isActive ? "active" : ""}
              onClick={() => setMobileNavOpen(false)}
            >
              <Icon size={16} />
              <span>{label}</span>
            </Link>
          );
        })}
        <div className="sidebar-bottom">
          <Link href="/" target="_blank">
            <ArrowUpRight size={16} />
            <span>На сайт</span>
          </Link>
          {!demo && (
            <button type="button" onClick={signOut}>
              <LogOut size={16} />
              <span>Вийти</span>
            </button>
          )}
        </div>
      </aside>
      <main className="admin-content">
        <div className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-menu-btn"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Відкрити меню"
            >
              <Menu size={20} />
            </button>
            <span className="admin-topbar-crumb">
              Еко М’ята · <strong>{activeEntry[1]}</strong>
            </span>
          </div>
          <span>
            <Leaf size={17} className="admin-topbar-brand" />{" "}
            <span className="admin-topbar-brand">ЕКО М’ЯТА</span>{" "}
            <i className="admin-avatar">ЕМ</i>
          </span>
        </div>
        {demo && (
          <p className="admin-demo">
            <Leaf size={15} />
            Демонстраційна панель. Зміни діють до оновлення сторінки. Для
            постійного збереження підключіть Supabase.
          </p>
        )}
        {children}
      </main>
    </div>
  );
}
