const PRODUCT_PLACEHOLDERS = [
  "/images/product-placeholders/1.svg",
  "/images/product-placeholders/2.svg",
  "/images/product-placeholders/3.svg",
  "/images/product-placeholders/4.svg",
  "/images/product-placeholders/5.svg",
];

export function resolveProductImage(id: string, image?: string | null) {
  if (
    image &&
    image !== "/images/no-photo.svg" &&
    image !== "/images/chia.jpg"
  ) {
    return image;
  }
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return PRODUCT_PLACEHOLDERS[hash % PRODUCT_PLACEHOLDERS.length];
}
