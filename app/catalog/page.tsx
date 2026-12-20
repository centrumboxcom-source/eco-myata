import { Suspense } from "react";
import Link from "next/link";
import { Header, Footer } from "@/components/shop";
import Catalog from "@/components/catalog";
import { getCatalogIndex, getCategories } from "@/lib/catalog";
export const revalidate = 60;
export const metadata = {
  title: "Каталог натуральних продуктів",
  description:
    "Горіхи, суперфуди, чаї, корисні солодощі та натуральний догляд. Фільтри за складом та ціною.",
};
export default async function Page() {
  const [products, categories] = await Promise.all([
    getCatalogIndex(),
    getCategories(),
  ]);
  return (
    <>
      <Header />
      <main className="container">
        <div className="breadcrumb">
          <Link href="/">Головна</Link> / Каталог
        </div>
        <Suspense fallback={<p>Завантажуємо товари…</p>}>
          <Catalog products={products} categories={categories} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
