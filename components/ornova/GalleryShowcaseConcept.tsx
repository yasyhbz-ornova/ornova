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
import { GalleryRoomGuide, useGalleryRoomGuide, type GalleryGuideStop } from "./GalleryRoomGuide";
import { galleryAssetOrigin, GalleryPublicImage, GalleryTrayBackdrop, GalleryTrayDossier } from "./GalleryTray";
import { GalleryWorkInspection } from "./GalleryWorkInspection";
import styles from "./GalleryShowcaseConcept.module.css";

const roomSmall = "/images/ornova/gallery/review/ornova-sculpture-room-abacus-840.webp";
const roomMedium = "/images/ornova/gallery/review/ornova-sculpture-room-abacus-1280.webp";
const roomLarge = "/images/ornova/gallery/review/ornova-sculpture-room-abacus-1672.webp";
const portraitRoom = {
  avif: ["/images/ornova/gallery/review/ornova-sculpture-room-portrait-v1-abacus-460.avif", "/images/ornova/gallery/review/ornova-sculpture-room-portrait-v1-abacus-768.avif"],
  webp: ["/images/ornova/gallery/review/ornova-sculpture-room-portrait-v1-abacus-460.webp", "/images/ornova/gallery/review/ornova-sculpture-room-portrait-v1-abacus-768.webp"],
};
const compactPortraitRoom = {
  avif: ["/images/ornova/gallery/review/ornova-sculpture-room-portrait-v1-abacus-compact-460.avif", "/images/ornova/gallery/review/ornova-sculpture-room-portrait-v1-abacus-compact-768.avif"],
  webp: ["/images/ornova/gallery/review/ornova-sculpture-room-portrait-v1-abacus-compact-460.webp", "/images/ornova/gallery/review/ornova-sculpture-room-portrait-v1-abacus-compact-768.webp"],
};
const portraitMedia = "(max-width: 700px) and (orientation: portrait)";
const compactPortraitMedia = portraitMedia + " and (min-aspect-ratio: 13/25)";
const portraitSizes = "(max-aspect-ratio: 829/1898) 43.68vh, 100vw";
const compactPortraitSizes = "(max-aspect-ratio: 467/842) 55.46vh, 100vw";

// Positions follow the glass dividers and mount surfaces in the two room photographs.
const shelves = [
  { number: "15", top: 34.8, height: 9.7, portraitTop: 45.15, portraitHeight: 3.59, compactTop: 40.02, compactHeight: 4.58, workX: 65, portraitWorkX: 62, workY: 46, portraitWorkY: 39, workWidth: 24, workHeight: 40, angle: -8 },
  { number: "07", top: 34.8, height: 9.7, portraitTop: 45.15, portraitHeight: 3.59, compactTop: 40.02, compactHeight: 4.58, workX: 52, portraitWorkX: 49, workY: 61, portraitWorkY: 60, workWidth: 34, workHeight: 62, angle: 62 },
  { number: "22", top: 44.5, height: 9.3, portraitTop: 48.74, portraitHeight: 3.16, compactTop: 44.6, compactHeight: 4.2, workX: 59, portraitWorkX: 54, workY: 59, portraitWorkY: 66, workWidth: 13, workHeight: 19, angle: 0 },
  { number: "40", top: 44.5, height: 9.3, portraitTop: 48.74, portraitHeight: 3.16, compactTop: 44.6, compactHeight: 4.2, workX: 52, portraitWorkX: 50, workY: 62, portraitWorkY: 58, workWidth: 48, workHeight: 62, angle: 0 },
  { number: "25", top: 53.8, height: 9.2, portraitTop: 51.9, portraitHeight: 3.37, compactTop: 48.8, compactHeight: 4.2, workX: 58, portraitWorkX: 51, workY: 53, portraitWorkY: 56, workWidth: 27, workHeight: 57, angle: 0 },
  { number: "45", top: 53.8, height: 9.2, portraitTop: 51.9, portraitHeight: 3.37, compactTop: 48.8, compactHeight: 4.2, workX: 52, portraitWorkX: 52, workY: 49, portraitWorkY: 57, workWidth: 43, workHeight: 49, angle: -3 },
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
type TrayTurn = { from: TrayEntry; index: number; image: string; manual: boolean };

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
  const [useLocalRoomArt, setUseLocalRoomArt] = useState(false);
  const roomOrigin = useLocalRoomArt ? "" : galleryAssetOrigin;
  const markRoomArtReady = useCallback((image: HTMLImageElement | null) => {
    if (!image?.complete) return;
    if (image.naturalWidth > 0) setRoomArtReady(true);
    else if (roomOrigin) setUseLocalRoomArt(true);
  }, [roomOrigin]);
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
  const advanceAutomatically = useEffectEvent(() => moveSample(1, false));
  const expireTurn = useEffectEvent(failTurn);

  useEffect(() => {
    if (!activeCategory || activeCount < 2 || !autoAdvance || panelOpen || paperHovered || paperFocused || workHovered || workFocused || photoOpen || turn) return;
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
  }, [activeCategory, activeCount, activeIndex, autoAdvance, panelOpen, paperHovered, paperFocused, workHovered, workFocused, photoOpen, turn]);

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

  function moveSample(step: number, manual = true) {
    if (!activeEntry || !activeCategory || activeCount < 2) return;
    const pending = pendingTurnRef.current;
    const current = pending?.from === activeEntry ? pending.index : activeIndex;
    const nextIndex = (current + step + activeCount) % activeCount;
    const image = showcaseEntryTrayImage(activeEntries[nextIndex]);
    setFailedTurn(null);
    if (nextIndex === activeIndex || !image) {
      updateTurn(null);
      return;
    }
    updateTurn({ from: activeEntry, index: nextIndex, image, manual });
  }

  function finishTurn(loaded: TrayTurn, src: string) {
    if (!activeCategory || pendingTurnRef.current !== loaded || loaded !== turn) return;
    const work = activeEntries[loaded.index];
    updateTurn(null);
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
    setIndices((current) => ({ ...current, [activeCategory]: loaded.index }));
    if (table?.fromLink) window.history.replaceState(window.history.state, "", shelfHref(activeCategory, loaded.index));
  }

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (activeCount < 2 || event.pointerType !== "touch" || !event.isPrimary) return;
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
    if (!activeCategory || activeCount < 2) return null;
    const nextIndex = (activeIndex + step + activeCount) % activeCount;
    const work = activeEntries[nextIndex];
    const href = backHref && workPreview?.hrefFor
      ? workPreview.hrefFor(work.product ? { product: work.product } : { photo: work.sample })
      : table?.fromLink && !previewEntry ? shelfHref(activeCategory, nextIndex) : undefined;
    if (href) {
      return <Link href={href} prefetch={false} className={styles.trayArrow} aria-label={label} onNavigate={(event) => { event.preventDefault(); moveSample(step); }}><span aria-hidden="true" /></Link>;
    }
    return <button type="button" className={styles.trayArrow} aria-label={label} onClick={() => moveSample(step)}><span aria-hidden="true" /></button>;
  }

  return <main className={styles.root} dir="rtl" onKeyDown={handleEscape}>
    <div className={styles.scene} data-table-open={tableOpen || undefined} data-shelf-approach={shelfApproach || undefined}>
      <div className={styles.roomView} data-room-art-ready={roomArtReady || undefined} inert={tableOpen || magazineOpen || panelOpen}>
        {showRoomArt && <picture>
          <source media={compactPortraitMedia} type="image/avif" srcSet={`${roomOrigin}${compactPortraitRoom.avif[0]} 460w, ${roomOrigin}${compactPortraitRoom.avif[1]} 768w`} sizes={compactPortraitSizes} />
          <source media={compactPortraitMedia} srcSet={`${roomOrigin}${compactPortraitRoom.webp[0]} 460w, ${roomOrigin}${compactPortraitRoom.webp[1]} 768w`} sizes={compactPortraitSizes} />
          <source media={portraitMedia} type="image/avif" srcSet={`${roomOrigin}${portraitRoom.avif[0]} 460w, ${roomOrigin}${portraitRoom.avif[1]} 768w`} sizes={portraitSizes} />
          <source media={portraitMedia} srcSet={`${roomOrigin}${portraitRoom.webp[0]} 460w, ${roomOrigin}${portraitRoom.webp[1]} 768w`} sizes={portraitSizes} />
          <source media="(max-width: 700px)" srcSet={roomOrigin + roomSmall} />
          <img
            ref={markRoomArtReady}
            onLoad={(event) => markRoomArtReady(event.currentTarget)}
            onError={() => { if (roomOrigin) setUseLocalRoomArt(true); }}
            className={styles.architecture}
            src={roomOrigin + roomLarge}
            srcSet={`${roomOrigin}${roomMedium} 1280w, ${roomOrigin}${roomLarge} 1672w`}
            sizes="100vw"
            width={1672}
            height={942}
            alt="سالن اُرنوا با ویترین مجسمه‌ها کنار اُرُسی رنگی در چپ، درِ سبز خاکستری کارگاه و میز تلفن و ارکیده در گوشهٔ راست"
            loading={tableOpen ? "lazy" : undefined}
            fetchPriority={tableOpen ? "low" : "high"}
          />
        </picture>}
      <Link {...panelLink("/?galleryPanel=studio", "studio")} className={styles.door} data-guide-current={visibleGuideStop === "studio" || undefined} aria-label="ورود به کارگاه طراحی">
        <span className={styles.doorTag} lang="en" dir="ltr" aria-hidden="true">Welcome</span>
      </Link>
      {galleryRoomStands.map((stand, index) => {
        const tier = shelves[index];
        const entries = entriesByCategory[stand.categoryId] ?? [];
        const count = entries.length;
        const mountedIndex = entries.findIndex(({ sample }) => sample?.number === tier.number);

        const tooltip = `${tooltipPrefix}-${stand.id}`;
        return (
          <div
            key={stand.id}
            className={styles.shelf}
            style={{
              "--shelf-column": index % 2,
              "--shelf-top": `${tier.top}%`,
              "--shelf-height": `${tier.height}%`,
              "--portrait-shelf-top": `${tier.portraitTop}%`,
              "--portrait-shelf-height": `${tier.portraitHeight}%`,
              "--compact-shelf-top": `${tier.compactTop}%`,
              "--compact-shelf-height": `${tier.compactHeight}%`,
              "--portrait-work-x": `${tier.portraitWorkX}%`,
              "--desktop-work-x": `${tier.workX}%`,
              "--desktop-work-y": `${tier.workY}%`,
              "--portrait-work-y": `${tier.portraitWorkY}%`,
              "--work-width": `${tier.workWidth}%`,
              "--work-height": `${tier.workHeight}%`,
              "--work-angle": `${tier.angle}deg`,
              animationDelay: `${index * -0.6}s`,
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
              href={count ? shelfHref(stand.categoryId, catalogPending ? 0 : Math.max(0, mountedIndex)) : undefined}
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
                showCategory(stand.categoryId, event.currentTarget, mountedIndex >= 0 ? mountedIndex : undefined);
              }}
            >
              <span className={styles.shelfGlow} aria-hidden="true" />
              {showRoomArt && <GalleryPublicImage
                className={styles.shelfWork}
                data-showcase-work={stand.categoryId}
                src={`/images/ornova/gallery/category-symbols/${stand.categoryId}.webp`}
                width={180}
                height={180}
                loading="eager"
                fetchPriority="low"
                unoptimized
                alt=""
              />}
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
      </div>
      <section className={`${styles.tableView} ${styles.trayViewport}`} inert={!tableOpen || panelOpen} aria-hidden={!tableOpen || panelOpen || undefined} aria-label="نمای نزدیک میز و سینی">
        {tableOpen && <GalleryTrayBackdrop />}
        {tableOpen && <>
          {backHref
            ? <Link {...backTouchHandlers} ref={setBackToGallery} href={backHref} prefetch={false} className={styles.backToGallery} aria-label={backLabel} title={backLabel} onNavigate={(event) => { event.preventDefault(); closeTable(); }}><span aria-hidden="true">←</span></Link>
            : <button {...backTouchHandlers} ref={setBackToGallery} type="button" className={styles.backToGallery} aria-label={backLabel} title={backLabel} onClick={closeTable}><span aria-hidden="true">←</span></button>}
          {activeEntry && <><div className={styles.tableComposition} role="group" aria-label="سینی مخمل آبی افغانی">
            {autoAdvance && <span role="status" className="sr-only">{manualWorkTitle}</span>}
            <div className={styles.tableDisplay} data-tray-category={activeCategory} onPointerDown={startSwipe} onPointerUp={endSwipe} onPointerCancel={() => { swipeStart.current = null; }}>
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
