import { OrnovaHome } from "@/components/ornova/OrnovaHome";
import { MagicLinkForm } from "@/components/auth/MagicLinkForm";
import { cookies } from "next/headers";
import { getAccountAuthMode, getAuthCallbackErrorMessage } from "@/lib/auth/inputs";
import { createPageMetadata } from "@/lib/seo/page-metadata";
import { getStudioImageMode } from "@/lib/studio/availability";
import { isPublicGalleryProduct } from "@/lib/catalog/gallery-product-link";
import { galleryCollections } from "@/lib/constants/collections";
import { magazineCategories, magazineSearchPath, publicProductPath, readSearchCatalog, getSiteOrigin } from "@/lib/seo/gallery-search";
import { isStudioId } from "@/lib/studio/conversation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const galleryTitle = "گالری جواهرات نقرهٔ اُرنوا";
const homeMetadata = createPageMetadata({
  title: `${galleryTitle} | Ornova by Yas`,
  description: "جواهرات نقره با طراحی دیجیتال؛ قطعاتی برای خاطره‌ها و نشانه‌های شخصی.",
  canonical: "/",
  image: {
    url: "/images/ornova/lajvard-shab-03.png",
    alt: "انگشتر نقره «لاجورد شب» روی دست، در نور آرام و زمینه‌ی تیره",
  },
});

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props) {
  const params = await searchParams;
  if (params.galleryPanel === "magazine") {
    const category = magazineCategories.find(({ id }) => id === params.category);
    const collection = galleryCollections.find(({ id }) => id === params.collection);
    if (collection) return createPageMetadata({
      title: collection.name + " | مجلهٔ اُرنوا",
      description: collection.description,
      canonical: magazineSearchPath({ collection: collection.id }),
    });
    if (category) return createPageMetadata({
      title: category.label + " | مجلهٔ آثار اُرنوا",
      description: "آثار دستهٔ " + category.label + " در مجلهٔ اُرنوا، با تصویر و پیوند به شناسنامهٔ هر اثر روی سینی گالری.",
      canonical: magazineSearchPath({ category: category.id }),
    });
    return createPageMetadata({
      title: "مجلهٔ آثار و مجموعه‌های اُرنوا",
      description: "فهرست انگشتر، گوشواره، آویز، دستبند، سنجاق‌سینه و نیم‌ست در گالری اُرنوا.",
      canonical: magazineSearchPath(),
    });
  }
  if (params.galleryPanel === "product") {
    const product = typeof params.product === "string" && !params.archive
      ? (await readSearchCatalog())?.find((item) => item.slug === params.product && isPublicGalleryProduct(item))
      : undefined;
    if (product) return createPageMetadata({
      title: product.name + " | اُرنوا",
      description: product.description,
      canonical: publicProductPath(product.slug),
      image: product.image,
    });
  }
  if (params.galleryPanel) return { ...homeMetadata, robots: { index: false, follow: true } };
  return homeMetadata;
}

async function getStudioDraftOwner() {
  try {
    const client = await createSupabaseServerClient();
    const { data: { user }, error } = await client.auth.getUser();
    return error ? null : user?.id ?? null;
  } catch { return null; }
}

export default async function Home({ searchParams }: Props) {
  const params = await searchParams;
  const read = (key: string) => typeof params[key] === "string" ? params[key] : undefined;
  const galleryPanel = read("galleryPanel");
  const initialGuestAccount = galleryPanel === "account"
    && !(await cookies()).getAll().some(({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name));
  const initialLocation = {
    panel: galleryPanel,
    category: read("category"),
    position: read("position"),
    collection: read("collection"),
    month: read("month"),
    product: read("product"),
    archive: read("archive"),
    from: read("from"),
    view: read("view"),
    receipt: read("receipt"),
    auth: read("auth"),
    error: read("error"),
    complete: read("complete"),
    initialGuestAccount,
  };
  const draft = read("draft");
  const studioContinuation = galleryPanel === "studio" && isStudioId(draft);
  const catalogRequest = readSearchCatalog();
  const waitForCatalog = galleryPanel && !["phone", "studio", "account"].includes(galleryPanel);
  // The room and panels without product content can render while the catalog streams.
  const [galleryProducts, studioDraftOwner] = await Promise.all([
    waitForCatalog ? catalogRequest : [],
    studioContinuation ? getStudioDraftOwner() : null,
  ]);
  const publicProduct = galleryPanel === "product" && !initialLocation.archive
    ? galleryProducts?.find((item) => item.slug === initialLocation.product && isPublicGalleryProduct(item))
    : undefined;
  const siteOrigin = getSiteOrigin();
  const productUrl = publicProduct && siteOrigin + publicProductPath(publicProduct.slug);
  const organization = {
    "@type": "Organization",
    "@id": siteOrigin + "/#ornova",
    name: "Ornova by Yas",
    url: siteOrigin,
    description: "طراحی دیجیتال و قابل ساخت جواهرات نقره برای خاطره‌ها و نشانه‌های شخصی.",
  };

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      organization,
      ...(!galleryPanel ? [{
        "@type": "WebSite",
        "@id": siteOrigin + "/#website",
        name: "اُرنوا",
        alternateName: "Ornova by Yas",
        url: siteOrigin + "/",
        inLanguage: "fa",
        publisher: { "@id": organization["@id"] },
      }] : []),
      ...(publicProduct && productUrl ? [{
        name: publicProduct.name,
        description: publicProduct.description,
        url: productUrl,
        image: new URL(publicProduct.image, siteOrigin).href,
        ...(publicProduct.displayPriceRial ? {
          "@type": "Product",
          category: publicProduct.category,
          brand: { "@type": "Brand", name: "Ornova by Yas" },
          offers: {
            "@type": "Offer",
            url: productUrl,
            price: publicProduct.displayPriceRial,
            priceCurrency: "IRR",
          },
        } : { "@type": "ItemPage", inLanguage: "fa" }),
      }] : []),
    ],
  };
  const accountEntryForm = initialGuestAccount
    ? <MagicLinkForm compact interactive={false} initialMode={getAccountAuthMode(initialLocation.auth)} initialError={getAuthCallbackErrorMessage(initialLocation.error ?? null)} />
    : undefined;

  return <>
    {!galleryPanel && <h1 className="sr-only">{galleryTitle}</h1>}
    <OrnovaHome imageMode={getStudioImageMode()} galleryProducts={galleryProducts ?? []} catalogUnavailable={galleryProducts === null} catalogRequest={waitForCatalog ? undefined : catalogRequest} studioDraftOwner={studioDraftOwner} initialLocation={initialLocation} accountEntryForm={accountEntryForm} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
  </>;
}
