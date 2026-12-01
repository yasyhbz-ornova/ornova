import { notFound, redirect } from "next/navigation";
import { products } from "@/lib/constants/products";
import { getPublishedProducts } from "@/lib/catalog/public-products";
import { isPublicGalleryProduct } from "@/lib/catalog/gallery-product-link";
import { magazineSearchPath, publicProductPath } from "@/lib/seo/gallery-search";

export function generateStaticParams() {
  return products.map((product) => ({ slug: product.slug }));
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = (await getPublishedProducts()).find((item) => item.slug === slug);

  if (!product) notFound();

  if (!isPublicGalleryProduct(product)) redirect(magazineSearchPath());
  redirect(publicProductPath(product.slug));
}
