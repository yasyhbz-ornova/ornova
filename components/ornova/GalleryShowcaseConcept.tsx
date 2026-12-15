"use client";

import Link, { type LinkProps } from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useId, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { RequestBasketButton } from "@/components/commerce/RequestBasketButton";
import { catalogCategories, type CatalogCategoryId } from "@/lib/constants/catalog";
import { findBirthMonth, findGalleryBirthMonthWork } from "@/lib/constants/collections";
import { galleryRoomStands } from "@/lib/constants/gallery-room";
import { findGalleryShowcasePhoto, showcaseEntryTrayImage, showcaseInspectionPhotos, trayVisibleShowcaseEntries, type GalleryShowcasePhoto } from "@/lib/constants/gallery-room-samples";
import type { Product } from "@/lib/constants/products";
import { OrnovaBrandMark } from "./OrnovaBrandMark";
import { GalleryRoomGuide, GalleryWelcome, useGalleryRoomGuide, type GalleryGuideStop } from "./GalleryRoomGuide";
import { galleryAssetOrigin, GalleryPublicImage, GalleryTrayBackdrop, GalleryTrayDossier } from "./GalleryTray";
import { GalleryWorkInspection } from "./GalleryWorkInspection";
import styles from "./GalleryShowcaseConcept.module.css";

const roomSmall = "/images/ornova/gallery/review/ornova-central-gallery-desktop-v1-840.webp";
const roomMedium = "/images/ornova/gallery/review/ornova-central-gallery-desktop-v1-1280.webp";
const roomLarge = "/images/ornova/gallery/review/ornova-central-gallery-desktop-v1-1672.webp";
const portraitRoom = {
  avif: ["/images/ornova/gallery/review/ornova-central-gallery-portrait-v1-460.avif", "/images/ornova/gallery/review/ornova-central-gallery-portrait-v1-768.avif"],
  webp: ["/images/ornova/gallery/review/ornova-central-gallery-portrait-v1-460.webp", "/images/ornova/gallery/review/ornova-central-gallery-portrait-v1-768.webp"],
};
const portraitMedia = "(max-width: 700px) and (orientation: portrait)";
const mountedWorks = {
  rings: "/images/ornova/gallery/review/sculpture-work-rings.webp",
  "brooches-pins": "/images/ornova/gallery/review/sculpture-work-brooches-pins.webp",
  earrings: "/images/ornova/gallery/review/sculpture-work-earrings.webp",
  "jewelry-sets": "/images/ornova/gallery/review/sculpture-work-jewelry-sets.webp",
  pendants: "/images/ornova/gallery/review/sculpture-work-pendants.webp",
  bracelets: "/images/ornova/gallery/review/sculpture-work-bracelets.webp",
};

// The display props come from the first room image. These crops keep the photographed
// silhouettes and the actual jewelry cutouts independently aligned on each shelf.
const shelves = [
  { crop: [296, 349, 112, 67], width: 49, outline: "0 100%, 2% 55%, 13% 37%, 36% 13%, 54% 3%, 81% 8%, 100% 14%, 99% 26%, 75% 26%, 73% 40%, 53% 52%, 41% 65%, 28% 62%, 27% 100%", work: [62, 33, 35, -24] },
  { crop: [536, 359, 88, 59], width: 45, outline: "0 19%, 32% 19%, 67% 12%, 94% 0, 100% 6%, 100% 100%, 0 100%", work: [52, 48, 23, 67] },
  { crop: [333, 428, 45, 80], width: 18, outline: "19% 100%, 18% 76%, 5% 59%, 5% 23%, 20% 5%, 53% 2%, 79% 9%, 95% 26%, 98% 43%, 84% 61%, 56% 77%, 64% 100%", work: [51, 66, 35, 0] },
  { crop: [525, 434, 113, 70], width: 48, outline: "0 100%, 0 52%, 20% 42%, 33% 35%, 38% 19%, 37% 2%, 62% 2%, 61% 19%, 68% 35%, 83% 41%, 98% 47%, 100% 100%", work: [50, 59, 57, 0] },
  { crop: [303, 514, 103, 78], width: 48, outline: "0 100%, 2% 57%, 10% 27%, 21% 15%, 32% 3%, 69% 3%, 84% 17%, 91% 29%, 98% 57%, 100% 100%", work: [50, 51, 27, 0] },
  { crop: [516, 529, 130, 59], width: 59, outline: "1% 100%, 1% 64%, 6% 57%, 5% 21%, 10% 5%, 89% 4%, 94% 15%, 95% 58%, 99% 63%, 100% 100%", work: [50, 36, 76, -2] },
] as const;
const shelfRows = [
  { top: 27.5, height: 9.85, portraitTop: 32.95, portraitHeight: 5.2 },
  { top: 38.2, height: 9.35, portraitTop: 38.67, portraitHeight: 4.7 },
  { top: 48.75, height: 9.85, portraitTop: 44.05, portraitHeight: 5.15 },
] as const;
const number = new Intl.NumberFormat("fa-IR");
const motionPreference = "(prefers-reduced-motion: reduce)";
const workInterval = 12_000;
const fibonacciNameplateWorks = new Set(["08", "09", "23", "24", "25", "26", "27", "28", "29", "30", "31"]);

function shelfHref(categoryId: CatalogCategoryId, index = 0) {
  return `/?galleryPanel=tray&category=${encodeURIComponent(categoryId)}${index ? `&position=${index}` : ""}`;
}

function subscribeToMotionPreference(listener: () => void) {
  const media = window.matchMedia(motionPreference);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

export type GalleryTrayWork = { product: Product } | { photo: GalleryShowcasePhoto };
type WorkPreview = ({ product: Pick<Product, "slug" | "categoryId"> } | { photo: GalleryShowcasePhoto }) & {
  backLabel?: string;
  backHref?: string;
  hrefFor?(work: GalleryTrayWork): string | undefined;
  onSelect?(work: GalleryTrayWork): void;
  onClose(): void;
};
type TrayEntry = NonNullable<ReturnType<typeof trayVisibleShowcaseEntries>[CatalogCategoryId]>[number];
type TrayDestination = { categoryId: CatalogCategoryId; index: number };
type TrayTurn = TrayDestination & { from: TrayEntry; image: string; manual: boolean };

export function GalleryShowcaseConcept({ products, catalogPending = false, catalogUnavailable = false, panelOpen = false, initialShelf, workPreview, onOpenPanel }: {
  products: Product[];
  catalogPending?: boolean;
  catalogUnavailable?: boolean;
  panelOpen?: boolean;
  initialShelf?: { category?: string; position?: string };
  workPreview?: WorkPreview;
  onOpenPanel?: (href: string) => void;
}) {
  const router = useRouter();
  const guide = useGalleryRoomGuide();
  const tooltipPrefix = useId();
  const entriesByCategory = useMemo(() => trayVisibleShowcaseEntries(products), [products]);
  const browseStands = galleryRoomStands.filter(({ categoryId }) => entriesByCategory[categoryId]?.length);
  const initialCategory = galleryRoomStands.find(({ categoryId }) => categoryId === initialShelf?.category)?.categoryId;
  const [indices, setIndices] = useState<Record<string, number>>(() => {
    if (!initialCategory) return {};
    const index = Number(initialShelf?.position);
    const count = entriesByCategory[initialCategory]?.length ?? 0;
    return Number.isInteger(index) && index > 0 && index < count ? { [initialCategory]: index } : {};
  });
  const [table, setTable] = useState<{ categoryId: CatalogCategoryId; fromShelf?: boolean; fromLink?: boolean } | null>(
    () => initialCategory && entriesByCategory[initialCategory]?.length ? { categoryId: initialCategory, fromLink: true } : null,
  );
  const previewEntry = useMemo(() => {
    if (!workPreview) return undefined;
    if ("product" in workPreview) {
      const { categoryId, slug } = workPreview.product;
      return entriesByCategory[categoryId]?.find((entry) => entry.product?.slug === slug);
    }
    const position = findGalleryShowcasePhoto(entriesByCategory, workPreview.photo);
    return position ? entriesByCategory[position.categoryId]?.[position.index] : undefined;
  }, [entriesByCategory, workPreview]);
  const previewIdentity = previewEntry?.product?.slug ?? previewEntry?.sample?.src;
  const activeCategory = previewEntry?.product?.categoryId ?? previewEntry?.sample?.categoryId ?? table?.categoryId ?? null;
  const [previewPosition, setPreviewPosition] = useState<{ identity: string; index: number } | null>(null);
  const swipeStart = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const [magazineOpen, setMagazineOpen] = useState(false);
  const [hoveredShelf, setHoveredShelf] = useState<string | null>(null);
  const [focusedShelf, setFocusedShelf] = useState<string | null>(null);
  const [dismissedTooltip, setDismissedTooltip] = useState<string | null>(null);
  const swipeClickUntil = useRef(0);
  const [workHovered, setWorkHovered] = useState(false);
  const [workFocused, setWorkFocused] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [paperHovered, setPaperHovered] = useState(false);
  const [paperFocused, setPaperFocused] = useState(false);
  const [manualWorkTitle, setManualWorkTitle] = useState("");
  const [pendingTurn, setPendingTurn] = useState<TrayTurn | null>(null);
  const pendingTurnRef = useRef<TrayTurn | null>(null);
  const [failedTurn, setFailedTurn] = useState<TrayEntry | null>(null);
  const [preparedFallback, setPreparedFallback] = useState<{ path: string; src: string }>();
  const [roomArtReady, setRoomArtReady] = useState(false);
  const markRoomArtReady = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth > 0) setRoomArtReady(true);
  }, []);
  const reducedMotion = useSyncExternalStore(subscribeToMotionPreference, () => window.matchMedia(motionPreference).matches, () => true);
  const returnFocus = useRef<HTMLElement | null>(null);
  const backToGallery = useRef<HTMLElement | null>(null);
  const backTouchStart = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const setBackToGallery = useCallback((element: HTMLElement | null) => { backToGallery.current = element; }, []);
  const roomBook = useRef<HTMLAnchorElement>(null);
  const closeMagazine = useRef<HTMLButtonElement>(null);
  const tableOpen = activeCategory !== null;
  const shelfApproach = tableOpen && table?.fromShelf === true && !previewEntry;
  const showRoomArt = !tableOpen || shelfApproach;
  const visibleGuideStop = !tableOpen && !magazineOpen && !panelOpen ? guide.stop : undefined;
  const pointedShelf = hoveredShelf ?? focusedShelf;
  const visibleTooltip = !tableOpen && !magazineOpen && !panelOpen && pointedShelf !== dismissedTooltip ? pointedShelf : null;

  const updateTurn = useCallback((turn: TrayTurn | null) => {
    pendingTurnRef.current = turn;
    setPendingTurn(turn);
  }, []);

  useEffect(() => {
    if (!visibleTooltip) return;
    function dismiss(event: globalThis.KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      setDismissedTooltip(visibleTooltip);
    }
    window.addEventListener("keydown", dismiss, true);
    return () => window.removeEventListener("keydown", dismiss, true);
  }, [visibleTooltip]);

  useEffect(() => {
    if (panelOpen) return;
    if (tableOpen) backToGallery.current?.focus();
    else if (magazineOpen) closeMagazine.current?.focus();
    else {
      returnFocus.current?.focus();
      returnFocus.current = null;
    }
  }, [tableOpen, magazineOpen, panelOpen]);

  function showCategory(id: CatalogCategoryId, trigger?: HTMLElement, position?: number) {
    if (!entriesByCategory[id]?.length) return;
    updateTurn(null);
    setFailedTurn(null);
    const fromShelf = Boolean(trigger?.dataset.standId);
    if (fromShelf) guide.follow("showcase");
    if (position !== undefined) setIndices((previous) => ({ ...previous, [id]: position }));
    setHoveredShelf(null);
    if (trigger) returnFocus.current = trigger;
    setWorkHovered(false);
    setWorkFocused(false);
    setPaperHovered(false);
    setPaperFocused(false);
    setManualWorkTitle("");
    setMagazineOpen(false);
    setTable({ categoryId: id, fromShelf });
  }

  function closeTable() {
    updateTurn(null);
    setFailedTurn(null);
    setPreviewPosition(null);
    swipeStart.current = null;
    swipeClickUntil.current = 0;
    setWorkHovered(false);
    setWorkFocused(false);
    setPhotoOpen(false);
    if (previewEntry && workPreview) {
      workPreview.onClose();
      if (!table && !workPreview.backLabel) window.requestAnimationFrame(() => roomBook.current?.focus());
      return;
    }
    if (table?.fromLink && new URLSearchParams(window.location.search).get("galleryPanel") === "tray") {
      window.history.replaceState(window.history.state, "", "/");
      const stand = galleryRoomStands.find(({ categoryId }) => categoryId === table.categoryId);
      if (stand) returnFocus.current = document.querySelector(`[data-stand-id="${stand.id}"]`);
    }
    setTable(null);
  }

  function showMagazine(trigger: HTMLElement) {
    guide.follow("magazine");
    if (onOpenPanel) {
      onOpenPanel("/?galleryPanel=magazine");
      return;
    }
    returnFocus.current = trigger;
    setMagazineOpen(true);
  }

  function handleEscape(event: KeyboardEvent<HTMLElement>) {
    if (panelOpen || event.key !== "Escape" || event.defaultPrevented) return;
    if (tableOpen) {
      event.stopPropagation();
      closeTable();
    } else if (magazineOpen) {
      event.stopPropagation();
      setMagazineOpen(false);
    } else if (guide.dismiss()) {
      event.stopPropagation();
    }
  }

  const backTouchHandlers = {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.pointerType === "touch" && event.isPrimary) {
        backTouchStart.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      }
    },
    onPointerCancel() {
      backTouchStart.current = null;
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const start = backTouchStart.current;
      backTouchStart.current = null;
      if (start?.pointerId !== event.pointerId || Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 12) return;
      event.preventDefault();
      event.currentTarget.click();
    },
  };

  function openBasket() {
    if (onOpenPanel) onOpenPanel("/?galleryPanel=basket");
    else router.push("/?galleryPanel=basket");
  }

  function panelLink(href: string, stop?: GalleryGuideStop): Pick<LinkProps, "href" | "onNavigate" | "prefetch"> {
    return {
      href,
      prefetch: false,
      onNavigate: (event) => {
        if (stop) guide.follow(stop);
        if (onOpenPanel) {
          event.preventDefault();
          onOpenPanel(href);
        }
      },
    };
  }
  const activeEntries = activeCategory ? entriesByCategory[activeCategory] ?? [] : [];
  const activeCount = activeEntries.length;
  const activeCategoryLabel = galleryRoomStands.find(({ categoryId }) => categoryId === activeCategory)?.label;
  const canBrowse = activeCount > 1 || (!previewEntry && browseStands.length > 1);
  const requestedIndex = previewEntry
    ? previewPosition && previewPosition.identity === previewIdentity ? previewPosition.index : activeEntries.indexOf(previewEntry)
    : activeCategory ? indices[activeCategory] ?? 0 : 0;
  const activeIndex = Math.max(0, requestedIndex) % Math.max(activeCount, 1);
  const activeEntry = activeEntries[activeIndex];
  const turn = !panelOpen && !photoOpen && pendingTurn?.from === activeEntry ? pendingTurn : null;
  if (pendingTurn && !turn) setPendingTurn(null);
  const activeSample = activeEntry?.sample;
  const trayImage = activeEntry && showcaseEntryTrayImage(activeEntry);
  const linkedProduct = activeEntry?.product;
  const archiveMonthWork = !linkedProduct && activeSample ? findGalleryBirthMonthWork(activeSample) : undefined;
  const workName = linkedProduct?.name ?? activeSample?.title;
  const workPhotos = activeEntry ? showcaseInspectionPhotos(activeEntry) : [];
  const fibonacciPhotoSize = activeSample?.categoryId === "pendants" && fibonacciNameplateWorks.has(activeSample.number)
    ? activeSample.image
    : undefined;
  const canRequestProduct = linkedProduct?.galleryPlacementVerified === true && Boolean(linkedProduct.standImage);
  const autoAdvance = !reducedMotion && !previewEntry;
  const backLabel = workPreview?.backLabel ?? "بازگشت به گالری";
  const backHref = previewEntry ? workPreview?.backHref : table?.fromLink ? "/" : undefined;
  function trayDestination(current: TrayDestination, step: number): TrayDestination {
    const count = entriesByCategory[current.categoryId]?.length ?? 0;
    const index = current.index + step;
    if (previewEntry || browseStands.length < 2) return { ...current, index: (index + count) % count };
    if (index >= 0 && index < count) return { ...current, index };
    const categoryIndex = browseStands.findIndex(({ categoryId }) => categoryId === current.categoryId);
    const { categoryId } = browseStands[(categoryIndex + step + browseStands.length) % browseStands.length];
    return { categoryId, index: step > 0 ? 0 : (entriesByCategory[categoryId]?.length ?? 1) - 1 };
  }

  function moveSample(step: number, manual = true) {
    if (!activeEntry || !activeCategory || !canBrowse) return;
    const pending = pendingTurnRef.current;
    const current = pending?.from === activeEntry ? pending : { categoryId: activeCategory, index: activeIndex };
    const next = trayDestination(current, step);
    const work = entriesByCategory[next.categoryId]?.[next.index];
    const image = work && showcaseEntryTrayImage(work);
    setFailedTurn(null);
    if ((next.categoryId === activeCategory && next.index === activeIndex) || !image) {
      updateTurn(null);
      return;
    }
    updateTurn({ ...next, from: activeEntry, image, manual });
  }

  const advanceAutomatically = useEffectEvent(() => moveSample(1, false));
  const expireTurn = useEffectEvent(failTurn);

  useEffect(() => {
    if (!activeCategory || !canBrowse || !autoAdvance || panelOpen || paperHovered || paperFocused || workHovered || workFocused || photoOpen || turn) return;
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      timer = window.setTimeout(() => advanceAutomatically(), workInterval);
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [activeCategory, activeIndex, canBrowse, autoAdvance, panelOpen, paperHovered, paperFocused, workHovered, workFocused, photoOpen, turn]);

  function failTurn(failed: TrayTurn) {
    if (pendingTurnRef.current !== failed) return;
    updateTurn(null);
    if (failed.manual) setFailedTurn(failed.from);
  }

  useEffect(() => {
    if (!turn) return;
    const timer = window.setTimeout(() => expireTurn(turn), 8000);
    return () => {
      window.clearTimeout(timer);
      if (pendingTurnRef.current === turn) pendingTurnRef.current = null;
    };
  }, [turn]);

  function finishTurn(loaded: TrayTurn, src: string) {
    if (!activeCategory || pendingTurnRef.current !== loaded || loaded !== turn) return;
    const work = entriesByCategory[loaded.categoryId]?.[loaded.index];
    updateTurn(null);
    if (!work) return;
    if (galleryAssetOrigin && src === new URL(loaded.image, window.location.href).href) {
      setPreparedFallback({ path: loaded.image, src });
    } else {
      setPreparedFallback(undefined);
    }
    setWorkHovered(false);
    setManualWorkTitle(loaded.manual ? work.product?.name ?? work.sample?.title ?? "" : "");
    if (workPreview?.onSelect) {
      workPreview.onSelect(work.product ? { product: work.product } : { photo: work.sample });
      return;
    }
    if (previewIdentity) {
      setPreviewPosition({ identity: previewIdentity, index: loaded.index });
      return;
    }
    setIndices((current) => ({ ...current, [loaded.categoryId]: loaded.index }));
    if (loaded.categoryId !== activeCategory) setTable({ categoryId: loaded.categoryId, fromLink: table?.fromLink });
    if (table?.fromLink) window.history.replaceState(window.history.state, "", shelfHref(loaded.categoryId, loaded.index));
  }

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (!canBrowse || event.pointerType !== "touch" || !event.isPrimary) return;
    swipeClickUntil.current = 0;
    swipeStart.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function endSwipe(event: PointerEvent<HTMLDivElement>) {
    const start = swipeStart.current;
    if (start?.pointerId !== event.pointerId) return;
    swipeStart.current = null;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (Math.abs(x) >= 40 && Math.abs(y) <= Math.abs(x) * .65) {
      swipeClickUntil.current = performance.now() + 350;
      moveSample(x < 0 ? 1 : -1);
    }
  }

  function trayArrow(step: number, label: string) {
    if (!activeCategory || !canBrowse) return null;
    const next = trayDestination({ categoryId: activeCategory, index: activeIndex }, step);
    const work = entriesByCategory[next.categoryId]?.[next.index];
    if (!work) return null;
    const href = backHref && workPreview?.hrefFor
      ? workPreview.hrefFor(work.product ? { product: work.product } : { photo: work.sample })
      : table?.fromLink && !previewEntry ? shelfHref(next.categoryId, next.index) : undefined;
    if (href) {
      return <Link href={href} prefetch={false} className={styles.trayArrow} aria-label={label} onNavigate={(event) => { event.preventDefault(); moveSample(step); }}><span aria-hidden="true" /></Link>;
    }
    return <button type="button" className={styles.trayArrow} aria-label={label} onClick={() => moveSample(step)}><span aria-hidden="true" /></button>;
  }

  return <main className={styles.root} dir="rtl" onKeyDown={handleEscape}>
    {guide.welcome && !tableOpen && !magazineOpen && !panelOpen && <GalleryWelcome />}
    <div className={styles.scene} data-table-open={tableOpen || undefined} data-shelf-approach={shelfApproach || undefined}>
      <div className={styles.roomView} data-room-art-ready={roomArtReady || undefined} inert={tableOpen || magazineOpen || panelOpen}>
      {showRoomArt && <picture>
        <source media={portraitMedia} type="image/avif" srcSet={`${portraitRoom.avif[0]} 460w, ${portraitRoom.avif[1]} 768w`} sizes="100vw" />
        <source media={portraitMedia} srcSet={`${portraitRoom.webp[0]} 460w, ${portraitRoom.webp[1]} 768w`} sizes="100vw" />
        <source media="(max-width: 700px)" srcSet={roomSmall} />
        <img ref={markRoomArtReady} onLoad={(event) => markRoomArtReady(event.currentTarget)} className={styles.architecture}
          src={roomLarge} srcSet={`${roomMedium} 1280w, ${roomLarge} 1672w`} sizes="100vw" width={1672} height={942}
          alt="سالن اُرنوا با پنجرهٔ رنگی در چپ، ویترین مجسمه‌ها در مرکز، میز تلفن کنار ویترین و درِ کارگاه در فرورفتگی سمت راست"
          loading={tableOpen ? "lazy" : undefined} fetchPriority={tableOpen ? "low" : "high"} />
      </picture>}
      <Link {...panelLink("/?galleryPanel=studio", "studio")} className={styles.door} data-guide-current={visibleGuideStop === "studio" || undefined} aria-label="ورود به کارگاه طراحی">
        <span className={styles.doorTag} aria-hidden="true">خوش آمدی</span>
      </Link>
      {galleryRoomStands.map((stand, index) => {
        const row = shelfRows[Math.floor(index / 2)];
        const { crop: [x, y, width, height], outline, width: mountWidth, work: [workX, workY, workWidth, angle] } = shelves[index];
        const entries = entriesByCategory[stand.categoryId] ?? [];
        const count = entries.length;

        const tooltip = `${tooltipPrefix}-${stand.id}`;
        return (
          <div
            key={stand.id}
            className={styles.shelf}
            style={{
              "--shelf-column": index % 2,
              "--shelf-top": `${row.top}%`,
              "--shelf-height": `${row.height}%`,
              "--portrait-shelf-top": `${row.portraitTop}%`,
              "--portrait-shelf-height": `${row.portraitHeight}%`,
              "--mount-width": `${mountWidth}%`,
              "--mount-ratio": `${width} / ${height}`,
              "--mount-crop": `${1672 / width * 100}% ${941 / height * 100}%`,
              "--mount-position": `${x / (1672 - width) * 100}% ${y / (941 - height) * 100}%`,
              "--mount-outline": `polygon(${outline})`,
              "--work-x": `${workX}%`,
              "--work-y": `${workY}%`,
              "--work-width": `${workWidth}%`,
              "--work-angle": `${angle}deg`,
            } as CSSProperties}
            data-tooltip-open={visibleTooltip === stand.id || undefined}
            onPointerEnter={(event) => {
              if (event.pointerType !== "mouse") return;
              setHoveredShelf(stand.id);
              setDismissedTooltip(null);
            }}
            onPointerLeave={(event) => { if (event.pointerType === "mouse") setHoveredShelf(null); }}
          >
            <a
              className={styles.shelfTrigger}
              data-guide-current={visibleGuideStop === "showcase" || undefined}
              href={count ? shelfHref(stand.categoryId) : undefined}
              data-stand-id={stand.id}
              aria-disabled={!count || undefined}
              aria-label={count ? `نمایش ${stand.label} روی میز` : stand.label}
              aria-describedby={tooltip}
              onFocus={(event) => {
                if (!event.currentTarget.matches(":focus-visible")) return;
                setFocusedShelf(stand.id);
                setDismissedTooltip(null);
              }}
              onBlur={() => setFocusedShelf(null)}
              onClick={(event) => {
                if (catalogPending || !count || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                showCategory(stand.categoryId, event.currentTarget, 0);
              }}
            >
              {showRoomArt && <span className={styles.shelfMount} aria-hidden="true"><GalleryPublicImage
                className={styles.shelfWork}
                data-showcase-work={stand.categoryId}
                src={mountedWorks[stand.categoryId]}
                width={180}
                height={180}
                loading="eager"
                fetchPriority="low"
                unoptimized
                alt=""
              /></span>}
            </a>
            <div id={tooltip} className={styles.shelfTooltip} role="tooltip">
              <span aria-hidden="true">{stand.label}</span>
              {!catalogPending && <small>{count ? `${number.format(count)} اثر روی سینی` : "در حال تکمیل"}</small>}
            </div>
          </div>
        );
      })}
      <Link ref={roomBook} href="/?galleryPanel=magazine" prefetch={false} className={styles.book} data-guide-current={visibleGuideStop === "magazine" || undefined} onNavigate={(event) => {
        const trigger = roomBook.current;
        if (!trigger) return;
        event.preventDefault();
        if (catalogPending) window.location.assign(trigger.href);
        else showMagazine(trigger);
      }} aria-label="باز کردن کتاب فهرست همهٔ آثار" />
      <Link {...panelLink("/?galleryPanel=phone", "phone")} className={styles.phone} data-guide-current={visibleGuideStop === "phone" || undefined} aria-label="ارتباط با اُرنوا از تلفن گالری" />
      <Link {...panelLink("/?galleryPanel=basket", "cashier")} className={styles.register} data-guide-current={visibleGuideStop === "cashier" || undefined} aria-label="باز کردن صندوق درخواست‌ها" title="چرتکهٔ اُرنوا" />
      {showRoomArt && <GalleryPublicImage className={styles.cashierNotebook} src="/images/ornova/gallery/review/ornova-cashier-notebook-v1.webp"
        alt="" width={192} height={98} unoptimized fetchPriority="low" />}
      {!tableOpen && !magazineOpen && !panelOpen && <GalleryRoomGuide step={guide.step} />}
      {roomArtReady && visibleGuideStop === "showcase" && !catalogPending && browseStands.length > 0 && <button className={styles.showcaseCue} type="button" onClick={(event) => {
        event.currentTarget.parentElement?.querySelector<HTMLElement>("[data-stand-id]:not([aria-disabled])")?.click();
      }}>آثار را ببین <span aria-hidden="true">↓</span></button>}
      </div>
      <section className={`${styles.tableView} ${styles.trayViewport}`} inert={!tableOpen || panelOpen} aria-hidden={!tableOpen || panelOpen || undefined} aria-label="نمای نزدیک میز و سینی">
        {tableOpen && <GalleryTrayBackdrop />}
        {tableOpen && <>
          {backHref
            ? <Link {...backTouchHandlers} ref={setBackToGallery} href={backHref} prefetch={false} className={styles.backToGallery} aria-label={backLabel} title={backLabel} onNavigate={(event) => { event.preventDefault(); closeTable(); }}><span aria-hidden="true">←</span></Link>
            : <button {...backTouchHandlers} ref={setBackToGallery} type="button" className={styles.backToGallery} aria-label={backLabel} title={backLabel} onClick={closeTable}><span aria-hidden="true">←</span></button>}
          {activeEntry && <><p className={styles.trayProgress} role="status">{activeCategoryLabel} <span>·</span> {number.format(activeIndex + 1)} از {number.format(activeCount)}</p>
          <div className={styles.tableComposition} role="group" aria-label="سینی مخمل آبی افغانی" onPointerDown={startSwipe} onPointerUp={endSwipe} onPointerCancel={() => { swipeStart.current = null; }}>
            {autoAdvance && <span role="status" className="sr-only">{manualWorkTitle}</span>}
            <div className={styles.tableDisplay} data-tray-category={activeCategory}>
              <div className={styles.tableProduct}
                onFocus={() => setWorkFocused(true)}
                onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setWorkFocused(false); }}
              >
                {trayImage && workPhotos.length > 0 && workName && <div
                  key={linkedProduct?.slug ?? activeSample?.number}
                  className={linkedProduct ? styles.catalogCutout : styles.archiveCutout}
                  data-table-product={linkedProduct?.slug}
                  data-gallery-product-number={activeSample?.number}
                  data-tray-cutout={linkedProduct ? undefined : true}
                >
                  <GalleryWorkInspection name={workName} trayImage={preparedFallback?.path === trayImage ? preparedFallback.src : trayImage} photos={workPhotos} fibonacciPhotoSize={fibonacciPhotoSize}
                    blockClick={() => performance.now() < swipeClickUntil.current}
                    onHoverChange={setWorkHovered} onOpenChange={(open) => {
                      if (open) updateTurn(null);
                      setPhotoOpen(open);
                    }} />
                </div>}
              </div>
            </div>
            <div
              className={styles.tablePaper}
              onPointerEnter={(event) => { if (event.pointerType === "mouse") setPaperHovered(true); }}
              onPointerLeave={() => setPaperHovered(false)}
              onFocus={() => setPaperFocused(true)}
              onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaperFocused(false); }}
            >
              <GalleryTrayDossier
                name={activeEntry.product ? activeEntry.product.name : activeEntry.sample.title}
                month={findBirthMonth(linkedProduct?.birthMonthId)?.name}
                archive={activeEntry.product ? undefined : {
                  number: activeEntry.sample.number,
                  category: catalogCategories.find(({ id }) => id === activeCategory)?.label,
                  month: archiveMonthWork?.month.name,
                  design: archiveMonthWork?.description,
                }}
                details={linkedProduct?.details}
                priceRial={linkedProduct?.displayPriceRial}
                live={autoAdvance ? "off" : "polite"}
              />
            </div>
          </div>
          {turn && <GalleryPublicImage key={turn.image} src={turn.image} alt="" width={1} height={1}
            className="hidden" loading="eager" unoptimized
            onLoad={(event) => finishTurn(turn, event.currentTarget.currentSrc)}
            onError={() => failTurn(turn)} />}
          <div className={styles.tableActions} role="group" aria-label="سفارش و ورق زدن آثار">
            {trayArrow(-1, "اثر قبلی")}
            <div
              className={styles.orderAction}
              onPointerEnter={(event) => { if (event.pointerType === "mouse") setPaperHovered(true); }}
              onPointerLeave={() => setPaperHovered(false)}
              onFocus={() => setPaperFocused(true)}
              onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaperFocused(false); }}
            >
              {linkedProduct && canRequestProduct
                ? <RequestBasketButton key={linkedProduct.slug} item={{ slug: linkedProduct.slug, name: linkedProduct.name, category: linkedProduct.category }} label="ثبت سفارش" keepExistingQuantity onAdded={openBasket} />
                : activeSample && <Link {...panelLink(`/?galleryPanel=account&complete=1&archive=${activeSample.number}`)}>ثبت سفارش</Link>}
            </div>
            {(turn?.manual || (failedTurn && failedTurn === activeEntry)) && <p className={styles.tableTurnStatus} role="status">
              {turn ? "عکس اثر در حال بارگیری است." : "عکس باز نشد. دوباره ورق بزنید."}
            </p>}
            {trayArrow(1, "اثر بعدی")}
          </div></>}
        </>}
      </section>
    </div>
    {magazineOpen && <section className={styles.magazine} hidden={tableOpen} inert={panelOpen || tableOpen} aria-label="کتاب فهرست آثار">
      <button ref={closeMagazine} type="button" className={styles.close} onClick={() => setMagazineOpen(false)} aria-label="بستن فهرست">×</button>
      <OrnovaBrandMark className={styles.dossierBrand} />
      <h1>کتاب آثار اُرنوا</h1>
      <p>دستهٔ موردنظرت را انتخاب کن تا آثار آن روی میز نمایش داده شوند.</p>
      <div className={styles.magazineCategories}>{catalogCategories.map((category) => {
        const count = entriesByCategory[category.id]?.length ?? 0;
        if (!count) return null;
        return <button key={category.id} type="button" onClick={() => showCategory(category.id)}><span>{category.label}</span><small>{number.format(count)} اثر</small></button>;
      })}</div>
      <div className={styles.magazineLinks}>
        <Link {...panelLink("/?galleryPanel=account")}>حساب من</Link>
      </div>
      {catalogUnavailable && <p className={styles.pending}>فهرست برخط محصولات موقتاً در دسترس نیست؛ تصویرهای تأییدشدهٔ گالری نمایش داده می‌شوند.</p>}
    </section>}
  </main>;
}
