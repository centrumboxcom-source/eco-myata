import { Suspense } from "react";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Header, Footer } from "@/components/shop";
import Catalog from "@/components/catalog";
import FormattedText from "@/components/formatted-text";
import { getCategories, getCatalogIndex } from "@/lib/catalog";
import { categoryBranch } from "@/lib/product-admin";
import CategorySublinks from "@/components/category-sublinks";
export const revalidate = 60;
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const c = (await getCategories()).find((c) => c.id === id);
  return c
    ? {
        title: c.seo_title || c.name,
        description: c.seo_description || c.description,
        alternates: { canonical: "/category/" + c.id },
        robots: c.noindex ? { index: false, follow: true } : undefined,
      }
    : {};
}
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [categories, allProducts] = await Promise.all([
    getCategories(),
    getCatalogIndex(),
  ]);
  const c = categories.find((c) => c.id === id);
  if (!c) notFound();
  const ids = categoryBranch(categories, id);
  return (
    <>
      <Header />
      <main className="container">
        <div className="breadcrumb">
          <Link href="/catalog">Каталог</Link> / {c.name}
        </div>
        <div className="category-page-heading">
          {c.image && (
            <Image src={c.image} alt={c.name} width={160} height={160} />
          )}
          <div>
            <h1 className="page-title">{c.name}</h1>
            {c.description && <FormattedText text={c.description} />}
          </div>
        </div>
        {categories.filter((x) => x.parent_id === id).length > 0 && (
          <CategorySublinks
            items={categories.filter((x) => x.parent_id === id)}
          />
        )}
        <Suspense fallback={<p>Завантажуємо…</p>}>
          <Catalog
            products={allProducts}
            categories={categories}
            initialCategory={id}
            hideHeading
          />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
