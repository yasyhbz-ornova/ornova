"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { WorkshopBookPage } from "@/components/ornova/GalleryAccountPanel";
import type { GuideChapter } from "@/components/ornova/GalleryGuidePanel";
import type { StudioInquiryMode } from "@/components/studio/DesignStudio";
import { GalleryShowcaseConcept, type GalleryTrayWork } from "./GalleryShowcaseConcept";
import { GalleryPublicImage } from "./GalleryTray";
import { OrnovaSymbol } from "./OrnovaBrandMark";
import { GalleryPhoneNotebook } from "./GalleryPhoneNotebook";
import { findGalleryShowcasePhoto, galleryRoomSamples, galleryRoomSamplesByCategory, showcaseEntryTrayImage, trayVisibleShowcaseEntries, type GalleryShowcasePhoto } from "@/lib/constants/gallery-room-samples";
import { galleryMagazineThumbnail, galleryTrayWorkImage } from "@/lib/constants/gallery-tray-cutouts";
import { isPublicGalleryProduct } from "@/lib/catalog/gallery-product-link";
import { findGalleryProduct } from "@/lib/catalog/gallery-product-link";
import { buildMagazineIndex, emptyMagazineFilters, findMagazineWorks, type MagazineFilters } from "@/lib/catalog/magazine-index";
import { catalogCategories, catalogFamilies, type CatalogCategoryId } from "@/lib/constants/catalog";
import { galleryRoomStands } from "@/lib/constants/gallery-room";
import { galleryCollections } from "@/lib/constants/collections";
import type { Product } from "@/lib/constants/products";
import { REQUEST_LINE_ID_PATTERN } from "@/lib/commerce/request-basket";
import { getAccountAuthMode, getAuthCallbackErrorMessage } from "@/lib/auth/inputs";
import { formatRialAsToman } from "@/lib/commerce/quote-money";
import { isStudioId } from "@/lib/studio/conversation";
import { aboutOrnova } from "@/lib/seo/reading-content";
import styles from "./VirtualGallery.module.css";

function LoadingLeaf() { return <p role="status" className={styles.intro}>در حال بازکردن صفحه…</p>; }
function LoadingInteractiveLeaf({ title }: { title: string }) {
  return <>
    <p role="status" className={`${styles.intro} ${styles.scriptPending}`}>در حال بازکردن صفحه…</p>
    <div className={styles.scriptUnavailable}>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.intro}>برای استفاده از این صفحه، جاوااسکریپت مرورگر را فعال کن.</p>
    </div>
  </>;
}
const InquiryForm = dynamic(() => import("@/components/commerce/InquiryForm").then((mod) => mod.InquiryForm), { loading: LoadingLeaf });
const RingDesignBuilder = dynamic(() => import("@/components/commerce/RingDesignBuilder").then((mod) => mod.RingDesignBuilder), { loading: () => <LoadingInteractiveLeaf title="فرمِ یک خاطره را پیدا کن." /> });
const RequestBasketView = dynamic(() => import("@/components/commerce/RequestBasketView").then((mod) => mod.RequestBasketView), { loading: LoadingLeaf });
const GalleryCashierReceipts = dynamic(() => import("@/components/commerce/GalleryCashierReceipts").then((mod) => mod.GalleryCashierReceipts), { loading: LoadingLeaf });
const GalleryAccountPanel = dynamic(() => import("@/components/ornova/GalleryAccountPanel").then((mod) => mod.GalleryAccountPanel));
const GalleryGuidePanel = dynamic(() => import("@/components/ornova/GalleryGuidePanel").then((mod) => mod.GalleryGuidePanel), { loading: LoadingLeaf });
const GalleryLibraryPanel = dynamic(() => import("@/components/ornova/GalleryLibraryPanel").then((mod) => mod.GalleryLibraryPanel), { loading: () => <LoadingInteractiveLeaf title="گالری من" /> });
const DesignStudio = dynamic(() => import("@/components/studio/DesignStudio").then((mod) => mod.DesignStudio), { loading: LoadingLeaf });

const number = new Intl.NumberFormat("fa-IR");
type GalleryPanel = "magazine" | "phone" | "contact" | "studio" | "about" | "account" | "library" | "basket" | "ring-builder" | "size-guide" | "guide";
type Chapter = { kind: "category" | "collection"; id: string };
type Drawer = Chapter | { kind: GalleryPanel };
export type GalleryLocation = { panel?: string; category?: string; position?: string; collection?: string; month?: string; product?: string; archive?: string; from?: string; view?: string; receipt?: string; auth?: string; error?: string; complete?: string; initialGuestAccount?: boolean };
type TraySelection = GalleryTrayWork & {
  origin?: { drawer: Drawer; backLabel: string; focusId?: string; month?: string; previous: TraySelection | null };
};
const galleryPanelEvent = "ornova-gallery-panel-change";
const magazineHref = "/?galleryPanel=magazine";
const magazineBookmarkCategories = new Set<string>(galleryRoomStands.map(({ categoryId }) => categoryId));
const magazinePageLinks = [
  { panel: "about", label: "دربارهٔ اُرنوا" },
  { panel: "guide", label: "دفتر راهنما" },
  { panel: "phone", label: "دفترچهٔ تلفن" },
  { panel: "account", label: "حساب من" },
  { panel: "library", label: "دفتر طرح‌های شخصی" },
  { panel: "basket", label: "صندوق درخواست" },
  { panel: "studio", label: "کارگاه طراحی" },
  { panel: "ring-builder", label: "طراحی انگشتر" },
  { panel: "size-guide", label: "راهنمای سایز انگشتر" },
] as const satisfies readonly { panel: GalleryPanel; label: string }[];

function magazinePageOrigin(location?: GalleryLocation) {
  if (location?.from !== "magazine") return null;
  return magazinePageLinks.find(({ panel }) => panel === location.panel)?.panel ?? null;
}

function magazinePageLinkId(panel: GalleryPanel) { return `gallery-magazine-page-${panel}`; }

function cashierHref(receipts: boolean, id: string | undefined, fromMagazine: boolean) {
  const params = new URLSearchParams({ galleryPanel: "basket" });
  if (fromMagazine) params.set("from", "magazine");
  if (receipts) {
    params.set("view", "receipts");
    if (id) params.set("receipt", id);
  }
  return `/?${params}`;
}

function chapterHref(kind: Chapter["kind"], id: string, month?: string) {
  return `${magazineHref}&${kind}=${encodeURIComponent(id)}${month ? `&month=${encodeURIComponent(month)}` : ""}`;
}

function setGalleryHref(href: string, mode: "pushState" | "replaceState") {
  window.history[mode](window.history.state, "", href);
  window.dispatchEvent(new Event(galleryPanelEvent));
}

function magazineChapter(location: GalleryLocation = {}) {
  if (location.panel !== "magazine" && location.panel !== "product") return null;
  const { category, collection } = location;
  if (!collection && category && catalogCategories.some(({ id }) => id === category)) return `category:${category}`;
  if (!category && collection && galleryCollections.some(({ id }) => id === collection)) return `collection:${collection}`;
  if (!category && !collection && location.panel === "product" && location.from === "magazine") return "magazine";
  return null;
}

function getMagazineChapterSnapshot() {
  return magazineChapter(readGalleryLocation());
}

function readGalleryLocation(): GalleryLocation {
  const params = new URLSearchParams(window.location.search);
  const read = (key: string) => {
    const values = params.getAll(key);
    return values.length === 1 ? values[0] : undefined;
  };
  return { panel: read("galleryPanel"), category: read("category"), collection: read("collection"), month: read("month"), product: read("product"), archive: read("archive"), from: read("from") };
}

function getMagazinePageOriginSnapshot() { return magazinePageOrigin(readGalleryLocation()); }

function magazineDrawer(chapter: string | null): Chapter | null {
  if (!chapter) return null;
  const [kind, id] = chapter.split(":");
  return kind === "category" || kind === "collection" ? { kind, id } : null;
}

function trayHref(work: { product: string } | { archive: string }, drawer: Drawer | null, month?: string) {
  const params = new URLSearchParams({ galleryPanel: "product", ...work });
  if (drawer?.kind === "category" || drawer?.kind === "collection") {
    params.set(drawer.kind, drawer.id);
    if (month) params.set("month", month);
  } else if (drawer?.kind === "magazine") params.set("from", "magazine");
  return `/?${params}`;
}

function publicTrayHref(work: GalleryTrayWork, drawer: Drawer | null, month?: string) {
  if (drawer && drawer.kind !== "category" && drawer.kind !== "collection" && drawer.kind !== "magazine") return undefined;
  return trayHref("product" in work ? { product: work.product.slug } : { archive: work.photo.number }, drawer, month);
}

const subscribeToObserverSupport = () => () => {};
const browserCanObserve = () => typeof IntersectionObserver !== "undefined";
const serverCanObserve = () => true;

function MagazineContinuation({ works, renderWork }: {
  works: ReturnType<typeof buildMagazineIndex>;
  renderWork(work: ReturnType<typeof buildMagazineIndex>[number]): React.ReactNode;
}) {
  const pageSize = 8;
  const [limit, setLimit] = useState(pageSize);
  const more = useRef<HTMLDivElement>(null);
  const canObserve = useSyncExternalStore(subscribeToObserverSupport, browserCanObserve, serverCanObserve);
  const count = works.length;
  const loadMore = useCallback(() => setLimit((current) => Math.min(current + pageSize, count)), [count]);

  useEffect(() => {
    if (limit >= count || !more.current || !canObserve) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) loadMore();
    }, { rootMargin: "0px 0px 100px" });
    observer.observe(more.current);
    return () => observer.disconnect();
  }, [canObserve, count, limit, loadMore]);

  if (!count) return null;
  return <section className={styles.indexSection} aria-labelledby="gallery-other-works">
    <h2 id="gallery-other-works">آثار دسته‌های دیگر</h2>
    <ul className={styles.indexWorks}>{works.slice(0, canObserve ? limit : count).map(renderWork)}</ul>
    {canObserve && limit < count && <div ref={more} className="h-px" data-magazine-more aria-hidden="true" />}
  </section>;
}

function GalleryIndexWork({ id, name, image, href, caption, archiveNumber, onOpen }: { id: string; name: string; image: string; href: string; caption?: string; archiveNumber?: string; onOpen(): void }) {
  return <li>
    <Link id={id} href={href} prefetch={false} className={styles.indexWork} data-archive-photo={archiveNumber} aria-label={`نمایش ${name}${caption ? `، ${caption}` : ""} روی سینی`} onNavigate={(event) => { event.preventDefault(); onOpen(); }}>
      <span className={styles.indexWorkImage}><GalleryPublicImage src={galleryMagazineThumbnail(image)} alt="" fill sizes="66px" unoptimized /></span>
      <span>{caption && <small className={styles.indexWorkCaption}>{caption}</small>}{name}</span>
    </Link>
  </li>;
}
function subscribeToGalleryPanel(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(galleryPanelEvent, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(galleryPanelEvent, onChange);
  };
}

function getGalleryPanelSnapshot(): GalleryPanel | null {
  const params = new URLSearchParams(window.location.search);
  const panel = params.get("galleryPanel");
  if (panel === "contact" && !params.has("product") && !params.has("from") && !params.has("archive")) return "phone";
  return panel === "phone" || panel === "contact" || panel === "basket" || panel === "studio" || panel === "account" || panel === "library" || panel === "magazine" || panel === "about" || panel === "ring-builder" || panel === "size-guide" || panel === "guide" ? panel : null;
}
function getGalleryGuideChapterSnapshot(): GuideChapter {
  const params = new URLSearchParams(window.location.search);
  const chapter = params.get("chapter");
  return params.get("galleryPanel") === "guide" && (chapter === "faq" || chapter === "silver-care" || chapter === "silver-properties") ? chapter : "overview";
}
function trayKey(location: GalleryLocation = {}): string | null {
  if (location.panel !== "product") return null;
  if (location.product && !location.archive) return `product:${location.product}`;
  if (location.archive && !location.product) return `archive:${location.archive}`;
  return null;
}
function getGalleryTraySnapshot() { return trayKey(readGalleryLocation()); }
function getGalleryMonthSnapshot() { return readGalleryLocation().month ?? null; }
function getGalleryStudioDraftSnapshot(): string | null {
  const params = new URLSearchParams(window.location.search);
  const draft = params.get("draft");
  return params.get("galleryPanel") === "studio" && isStudioId(draft) ? draft : null;
}
function getWorkshopBookSnapshot(): WorkshopBookPage | null {
  const params = new URLSearchParams(window.location.search);
  if (params.get("galleryPanel") !== "studio") return null;
  const page = params.get("customerPage");
  if (page === "profile" || page === "orders" || page === "idea") return page;
  return isStudioId(params.get("draft")) ? "idea" : null;
}
function getGalleryCompletionSnapshot() { return new URLSearchParams(window.location.search).get("complete") === "1"; }
function getCheckoutArchiveSnapshot() {
  const params = new URLSearchParams(window.location.search);
  return params.get("galleryPanel") === "account" && params.get("complete") === "1" ? params.get("archive") : null;
}
function getCashierViewSnapshot() {
  const params = new URLSearchParams(window.location.search);
  return params.get("galleryPanel") === "basket" && params.get("view") === "receipts" ? params.get("receipt") ?? "" : null;
}
function getGalleryAuthErrorSnapshot() {
  const params = new URLSearchParams(window.location.search);
  const panel = params.get("galleryPanel");
  return panel === "account" || panel === "studio" ? getAuthCallbackErrorMessage(params.get("error")) : null;
}
function getGalleryAuthModeSnapshot() {
  return getAccountAuthMode(new URLSearchParams(window.location.search).get("auth"));
}
function getGallerySignOutFailureSnapshot() {
  const params = new URLSearchParams(window.location.search);
  return params.get("galleryPanel") === "account" && params.get("signout") === "failed";
}
function getGalleryContactSnapshot(): string | null {
  const params = new URLSearchParams(window.location.search);
  if (params.get("galleryPanel") !== "contact") return null;
  const context = {
    productSlug: params.get("product") ?? undefined,
    archivePhoto: params.get("archive") ?? undefined,
    selection: params.get("selection") ?? undefined,
    sourceContext: params.get("from") === "custom-design" || params.get("from") === "ring-builder" ? params.get("from") : undefined,
    requestBasketContext: params.get("from") === "request-basket",
    studioReview: params.get("from") === "workshop-review",
    intent: params.get("intent") === "price" || params.get("intent") === "question" ? params.get("intent") : undefined,
    withoutDraft: params.get("withoutDraft") === "1",
  };
  return JSON.stringify(context);
}

export function VirtualGallery({ imageMode, galleryProducts, catalogUnavailable: initialCatalogUnavailable = false, catalogRequest, studioDraftOwner = null, initialLocation, accountEntryForm }: { imageMode: "offline" | "preview"; galleryProducts: Product[]; catalogUnavailable?: boolean; catalogRequest?: Promise<Product[] | null>; studioDraftOwner?: string | null; initialLocation?: GalleryLocation; accountEntryForm?: ReactNode }) {
  const [streamedCatalog, setStreamedCatalog] = useState<{ request: Promise<Product[] | null>; data: Product[] | null }>();
  const completedCatalog = streamedCatalog?.request === catalogRequest ? streamedCatalog?.data : undefined;
  const products = completedCatalog ?? galleryProducts;
  const catalogPending = Boolean(catalogRequest && completedCatalog === undefined);
  const catalogUnavailable = initialCatalogUnavailable || completedCatalog === null;

  useEffect(() => {
    if (!catalogRequest) return;
    let active = true;
    const showCatalog = (data: Product[] | null) => {
      if (active) setStreamedCatalog({ request: catalogRequest, data });
    };
    void catalogRequest.then(showCatalog, () => showCatalog(null));
    return () => { active = false; };
  }, [catalogRequest]);

  const drawerRef = useRef<HTMLElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const returnDrawerFocusId = useRef<string | undefined>(undefined);
  const magazinePageInHistory = useRef<GalleryPanel | null>(null);
  const [sizeGuideFromBuilder, setSizeGuideFromBuilder] = useState(false);
  const initialPanel = initialLocation?.panel;
  const returnPanel = useSyncExternalStore(subscribeToGalleryPanel, getGalleryPanelSnapshot, () =>
    initialPanel === "magazine" || initialPanel === "phone" || initialPanel === "basket" || initialPanel === "account"
      ? initialPanel
      : magazinePageOrigin(initialLocation));
  const sourceMagazinePage = useSyncExternalStore(subscribeToGalleryPanel, getMagazinePageOriginSnapshot, () => magazinePageOrigin(initialLocation));
  const chapter = useSyncExternalStore(subscribeToGalleryPanel, getMagazineChapterSnapshot, () => magazineChapter(initialLocation));
  const linkedTrayKey = useSyncExternalStore(subscribeToGalleryPanel, getGalleryTraySnapshot, () => trayKey(initialLocation));
  const linkedMonth = useSyncExternalStore(subscribeToGalleryPanel, getGalleryMonthSnapshot, () => initialLocation?.month ?? null);
  const studioDraftId = useSyncExternalStore(subscribeToGalleryPanel, getGalleryStudioDraftSnapshot, () => null);
  const workshopBookPage = useSyncExternalStore(subscribeToGalleryPanel, getWorkshopBookSnapshot, () => null);
  const accountCompletionMode = useSyncExternalStore(subscribeToGalleryPanel, getGalleryCompletionSnapshot, () => initialPanel === "account" && initialLocation?.complete === "1");
  const checkoutArchive = useSyncExternalStore(subscribeToGalleryPanel, getCheckoutArchiveSnapshot, () =>
    initialPanel === "account" && initialLocation?.complete === "1" ? initialLocation.archive ?? null : null);
  const receiptSelection = useSyncExternalStore(subscribeToGalleryPanel, getCashierViewSnapshot, () =>
    initialPanel === "basket" && initialLocation?.view === "receipts" ? initialLocation.receipt ?? "" : null);
  const accountInitialError = useSyncExternalStore(subscribeToGalleryPanel, getGalleryAuthErrorSnapshot, () =>
    initialPanel === "account" ? getAuthCallbackErrorMessage(initialLocation?.error ?? null) : null);
  const accountInitialMode = useSyncExternalStore(subscribeToGalleryPanel, getGalleryAuthModeSnapshot, () => getAccountAuthMode(initialLocation?.auth));
  const accountSignOutFailed = useSyncExternalStore(subscribeToGalleryPanel, getGallerySignOutFailureSnapshot, () => false);
  const guideChapter = useSyncExternalStore(subscribeToGalleryPanel, getGalleryGuideChapterSnapshot, (): GuideChapter => "overview");
  const contactContextSnapshot = useSyncExternalStore(subscribeToGalleryPanel, getGalleryContactSnapshot, () => null);
  const [drawerState, setDrawer] = useState<Drawer | null>(null);
  const [productTray, setProductTray] = useState<TraySelection | null>(null);
  const [studioContact, setStudioContact] = useState<{ mode: StudioInquiryMode; studioDraftId: string | null } | null>(null);
  const [accountReturnDestination, setAccountReturnDestination] = useState<string | undefined>();
  const [magazineFilters, setMagazineFilters] = useState<MagazineFilters>(emptyMagazineFilters);
  const [moreCategoriesOpen, setMoreCategoriesOpen] = useState(false);
  const [morePagesOpen, setMorePagesOpen] = useState(false);
  const [magazineSearchOpen, setMagazineSearchOpen] = useState(false);
  const magazineSearchInput = useRef<HTMLInputElement>(null);
  const checkoutPhoto = checkoutArchive ? galleryRoomSamples.find((photo) => photo.number === checkoutArchive && photo.trayImage) : undefined;
  const checkoutLoginPath = `/?galleryPanel=account&complete=1${checkoutPhoto ? `&archive=${checkoutPhoto.number}` : ""}`;
  const contactContext = useMemo(() => {
    if (!contactContextSnapshot) return null;
    try {
      const value: unknown = JSON.parse(contactContextSnapshot);
      return value && typeof value === "object" ? value as { productSlug?: string; archivePhoto?: string; selection?: string; sourceContext?: "custom-design" | "ring-builder"; requestBasketContext: boolean; studioReview: boolean; intent?: "price" | "question"; withoutDraft: boolean } : null;
    } catch { return null; }
  }, [contactContextSnapshot]);
  const contactSourceContext = studioContact?.mode === "transferred" ? "custom-design" : contactContext?.sourceContext;
  const contactProduct = useMemo(() => products.find((item) => item.slug === contactContext?.productSlug
    && item.publicationStatus === "published" && item.galleryPlacementVerified && item.standImage) ?? null, [contactContext?.productSlug, products]);
  const archiveOrder = contactContext?.archivePhoto === undefined ? null : galleryRoomSamples.find((photo) => photo.number === contactContext.archivePhoto && photo.trayImage) ?? null;
  const invalidArchiveOrder = contactContext?.archivePhoto !== undefined && !archiveOrder;
  const contactProductSelectionKey = contactProduct && contactContext?.selection !== undefined
    ? contactContext.selection === contactProduct.slug || REQUEST_LINE_ID_PATTERN.test(contactContext.selection) ? contactContext.selection : "invalid-selection"
    : undefined;
  const contactLoginNextPath = useMemo(() => {
    const params = new URLSearchParams();
    if (contactProduct) params.set("product", contactProduct.slug);
    if (archiveOrder) params.set("archive", archiveOrder.number);
    if (contactProductSelectionKey) params.set("selection", contactProductSelectionKey);
    if (contactSourceContext) params.set("from", contactSourceContext);
    else if (contactContext?.requestBasketContext) params.set("from", "request-basket");
    else if (studioContact?.mode === "review-existing" || contactContext?.studioReview) params.set("from", "workshop-review");
    if (contactProduct && contactContext?.intent) params.set("intent", contactContext.intent);
    if (contactContext?.sourceContext === "ring-builder" && contactContext.withoutDraft) params.set("withoutDraft", "1");
    return `/?galleryPanel=contact${params.size ? `&${params.toString()}` : ""}`;
  }, [archiveOrder, contactContext, contactProduct, contactProductSelectionKey, contactSourceContext, studioContact?.mode]);
  const linkedTray = useMemo<TraySelection | null>(() => {
    if (!linkedTrayKey) return null;
    const key = linkedTrayKey.slice(linkedTrayKey.indexOf(":") + 1);
    const product = linkedTrayKey.startsWith("product:") && products.find((item) => item.slug === key && isPublicGalleryProduct(item));
    const photo = linkedTrayKey.startsWith("archive:") && galleryRoomSamples.find((item) => item.number === key);
    if (!product && !photo) return null;
    if (photo && !findGalleryShowcasePhoto(trayVisibleShowcaseEntries(products), photo)) return null;
    const back = chapter === "magazine" ? { kind: "magazine" as const } : magazineDrawer(chapter);
    const month = back?.kind === "collection" && galleryCollections.find((item) => item.id === back.id)?.birthMonths?.some(({ id }) => id === linkedMonth) ? linkedMonth ?? undefined : undefined;
    const origin = back ? { drawer: back, backLabel: back.kind === "collection" ? "بازگشت به دفتر" : "بازگشت به صفحهٔ مجله", month, previous: null } : undefined;
    return product ? { product, origin } : photo ? { photo, origin } : null;
  }, [chapter, linkedMonth, linkedTrayKey, products]);
  const drawer = useMemo<Drawer | null>(() => {
    if (drawerState) return drawerState;
    if (returnPanel === "magazine") return magazineDrawer(chapter) ?? { kind: "magazine" };
    return returnPanel ? { kind: returnPanel } : null;
  }, [chapter, drawerState, returnPanel]);
  const openedFromMagazine = drawer?.kind === sourceMagazinePage ? sourceMagazinePage : null;
  const tray = productTray ?? linkedTray;
  const [subtypeId, setSubtypeId] = useState<string | null>(null);
  const category = drawer?.kind === "category" ? catalogCategories.find((item) => item.id === drawer.id) : null;
  const activeCollection = drawer?.kind === "collection" ? galleryCollections.find((item) => item.id === drawer.id) : undefined;
  const needsMagazineIndex = drawer?.kind === "magazine" || drawer?.kind === "category" || Boolean(activeCollection?.flowerMonths);
  const magazineIndex = useMemo(() => needsMagazineIndex ? buildMagazineIndex(products) : [], [needsMagazineIndex, products]);
  const searchingMagazine = Boolean(magazineFilters.query.trim() || magazineFilters.category || magazineFilters.collection);
  const magazineWorks = useMemo(() => searchingMagazine ? findMagazineWorks(magazineIndex, magazineFilters) : [], [magazineIndex, magazineFilters, searchingMagazine]);
  const categoryProducts = useMemo(() => products.filter((product) => product.categoryId === category?.id && isPublicGalleryProduct(product)), [category?.id, products]);
  const availableTypes = category?.types.filter((type) => categoryProducts.some((product) => product.subtypeId === type.id)) ?? [];
  const filteredProducts = subtypeId ? categoryProducts.filter((product) => product.subtypeId === subtypeId) : categoryProducts;
  const archiveWorks = category && !subtypeId ? (galleryRoomSamplesByCategory[category.id] ?? []).flatMap((photo) =>
    photo.trayImage && !findGalleryProduct(products, photo) ? [{ photo, image: galleryTrayWorkImage(photo.trayImage) }] : [],
  ) : [];
  const chapterStandImage = filteredProducts[0]?.standImage;
  const chapterImage = chapterStandImage ? galleryTrayWorkImage(chapterStandImage) : archiveWorks[0]?.image;

  const clearGalleryReturnState = useCallback(() => {
    const url = new URL(window.location.href);
    const activePanel = url.searchParams.get("galleryPanel");
    if (!getGalleryPanelSnapshot() && activePanel !== "product") return;
    url.searchParams.delete("galleryPanel");
    if (activePanel === "product") for (const key of ["product", "archive", "category", "collection", "month", "from"]) url.searchParams.delete(key);
    if (activePanel === "account") for (const key of ["auth", "complete", "archive", "next", "error", "signout"]) url.searchParams.delete(key);
    if (activePanel === "basket") for (const key of ["view", "receipt"]) url.searchParams.delete(key);
    if (activePanel === "contact") for (const key of ["draftTransfer", "product", "archive", "selection", "from", "intent", "withoutDraft"]) url.searchParams.delete(key);
    if (activePanel === "studio") for (const key of ["auth", "draft", "customerPage", "error"]) url.searchParams.delete(key);
    if (activePanel === "guide") url.searchParams.delete("chapter");
    if (activePanel === "magazine") for (const key of ["category", "collection", "month"]) url.searchParams.delete(key);
    if (getMagazinePageOriginSnapshot()) url.searchParams.delete("from");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    window.dispatchEvent(new Event(galleryPanelEvent));
  }, []);

  const closeDrawer = useCallback(() => {
    const href = productTray && publicTrayHref(productTray, productTray.origin?.drawer ?? null, productTray.origin?.month);
    if (href) setGalleryHref(href, "replaceState");
    else clearGalleryReturnState();
    setDrawer(null);
    setStudioContact(null);
    setAccountReturnDestination(undefined);
    const trigger = returnFocusRef.current;
    window.requestAnimationFrame(() => trigger?.focus({ preventScroll: true }));
  }, [clearGalleryReturnState, productTray]);

  const returnToMagazine = useCallback((from: Chapter) => {
    returnDrawerFocusId.current = `gallery-magazine-${from.kind}-${from.id}`;
    if (from.kind === "category" && !magazineBookmarkCategories.has(from.id)) setMoreCategoriesOpen(true);
    setSubtypeId(null);
    setDrawer(null);
    setGalleryHref(magazineHref, "replaceState");
  }, []);

  const focusLoadedDrawerHeading = useCallback((heading: HTMLHeadingElement | null) => {
    // The drawer can receive initial focus while its content is still loading.
    if (heading && document.activeElement === drawerRef.current) heading.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!drawer) return;
    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusFrame = window.requestAnimationFrame(() => {
      const focusId = returnDrawerFocusId.current;
      returnDrawerFocusId.current = undefined;
      const origin = focusId ? document.getElementById(focusId) : null;
      const returnTarget = origin && drawerRef.current?.contains(origin) ? origin : null;
      if (returnTarget) {
        returnTarget.focus({ preventScroll: true });
        returnTarget.scrollIntoView({ block: "nearest" });
      } else {
        const active = document.activeElement;
        const surface = drawerRef.current;
        // A visitor can reach a native link or disclosure before the drawer hydrates.
        if (active && active !== surface && surface?.contains(active) && !active.closest(`.${styles.drawerTop}`)) return;
        const review = drawer.kind === "studio" && studioContact ? drawerRef.current?.querySelector<HTMLElement>("[data-studio-review]") : null;
        const heading = review ?? document.getElementById("gallery-drawer-title");
        (heading ?? drawerRef.current)?.focus({ preventScroll: true });
        review?.scrollIntoView({ block: "center" });
      }
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (drawer.kind === "collection" || drawer.kind === "category") {
          returnToMagazine(drawer);
          return;
        }
        closeDrawer();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = [...(drawerRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), summary, input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? [])]
        .filter((element) => !element.closest('[hidden], [inert], [aria-hidden="true"]') && element.getClientRects().length > 0);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !focusable.includes(document.activeElement as HTMLElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = priorOverflow; window.cancelAnimationFrame(focusFrame); window.removeEventListener("keydown", onKeyDown); };
  }, [closeDrawer, drawer, returnToMagazine, studioContact]);

  useEffect(() => {
    const clearLocalDrawer = () => {
      setDrawer(null);
      setProductTray(null);
      setSubtypeId(null);
      setStudioContact(null);
      const location = readGalleryLocation();
      if (window.location.pathname !== "/") return;
      if (location.panel === "magazine" && magazinePageInHistory.current) {
        returnDrawerFocusId.current = magazinePageLinkId(magazinePageInHistory.current);
        setMorePagesOpen(true);
        return;
      }
      if (location.panel) return;
      const trigger = returnFocusRef.current;
      window.requestAnimationFrame(() => {
        if (trigger?.isConnected && !drawerRef.current && document.activeElement === document.body) {
          trigger.focus({ preventScroll: true });
        }
      });
    };
    window.addEventListener("popstate", clearLocalDrawer);
    return () => window.removeEventListener("popstate", clearLocalDrawer);
  }, []);

  useEffect(() => {
    if (linkedTrayKey && !linkedTray) clearGalleryReturnState();
  }, [clearGalleryReturnState, linkedTray, linkedTrayKey]);

  useEffect(() => {
    if (drawer) drawerRef.current?.scrollTo(0, 0);
  }, [drawer]);

  function openDrawer(next: Drawer) {
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement && activeElement !== document.body && !activeElement.closest('[role="dialog"]')) {
      returnFocusRef.current = activeElement;
    }
    clearGalleryReturnState();
    setStudioContact(null);
    setDrawer(next);
  }
  function openStudioInquiry(mode: StudioInquiryMode) {
    clearGalleryReturnState();
    setStudioContact({ mode, studioDraftId });
    setDrawer({ kind: "contact" });
  }
  function openProductOnTray(product: Product, backLabel: string, focusId?: string, month?: string) {
    if (!drawer || !isPublicGalleryProduct(product)) return;
    openWorkOnTray({ product }, backLabel, focusId, month);
  }
  function openWorkOnTray(work: GalleryTrayWork, backLabel: string, focusId?: string, month?: string) {
    if (!drawer) return;
    const href = publicTrayHref(work, drawer, month);
    if (href) setGalleryHref(href, "replaceState");
    else clearGalleryReturnState();
    setProductTray({ ...work, origin: { drawer, backLabel, focusId, month, previous: tray } });
    setDrawer(null);
  }
  function closeProductTray() {
    clearGalleryReturnState();
    const origin = tray?.origin;
    setProductTray(origin?.previous ?? null);
    if (origin) {
      restoreDrawer(origin.drawer, origin.focusId, origin.month);
    }
  }
  function openGalleryPanel(href: string) {
    if (href === "/?galleryPanel=basket" && !drawer && productTray?.origin?.drawer.kind === "basket") {
      closeProductTray();
      return;
    }
    if (linkedTray && !productTray) setProductTray(linkedTray);
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    window.history.pushState(window.history.state, "", href);
    window.dispatchEvent(new Event(galleryPanelEvent));
  }
  function openChapter(href: string) {
    setSubtypeId(null);
    setDrawer(null);
    setGalleryHref(href, "pushState");
  }
  function openMagazinePage(panel: GalleryPanel, href: string) {
    magazinePageInHistory.current = panel;
    setSizeGuideFromBuilder(false);
    setStudioContact(null);
    setDrawer(null);
    setGalleryHref(href, "pushState");
  }
  function restoreDrawer(next: Drawer, focusId?: string, month?: string) {
    returnDrawerFocusId.current = focusId;
    setDrawer(next);
    if (next.kind === "category" || next.kind === "collection") setGalleryHref(chapterHref(next.kind, next.id, month), "replaceState");
    if (next.kind === "magazine") setGalleryHref(magazineHref, "replaceState");
  }
  function openGalleryPhoto(photo: GalleryShowcasePhoto, focusId: string, backLabel: string, month?: string) {
    if (!findGalleryShowcasePhoto(trayVisibleShowcaseEntries(products), photo)) return;
    openWorkOnTray({ photo }, backLabel, focusId, month);
  }
  function openLibraryAccount() { setAccountReturnDestination("/?galleryPanel=library"); openDrawer({ kind: "account" }); }
  function continueCheckout() {
    setDrawer({ kind: "account" });
    window.history.pushState(window.history.state, "", "/?galleryPanel=account&complete=1");
    window.dispatchEvent(new Event(galleryPanelEvent));
  }
  function reviewCheckout() {
    if (checkoutArchive !== null && !checkoutPhoto) return;
    const target = checkoutPhoto ? `archive=${checkoutPhoto.number}` : "from=request-basket";
    setDrawer({ kind: "contact" });
    window.history.pushState(window.history.state, "", `/?galleryPanel=contact&${target}`);
    window.dispatchEvent(new Event(galleryPanelEvent));
  }
  function showCashier(receipts = false, id?: string) {
    const fromMagazine = openedFromMagazine === "basket";
    setDrawer({ kind: "basket" });
    setGalleryHref(cashierHref(receipts, id, fromMagazine), fromMagazine ? "replaceState" : "pushState");
  }
  function selectCashierReceipt(id?: string) {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("receipt", id);
    else url.searchParams.delete("receipt");
    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new Event(galleryPanelEvent));
  }
  function openRingBuilderProduct() {
    const product = products.find((item) => item.slug === "lajvard-shab-ring" && isPublicGalleryProduct(item));
    if (product) openProductOnTray(product, "بازگشت به طراحی انگشتر", "ring-builder-sample-product");
  }
  function openRingSizeGuide() {
    setSizeGuideFromBuilder(true);
    setDrawer({ kind: "size-guide" });
  }
  function openRingBuilderContact(withoutDraft: boolean) {
    const query = withoutDraft ? "?galleryPanel=contact&from=ring-builder&withoutDraft=1" : "?galleryPanel=contact&from=ring-builder";
    window.history.pushState(window.history.state, "", `/${query}`);
    setDrawer({ kind: "contact" });
    window.dispatchEvent(new Event(galleryPanelEvent));
  }
  function returnToRingBuilder() {
    window.history.replaceState(window.history.state, "", "/?galleryPanel=ring-builder");
    window.dispatchEvent(new Event(galleryPanelEvent));
    setDrawer({ kind: "ring-builder" });
  }
  function handleDrawerBack() {
    if (drawer?.kind === "category" || drawer?.kind === "collection") { returnToMagazine(drawer); return; }
    if (drawer?.kind === "contact" && studioContact) { setDrawer({ kind: "studio" }); return; }
    if (drawer?.kind === "contact" && contactContext?.sourceContext === "ring-builder") { returnToRingBuilder(); return; }
    if (drawer?.kind === "size-guide" && sizeGuideFromBuilder) { setDrawer({ kind: "ring-builder" }); return; }
    if (openedFromMagazine) {
      if (magazinePageInHistory.current === openedFromMagazine) {
        window.history.back();
      } else {
        returnDrawerFocusId.current = magazinePageLinkId(openedFromMagazine);
        setMorePagesOpen(true);
        setDrawer(null);
        setGalleryHref(magazineHref, "replaceState");
      }
      return;
    }
    closeDrawer();
  }
  function openBasketProduct(slug: string, focusId: string) {
    const product = products.find((item) => item.slug === slug && isPublicGalleryProduct(item));
    if (product) openProductOnTray(product, "بازگشت به صندوق", focusId);
  }
  const selectedBirthMonth = activeCollection?.birthMonths?.find((month) => month.id === linkedMonth) ?? activeCollection?.birthMonths?.[0];
  const hasCollectionPhotos = Boolean(activeCollection?.birthMonths || activeCollection?.flowerMonths);
  const collectionEntries = useMemo(() => hasCollectionPhotos ? trayVisibleShowcaseEntries(products) : null, [hasCollectionPhotos, products]);
  const assignedMonthProducts = useMemo(() => new Map(products
    .filter((product) => product.birthMonthId && isPublicGalleryProduct(product))
    .map((product) => [`${product.birthMonthId}:${product.categoryId}`, product])), [products]);
  function collectionThumbnail(photo?: GalleryShowcasePhoto) {
    const position = collectionEntries && photo && findGalleryShowcasePhoto(collectionEntries, photo);
    const entry = position && collectionEntries?.[position.categoryId]?.[position.index];
    return entry ? showcaseEntryTrayImage(entry) : undefined;
  }
  function monthWork(month: string, category: CatalogCategoryId, photo?: GalleryShowcasePhoto & { title: string }) {
    const product = assignedMonthProducts.get(`${month}:${category}`);
    if (product?.standImage) return { product, photo: undefined, thumbnail: galleryTrayWorkImage(product.standImage) };
    return { product: undefined, photo, thumbnail: collectionThumbnail(photo) };
  }
  const birthMonthWorks = selectedBirthMonth ? [
    { label: "دستبند زودیاک", title: selectedBirthMonth.bracelet, ...monthWork(selectedBirthMonth.id, "bracelets", selectedBirthMonth.braceletImage) },
    { label: "نیم‌ست صورت فلکی", title: selectedBirthMonth.constellation, ...monthWork(selectedBirthMonth.id, "jewelry-sets", selectedBirthMonth.constellationImage) },
    { label: "آویز گل فیبوناچی", title: selectedBirthMonth.flowerPendant, ...monthWork(selectedBirthMonth.id, "pendants", selectedBirthMonth.flowerImage) },
  ] : [];
  const flowers = activeCollection?.flowerMonths?.map((month) => ({ ...month, ...monthWork(month.id, "pendants", month.flowerImage) })) ?? [];
  const matchedFlowers = flowers.flatMap((month) => month.thumbnail && (month.product || month.photo)
    ? [{ ...month, thumbnail: month.thumbnail }] : []);
  const pendingFlowers = flowers.filter(({ thumbnail }) => !thumbnail);
  const otherFlowerPhotos = activeCollection?.flowerMonths ? findMagazineWorks(magazineIndex, { ...emptyMagazineFilters, collection: activeCollection.id }).flatMap(({ archive, image }) =>
    archive && !flowers.some(({ flowerImage }) => flowerImage?.number === archive.number) ? [{ archive, image }] : [],
  ) : [];
  const magazineChapterOpen = drawer?.kind === "category" || drawer?.kind === "collection";
  const magazineNavigation = magazineChapterOpen || drawer?.kind === "magazine";
  const trayOrigin = tray?.origin;
  const trayBack = trayOrigin?.drawer;
  const trayBackHref = trayBack?.kind === "category" || trayBack?.kind === "collection"
    ? chapterHref(trayBack.kind, trayBack.id, trayOrigin?.month)
    : trayBack?.kind === "magazine" ? magazineHref : "/";
  const categoryBookmarks = magazineNavigation && drawer ? <nav className={styles.magazineBookmarks} aria-label="نشانک‌های دسته‌های اصلی">
    {galleryRoomStands.map(({ categoryId, label }) => {
      const href = chapterHref("category", categoryId);
      return <Link key={categoryId} id={`gallery-magazine-category-${categoryId}`} href={href} prefetch={false}
        aria-current={drawer.kind === "category" && drawer.id === categoryId ? "page" : undefined}
        onNavigate={(event) => { event.preventDefault(); openChapter(href); }}>{label}</Link>;
    })}
  </nav> : null;

  const selectionHref = (work: GalleryTrayWork) => publicTrayHref(work, trayBack ?? null, trayOrigin?.month);
  const canAddressTray = Boolean(tray && selectionHref(tray));

  return <div className={`${styles.root} virtualGallery`} dir="rtl">
  <GalleryShowcaseConcept
    products={products}
    catalogPending={catalogPending}
    panelOpen={Boolean(drawer)}
    initialShelf={initialLocation?.panel === "tray" ? initialLocation : undefined}
    workPreview={tray ? {
      ...tray,
      backLabel: trayOrigin?.backLabel,
      backHref: linkedTray && !productTray ? trayBackHref : undefined,
      hrefFor: selectionHref,
      onSelect: canAddressTray ? (work) => {
        if (productTray) setProductTray({ ...work, origin: productTray.origin });
        const href = selectionHref(work);
        if (href) setGalleryHref(href, "replaceState");
      } : undefined,
      onClose: closeProductTray,
    } : undefined}
    onOpenPanel={openGalleryPanel}
  />

    {drawer && <div className={styles.overlay} data-studio-open={drawer.kind === "studio" ? "true" : "false"} data-basket-open={drawer.kind === "basket" ? "true" : undefined} data-book-open={drawer.kind === "magazine" || drawer.kind === "category" || drawer.kind === "collection" || drawer.kind === "guide" || drawer.kind === "about" || drawer.kind === "size-guide" || undefined} data-phone-open={drawer.kind === "phone" ? "true" : undefined} data-account-open={drawer.kind === "account" || undefined} role="dialog" aria-modal="true" aria-labelledby="gallery-drawer-title" aria-label={drawer.kind === "library" ? "گالری من" : drawer.kind === "ring-builder" ? "طراحی انگشتر" : undefined} onMouseDown={(event) => { if (event.target === event.currentTarget) closeDrawer(); }}>
      <aside className={styles.drawer} ref={drawerRef} tabIndex={-1}>
        <div className={styles.drawerTop}>
          {magazineNavigation || openedFromMagazine ? <>
            <Link href={openedFromMagazine ? `${magazineHref}#${magazinePageLinkId(openedFromMagazine)}` : magazineChapterOpen ? magazineHref : "/"} prefetch={false} onNavigate={(event) => { event.preventDefault(); handleDrawerBack(); }} className={styles.backButton}>{openedFromMagazine ? "بازگشت به مجله" : magazineChapterOpen ? "بازگشت به فهرست" : "بازگشت به گالری"} <span aria-hidden="true">↙</span></Link>
            <Link href="/" prefetch={false} onNavigate={(event) => { event.preventDefault(); closeDrawer(); }} className={styles.closeButton} aria-label="بستن پنل">×</Link>
          </> : <>
            <button type="button" onClick={handleDrawerBack} className={styles.backButton}>{drawer.kind === "contact" && studioContact ? "بازگشت به کارگاه" : (drawer.kind === "contact" && contactContext?.sourceContext === "ring-builder") || (drawer.kind === "size-guide" && sizeGuideFromBuilder) ? "بازگشت به طراحی انگشتر" : "بازگشت به گالری"} <span aria-hidden="true">↙</span></button>
            <button type="button" onClick={closeDrawer} className={styles.closeButton} aria-label="بستن پنل">×</button>
          </>}
        </div>
        {magazineChapterOpen && categoryBookmarks}
        {drawer.kind === "category" && category && <section className={styles.chapterSheet} aria-labelledby="gallery-drawer-title">
          <header className={`${styles.magazineCover} ${styles.chapterHeading}`}>
            <div><p className={styles.eyebrow}>{catalogFamilies.find((family) => family.id === category.family)?.label}</p><h1 id="gallery-drawer-title" tabIndex={-1} className={styles.title}>{category.label}</h1></div>
            {chapterImage && <div className={styles.magazineFeature} aria-hidden="true"><GalleryPublicImage src={chapterImage} alt="" width={220} height={120} loading="eager" unoptimized /></div>}
          </header>
          {availableTypes.length > 0 && <div className={styles.subtypes} role="group" aria-label={`گونه‌های ${category.label}`}>
            <button type="button" aria-pressed={!subtypeId} className={!subtypeId ? styles.selectedSubtype : ""} onClick={() => setSubtypeId(null)}>همهٔ گونه‌ها</button>
            {availableTypes.map((type) => <button type="button" key={type.id} aria-pressed={subtypeId === type.id} className={subtypeId === type.id ? styles.selectedSubtype : ""} onClick={() => setSubtypeId(type.id)}>{type.label}</button>)}
          </div>}
          {filteredProducts.length > 0 && <section className={styles.indexSection} aria-labelledby="gallery-orderable-title">
            <h2 id="gallery-orderable-title">آثار قابل سفارش</h2>
            <ul className={styles.indexWorks}>{filteredProducts.map((product) => {
              if (!product.standImage) return null;
              const id = `gallery-index-product-${product.slug}`;
              return <GalleryIndexWork key={id} id={id} name={product.name} caption={product.displayPriceRial ? formatRialAsToman(product.displayPriceRial) : undefined} image={galleryTrayWorkImage(product.standImage)} href={trayHref({ product: product.slug }, drawer)} onOpen={() => openProductOnTray(product, "بازگشت به صفحهٔ مجله", id)} />;
            })}</ul>
          </section>}
          {archiveWorks.length > 0 && <section className={styles.indexSection} aria-labelledby="gallery-archive-title">
            <h2 id="gallery-archive-title">آرشیو آثار</h2>
            <ul className={styles.indexWorks}>{archiveWorks.map(({ photo, image }) => {
              const id = `gallery-archive-photo-${photo.number}`;
              return <GalleryIndexWork key={id} id={id} name={photo.title} image={image} archiveNumber={photo.number} href={trayHref({ archive: photo.number }, drawer)} onOpen={() => openGalleryPhoto(photo, id, "بازگشت به آرشیو")} />;
            })}</ul>
          </section>}
          {filteredProducts.length === 0 && archiveWorks.length === 0 && <div className={styles.emptyState}>
            <p>{subtypeId ? "برای این گونه هنوز اثری منتشر نشده است." : "برای این دسته هنوز اثری آمادهٔ نمایش نیست."}</p>
            {!subtypeId && <button type="button" className={styles.primaryLink} onClick={() => openDrawer({ kind: "studio" })}>درخواست طراحی شخصی <span aria-hidden="true">←</span></button>}
          </div>}
          {!subtypeId && <MagazineContinuation key={category.id} works={magazineIndex.filter((work) => work.categoryId !== category.id)} renderWork={(work) => {
            const id = `gallery-other-work-${work.id}`;
            if (work.product) {
              const product = work.product;
              return <GalleryIndexWork key={id} id={id} name={work.name} caption={work.category} image={work.image} href={trayHref({ product: product.slug }, drawer)} onOpen={() => openProductOnTray(product, "بازگشت به صفحهٔ مجله", id)} />;
            }
            if (!work.archive) return null;
            const photo = work.archive;
            return <GalleryIndexWork key={id} id={id} name={work.name} caption={work.category} image={work.image} archiveNumber={photo.number} href={trayHref({ archive: photo.number }, drawer)} onOpen={() => openGalleryPhoto(photo, id, "بازگشت به مجله")} />;
          }} />}
        </section>}
        {drawer.kind === "basket" && <>
          <span id="gallery-drawer-title" tabIndex={-1} className="sr-only">صندوق سفارش‌ها</span>
          <nav className={styles.cashierNav} aria-label="برگه‌های صندوق"><button type="button" aria-pressed={receiptSelection === null} onClick={() => showCashier()}>انتخاب‌های فعلی</button><button type="button" aria-pressed={receiptSelection !== null} onClick={() => showCashier(true)}>رسیدها و فاکتورها</button></nav>
          <div className={styles.basketView}>{receiptSelection === null
            ? <RequestBasketView galleryMode products={products} onBrowseCatalog={() => openDrawer({ kind: "magazine" })} onContinueRequest={continueCheckout} onSelectProduct={openBasketProduct} />
            : <GalleryCashierReceipts selection={receiptSelection || undefined} onSelectReceipt={selectCashierReceipt} onOpenAccount={() => { setAccountReturnDestination(cashierHref(true, receiptSelection || undefined, openedFromMagazine === "basket")); openDrawer({ kind: "account" }); }} />}</div>
        </>}
        {drawer.kind === "magazine" && <>
          <header className={`${styles.magazineCover} ${styles.magazineContents}`}>
            <div><p className={styles.eyebrow}>مجلهٔ اُرنوا</p><h1 id="gallery-drawer-title" tabIndex={-1} className={styles.title}>فهرست آثار</h1></div>
            <div className={styles.magazineSeal}>
              <OrnovaSymbol />
              <span dir="ltr" lang="en">Ornova by Yas</span>
            </div>
          </header>
          {categoryBookmarks}
          {catalogUnavailable && <p className={styles.intro} role="status">کاتالوگ برخط موقتاً در دسترس نیست. آثار آرشیو را می‌توانید در مجله و روی سینی ببینید.</p>}
          <section className={styles.collectionIndex} aria-labelledby="magazine-collections-title">
            <h2 id="magazine-collections-title">مجموعه‌ها</h2>
            <div className={styles.magazineCollections}>{galleryCollections.map((collection) => {
              const href = chapterHref("collection", collection.id);
              const image = collection.flowerMonths ? "sculpture-work-pendants.webp" : "sculpture-work-bracelets.webp";
              return <Link id={`gallery-magazine-collection-${collection.id}`} href={href} prefetch={false} key={collection.id} onNavigate={(event) => { event.preventDefault(); openChapter(href); }}>
                <GalleryPublicImage src={`/images/ornova/gallery/review/${image}`} alt="" width={72} height={60} unoptimized />
                <span>{collection.name}</span><span aria-hidden="true">↖</span>
              </Link>;
            })}</div>
          </section>
          <details className={styles.magazineSearch} open={magazineSearchOpen} onToggle={(event) => setMagazineSearchOpen(event.currentTarget.open)}>
            <summary>جست‌وجوی آثار</summary>
            <div className={styles.magazineSearchFields}>
              <label>نام اثر<input ref={magazineSearchInput} type="search" value={magazineFilters.query} onChange={(event) => setMagazineFilters({ ...magazineFilters, query: event.target.value })} placeholder="جست‌وجو در آثار" maxLength={160} /></label>
              <label>دسته<select value={magazineFilters.category} onChange={(event) => setMagazineFilters({ ...magazineFilters, category: event.target.value })}>
                <option value="">همهٔ دسته‌ها</option>
                {catalogCategories.filter((category) => magazineIndex.some((work) => work.categoryId === category.id)).map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
              </select></label>
              <label>مجموعه<select value={magazineFilters.collection} onChange={(event) => setMagazineFilters({ ...magazineFilters, collection: event.target.value })}>
                <option value="">همهٔ مجموعه‌ها</option>
                {galleryCollections.map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
              </select></label>
            </div>
            {searchingMagazine && <div className={styles.magazineSearchResults}>
              <div><p role="status">{magazineWorks.length ? `${number.format(magazineWorks.length)} اثر پیدا شد` : "اثری با این جست‌وجو پیدا نشد."}</p><button type="button" onClick={() => { setMagazineFilters(emptyMagazineFilters); magazineSearchInput.current?.focus(); }}>پاک‌کردن فیلترها</button></div>
              {magazineWorks.length > 0 && <ul className={styles.indexWorks} aria-label="نتیجهٔ جست‌وجوی آثار">
                {magazineWorks.map(({ id, name, image, product, archive }) => {
                  const focusId = `gallery-search-work-${id}`;
                  const href = product ? trayHref({ product: product.slug }, drawer) : archive ? trayHref({ archive: archive.number }, drawer) : null;
                  if (!href) return null;
                  return <GalleryIndexWork key={id} id={focusId} name={name} image={image} href={href} onOpen={() => {
                    if (product) openProductOnTray(product, "بازگشت به نتایج", focusId);
                    else if (archive) openGalleryPhoto(archive, focusId, "بازگشت به نتایج");
                  }} />;
                })}
              </ul>}
            </div>}
          </details>
          <div className={styles.magazineQuickIndex} role="group" aria-label="صفحه‌های مجله">
          <details className={styles.magazineMore} open={moreCategoriesOpen} onToggle={(event) => setMoreCategoriesOpen(event.currentTarget.open)}>
            <summary>دسته‌های دیگر</summary>
            <div className={styles.magazineFamilies}>{catalogFamilies.map((family) => <section className={styles.magazineFamily} key={family.id} aria-labelledby={`magazine-family-${family.id}`}>
              <h2 id={`magazine-family-${family.id}`}>{family.label}</h2>
              <div className={styles.magazineLinks}>{catalogCategories.filter((item) => item.family === family.id && !magazineBookmarkCategories.has(item.id)).map((item) => {
                const href = chapterHref("category", item.id);
                return <Link id={`gallery-magazine-category-${item.id}`} href={href} prefetch={false} key={item.id} onNavigate={(event) => { event.preventDefault(); openChapter(href); }}><span>{item.label}</span><i aria-hidden="true" /><span aria-hidden="true">↖</span></Link>;
              })}</div>
            </section>)}</div>
          </details>
          <details className={styles.magazineMorePages} open={morePagesOpen} onToggle={(event) => setMorePagesOpen(event.currentTarget.open)}>
            <summary>صفحه‌های دیگر</summary>
            <div className={styles.magazineFooter}>
              <Link href="/read" prefetch={false}>راهنما و مقاله‌ها <span aria-hidden="true">↖</span></Link>
              {magazinePageLinks.map(({ panel, label }) => {
                const href = `/?galleryPanel=${panel}&from=magazine`;
                return <Link key={panel} id={magazinePageLinkId(panel)} href={href} prefetch={false}
                  onNavigate={(event) => { event.preventDefault(); openMagazinePage(panel, href); }}>
                  {label} <span aria-hidden="true">↖</span>
                </Link>;
              })}
            </div>
          </details>
          </div>
        </>}
        {drawer.kind === "collection" && (activeCollection ? <section className={styles.chapterSheet} aria-labelledby="gallery-drawer-title">
            <header className={`${styles.magazineCover} ${styles.chapterHeading}`}><div><p className={styles.eyebrow}>دفتر مجموعه‌های اُرنوا</p><h1 id="gallery-drawer-title" tabIndex={-1} className={styles.title}>{activeCollection.name}</h1><p className={styles.intro}>{activeCollection.description}</p></div></header>
            {activeCollection.birthMonths && selectedBirthMonth ? <>
              <div className={styles.birthMonthPicker} role="group" aria-label="انتخاب ماه تولد">
                {activeCollection.birthMonths.map((month) => {
                  const href = chapterHref("collection", activeCollection.id, month.id);
                  return <Link key={month.id} href={href} prefetch={false} aria-current={month.id === selectedBirthMonth.id ? "true" : undefined} onNavigate={(event) => { event.preventDefault(); setGalleryHref(href, "replaceState"); }}>{month.name}</Link>;
                })}
              </div>
              <h2 className={styles.birthMonthTitle}>{selectedBirthMonth.name}</h2>
              <div className={styles.birthMonthWorks} aria-label={`آثار ماه ${selectedBirthMonth.name}`}>
                {birthMonthWorks.map(({ label, title, photo, product, thumbnail }) => {
                  const work = product ? { product: product.slug } : photo ? { archive: photo.number } : null;
                  const id = `gallery-collection-photo-${product?.slug ?? photo?.number}`;
                  return <article className={styles.birthMonthWork} key={label}>
                  <header className={styles.birthMonthCaption}>
                    <span className={styles.collectionReferenceNumber}>{label}</span>
                    <strong>{product?.name ?? title}</strong>
                    {(!work || !thumbnail) && <p className={styles.collectionImagePending}>عکس این طرح در حال تطبیق است.</p>}
                  </header>
                  {work && thumbnail && <Link id={id} href={trayHref(work, drawer, selectedBirthMonth.id)} prefetch={false} className={styles.birthMonthPhoto} data-collection-photo={photo?.number} aria-label={`نمایش ${product?.name ?? photo?.title} روی سینی`} onNavigate={(event) => {
                    event.preventDefault();
                    if (product) openProductOnTray(product, "بازگشت به دفتر", id, selectedBirthMonth.id);
                    else if (photo) openGalleryPhoto(photo, id, "بازگشت به دفتر", selectedBirthMonth.id);
                  }}>
                    <GalleryPublicImage src={thumbnail} alt="" fill sizes="(max-width: 640px) 32vw, 220px" unoptimized />
                  </Link>}
                </article>;
                })}
              </div>
            </> : activeCollection.flowerMonths && <>
              {matchedFlowers.length > 0 && <section className={styles.indexSection} aria-labelledby="gallery-flower-matched-title">
                <h2 id="gallery-flower-matched-title">گل‌های ماه تولد</h2>
                <ul className={styles.indexWorks}>{matchedFlowers.map(({ id: monthId, name, flowerPendant, photo, product, thumbnail }) => {
                  const id = `gallery-flower-month-${monthId}`;
                  const work = product ? { product: product.slug } : photo ? { archive: photo.number } : null;
                  if (!work) return null;
                  return <GalleryIndexWork key={id} id={id} name={product?.name ?? flowerPendant} caption={name} image={thumbnail} archiveNumber={photo?.number} href={trayHref(work, drawer)} onOpen={() => {
                    if (product) openProductOnTray(product, "بازگشت به دفتر", id);
                    else if (photo) openGalleryPhoto(photo, id, "بازگشت به دفتر");
                  }} />;
                })}</ul>
              </section>}
              {otherFlowerPhotos.length > 0 && <section className={styles.indexSection} aria-labelledby="gallery-flower-archive-title">
                <h2 id="gallery-flower-archive-title">آویزهای آرشیوی مجموعه</h2>
                <ul className={styles.indexWorks}>{otherFlowerPhotos.map(({ archive, image }) => {
                  const id = `gallery-flower-archive-${archive.number}`;
                  return <GalleryIndexWork key={id} id={id} name={archive.title} image={image} archiveNumber={archive.number} href={trayHref({ archive: archive.number }, drawer)} onOpen={() => openGalleryPhoto(archive, id, "بازگشت به دفتر")} />;
                })}</ul>
              </section>}
              {pendingFlowers.length > 0 && <section className={styles.indexSection} aria-labelledby="gallery-flower-pending-title">
                <h2 id="gallery-flower-pending-title">عکس‌های در حال تطبیق</h2>
                <ul className={`${styles.indexWorks} ${styles.unmatchedFlowers}`}>{pendingFlowers.map(({ id, name, flowerPendant }) => <li key={id}><small className={styles.indexWorkCaption}>{name}</small>{flowerPendant}</li>)}</ul>
              </section>}
            </>}
          </section> : <div className={styles.emptyState}><p>این صفحه از مجموعه در دسترس نیست.</p></div>)}
        {drawer.kind === "account" && <section className={styles.accountPage} aria-labelledby="gallery-drawer-title">
          <header className={styles.accountHeading}>
            <OrnovaSymbol className={styles.accountSymbol} />
            <h1 id="gallery-drawer-title" tabIndex={-1} className={styles.title}>دفتر شخصی اُرنوا</h1>
          </header>
          {accountCompletionMode && checkoutArchive !== null && !checkoutPhoto
            ? <p role="alert" className={styles.intro}>این اثر پیدا نشد. دوباره از روی سینی انتخابش کن.</p>
            : <Suspense fallback={accountEntryForm ? <div className={styles.accountWorkflow}>
              <div className={styles.customerBookLock}><div className={styles.accountLogin}>
                {accountCompletionMode && <p className={styles.accountLoginHeading}>برای ادامهٔ سفارش، وارد دفتر شخصی‌ات شو.</p>}
                {accountEntryForm}
              </div></div>
            </div> : <p className={styles.intro} role="status">در حال بررسی حساب…</p>}>
              <GalleryAccountPanel completionMode={accountCompletionMode} initialGuest={initialLocation?.initialGuestAccount} initialAuthMode={accountInitialMode} initialError={accountInitialError} signOutFailed={accountSignOutFailed} onContinueCheckout={reviewCheckout} checkoutTitle={checkoutPhoto?.title} nextDestination={accountCompletionMode ? checkoutLoginPath : accountReturnDestination} />
            </Suspense>}
        </section>}
        {drawer.kind === "library" && <GalleryLibraryPanel onOpenAccount={openLibraryAccount} headingRef={focusLoadedDrawerHeading} />}
        {drawer.kind === "guide" && <>
          <p className={styles.eyebrow}>دفتر همراهی اُرنوا</p><h1 id="gallery-drawer-title" tabIndex={-1} className={styles.title}>راهنمای گالری</h1>
          <GalleryGuidePanel initialChapter={guideChapter} onContact={() => openDrawer({ kind: "phone" })} onSizeGuide={() => { setSizeGuideFromBuilder(false); openDrawer({ kind: "size-guide" }); }} />
        </>}
        {drawer.kind === "ring-builder" && <RingDesignBuilder onContinueRequest={() => openRingBuilderContact(false)} onContinueWithoutDraft={() => openRingBuilderContact(true)} onOpenProduct={openRingBuilderProduct} onOpenSizeGuide={openRingSizeGuide} headingRef={focusLoadedDrawerHeading} />}
        {drawer.kind === "size-guide" && <>
          <p className={styles.eyebrow}>راهنمای اندازه‌گیری</p><h1 id="gallery-drawer-title" tabIndex={-1} className={styles.title}>سایز انگشتر را دقیق‌تر پیدا کن</h1>
          <p className={styles.intro}>قطر داخلی یکی از انگشترهایی را که راحت دستت می‌شود، به میلی‌متر اندازه بگیر. اُرنوا اندازهٔ نهایی را پیش از ساخت بررسی می‌کند.</p>
          <ol className={styles.sizeGuideSteps}><li><strong>یک انگشتر مناسب انتخاب کن</strong><span>انگشتری را بردار که روی همان انگشت راحت است و به‌سادگی از بند انگشت عبور می‌کند.</span></li><li><strong>قطر داخلی را اندازه بگیر</strong><span>خط‌کش را از وسط فضای داخلی حلقه بگذر‌ان؛ عدد را با دقت میلی‌متری یادداشت کن.</span></li><li><strong>عدد را برای بررسی بفرست</strong><span>اندازهٔ تقریبی را در یادداشت طراحی بنویس. اندازه‌گیری با نخ یا نوار ممکن است خطا داشته باشد.</span></li></ol>
          <p className={styles.collectionNotice}>این عدد برای بررسی اولیهٔ درخواست است.</p>
          <button type="button" className={styles.primaryLink} onClick={() => { setSizeGuideFromBuilder(true); setDrawer({ kind: "ring-builder" }); }}>ادامهٔ طراحی انگشتر <span>←</span></button>
        </>}
        {drawer.kind === "phone" && <GalleryPhoneNotebook />}
        {(drawer.kind === "contact" || (drawer.kind === "studio" && studioContact)) && <div className="pt-3.5" hidden={drawer.kind !== "contact"} inert={drawer.kind !== "contact"}>
          <h1 id={drawer.kind === "contact" ? "gallery-drawer-title" : undefined} tabIndex={-1} className={styles.title}>{studioContact || contactContext?.studioReview || contactSourceContext === "custom-design" ? "ثبت ایده در کارگاه" : contactContext?.intent === "question" && !archiveOrder ? "پرسش دربارهٔ اثر" : "ثبت سفارش"}</h1>
          {studioContact?.mode === "transferred" && <p className={styles.intro}>خلاصهٔ ایده‌ات را مرور کن و اگر جزئیاتی جا مانده، پیش از ارسال اضافه کن.</p>}
          {invalidArchiveOrder ? <p role="alert" className={styles.intro}>این اثر در آرشیو گالری پیدا نشد. دوباره از روی سینی انتخابش کن.</p> : <div className={styles.basketView}><InquiryForm galleryMode archiveOrder={archiveOrder ?? undefined} productContext={!archiveOrder && contactProduct ? { slug: contactProduct.slug, name: contactProduct.name, category: contactProduct.category } : undefined} productSelectionKey={archiveOrder ? undefined : contactProductSelectionKey} sourceContext={archiveOrder ? undefined : contactSourceContext} requestBasketContext={!archiveOrder && contactContext?.requestBasketContext} intent={!archiveOrder && contactProduct ? contactContext?.intent : undefined} includeRingDraft={!archiveOrder && !contactContext?.withoutDraft} loginNextPath={contactLoginNextPath} onOpenReceipt={(id) => showCashier(true, id)} /></div>}
          {!studioContact && !contactContext?.studioReview && contactSourceContext !== "custom-design" && !archiveOrder && <button type="button" className={styles.secondaryLink} onClick={() => openDrawer({ kind: "basket" })}>دیدن صندوق درخواست <span aria-hidden="true">←</span></button>}
        </div>}
        {(drawer.kind === "studio" || (drawer.kind === "contact" && studioContact)) && <div className={styles.studioSurface} hidden={drawer.kind !== "studio"} inert={drawer.kind !== "studio"}>
          <DesignStudio
            initialBookPage={workshopBookPage}
            initialAuthError={accountInitialError}
            initialAuthMode={accountInitialMode}
            draftId={studioContact ? studioContact.studioDraftId : studioDraftId}
            userId={studioDraftOwner}
            imageMode={imageMode}
            embedded
            active={drawer.kind === "studio"}
            onOpenInquiry={openStudioInquiry}
            onReturnToInquiry={studioContact ? () => setDrawer({ kind: "contact" }) : undefined}
            onOpenAccountGallery={() => openDrawer({ kind: "library" })}
          />
        </div>}
        {drawer.kind === "about" && <>
          <p className={styles.eyebrow}>یادداشت مجله</p>
          <h1 id="gallery-drawer-title" tabIndex={-1} className={styles.title}>دربارهٔ اُرنوا</h1>
          <p className={styles.intro}>{aboutOrnova.intro}</p>
          <p className={styles.intro}>{aboutOrnova.gallery}</p>
          <button type="button" className={styles.primaryLink} onClick={() => openDrawer({ kind: "phone" })}>ارتباط با اُرنوا <span aria-hidden="true">←</span></button>
          <button type="button" className={styles.secondaryLink} onClick={() => openDrawer({ kind: "account" })}>حساب مشتری <span aria-hidden="true">←</span></button>
        </>}
      </aside>
    </div>}
  </div>;
}
