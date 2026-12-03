import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { GalleryPublicImage } from "./GalleryTray";
import styles from "./GalleryShowcaseConcept.module.css";

const photoNumber = new Intl.NumberFormat("fa-IR");

export function GalleryWorkInspection({ name, trayImage, photos, fibonacciPhotoSize, blockClick, onHoverChange, onOpenChange }: {
  name: string;
  trayImage: string;
  photos: readonly { src: string; alt: string; label: string }[];
  fibonacciPhotoSize?: readonly [width: number, height: number];
  blockClick: () => boolean;
  onHoverChange: (active: boolean) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const dialogId = useId();
  const noteId = useId();
  const button = useRef<HTMLAnchorElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const photoViewport = useRef<HTMLDivElement>(null);
  const touch = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const photoGesture = useRef<{ pointerId: number; x: number; y: number; left: number; top: number } | null>(null);
  const [opened, setOpened] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [magnified, setMagnified] = useState(false);
  const index = photoIndex < photos.length ? photoIndex : 0;
  const activePhoto = photos[index];
  const hasAlbum = photos.length > 1;
  const annotated = index === 0 && fibonacciPhotoSize;

  useLayoutEffect(() => {
    const viewport = photoViewport.current;
    if (!opened || !viewport) return;
    viewport.scrollTo({
      left: magnified ? (viewport.scrollWidth - viewport.clientWidth) / 2 : 0,
      top: magnified ? (viewport.scrollHeight - viewport.clientHeight) / 2 : 0,
    });
    if (magnified) viewport.focus({ preventScroll: true });
  }, [magnified, opened]);

  function movePhoto(step: number) {
    photoGesture.current = null;
    setMagnified(false);
    setPhotoIndex((index + photos.length + step) % photos.length);
  }

  function startPhotoGesture(event: PointerEvent<HTMLDivElement>) {
    const canDrag = magnified && event.pointerType === "mouse" && event.button === 0;
    const canSwipe = !magnified && hasAlbum && event.pointerType === "touch";
    if (!event.isPrimary || (!canDrag && !canSwipe)) return;
    const viewport = event.currentTarget;
    photoGesture.current = {
      pointerId: event.pointerId, x: event.clientX, y: event.clientY,
      left: viewport.scrollLeft, top: viewport.scrollTop,
    };
    if (canDrag) viewport.setPointerCapture(event.pointerId);
  }

  function dragMagnifiedPhoto(event: PointerEvent<HTMLDivElement>) {
    const start = photoGesture.current;
    if (!magnified || start?.pointerId !== event.pointerId) return;
    event.currentTarget.scrollTo({
      left: start.left + start.x - event.clientX,
      top: start.top + start.y - event.clientY,
    });
  }

  function finishPhotoGesture(event: PointerEvent<HTMLDivElement>) {
    const start = photoGesture.current;
    if (start?.pointerId !== event.pointerId) return;
    photoGesture.current = null;
    if (magnified) return;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (Math.abs(x) >= 40 && Math.abs(y) <= Math.abs(x) * .65) movePhoto(x < 0 ? 1 : -1);
  }

  function showLens(visible: boolean) {
    const circle = lens.current;
    if (!circle || circle.hasAttribute("data-visible") === visible) return;
    circle.toggleAttribute("data-visible", visible);
    onHoverChange(visible);
  }

  function openPhoto() {
    if (!dialog.current?.showModal || dialog.current.open) return;
    showLens(false);
    photoGesture.current = null;
    setMagnified(false);
    setPhotoIndex(0);
    dialog.current.showModal();
    onOpenChange(true);
    setOpened(true);
  }

  function moveLens(event: PointerEvent<HTMLAnchorElement>) {
    const source = button.current?.querySelector("img");
    const circle = lens.current;
    if (!circle || !source || !source.naturalWidth || event.pointerType !== "mouse") return;

    const box = source.getBoundingClientRect();
    const scale = Math.min(box.width / source.naturalWidth, box.height / source.naturalHeight);
    const width = source.naturalWidth * scale;
    const height = source.naturalHeight * scale;
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const imageX = x - (box.width - width) / 2;
    const imageY = y - (box.height - height) / 2;
    const inside = imageX >= 0 && imageX <= width && imageY >= 0 && imageY <= height;
    showLens(inside);
    if (!inside) return;

    const zoom = Math.min(2.65, Math.max(1.45, 1 / scale));
    const radius = circle.offsetWidth / 2;
    circle.style.left = x + "px";
    circle.style.top = y + "px";
    if (circle.dataset.image !== source.currentSrc) {
      circle.style.backgroundImage = "url(" + JSON.stringify(source.currentSrc) + ")";
      circle.dataset.image = source.currentSrc;
    }
    circle.style.backgroundSize = width * zoom + "px " + height * zoom + "px";
    circle.style.backgroundPosition = radius - imageX * zoom + "px " + (radius - imageY * zoom) + "px";
  }

  const fullPhoto = opened && <GalleryPublicImage key={activePhoto.src} src={activePhoto.src} alt={activePhoto.alt} fill
    sizes={annotated ? "(max-width: 700px) 95vw, 540px" : "(max-width: 700px) 95vw, 920px"}
    loading="eager" unoptimized={index === 0 || magnified} draggable={false} />;
  const viewport = <div
    ref={photoViewport}
    className={annotated ? styles.fibonacciPhotoImage : styles.workPhotoFrame}
    style={annotated ? { "--photo-width": annotated[0], "--photo-height": annotated[1] } as CSSProperties : undefined}
    data-photo-viewport
    data-magnified={magnified || undefined}
    tabIndex={magnified ? 0 : undefined}
    role={magnified ? "region" : undefined}
    aria-label={magnified ? "عکس بزرگ‌شدهٔ اثر" : undefined}
    onPointerDown={startPhotoGesture}
    onPointerMove={dragMagnifiedPhoto}
    onPointerUp={finishPhotoGesture}
    onPointerCancel={() => { photoGesture.current = null; }}
    onLostPointerCapture={() => { photoGesture.current = null; }}
  >
    <div className={styles.workPhotoCanvas}>
      {fullPhoto}
      {annotated && <>
        <svg className={styles.fibonacciArrow} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M 71,36 H 63 L 54,42 M 57.1,41.7 L 54,42 L 55.2,39.5" vectorEffect="non-scaling-stroke" />
          <path d="M 35,51 H 42 L 50.2,46.6 M 47,46.7 L 50.2,46.6 L 48.8,49" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className={styles.fibonacciArrowLabel} data-label="name" dir="rtl" aria-hidden="true">پلاک نام</span>
        <span className={styles.fibonacciArrowLabel} data-label="birth-day" dir="rtl" aria-hidden="true">عدد روز تولد</span>
      </>}
    </div>
  </div>;

  return <>
    <a
      ref={button}
      href={photos[0].src}
      className={styles.inspectWork}
      aria-label={"نمای نزدیک " + name}
      aria-haspopup="dialog"
      onPointerMove={moveLens}
      onPointerLeave={() => showLens(false)}
      onPointerDown={(event) => {
        if (event.pointerType === "touch" && event.isPrimary) {
          touch.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
        }
      }}
      onPointerCancel={() => { touch.current = null; }}
      onPointerUp={(event) => {
        const start = touch.current;
        touch.current = null;
        if (start?.pointerId === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 12) {
          openPhoto();
        }
      }}
      onClick={(event) => {
        if (blockClick()) {
          event.preventDefault();
          return;
        }
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.current?.showModal) return;
        event.preventDefault();
        openPhoto();
      }}
    >
      <GalleryPublicImage src={trayImage} alt={name} fill sizes="(max-width: 700px) 240px, 384px" loading="eager" unoptimized />
      <span ref={lens} className={styles.workLens} aria-hidden="true" />
    </a>
    <dialog
      ref={dialog}
      className={styles.workPhotoDialog}
      aria-labelledby={dialogId}
      aria-describedby={annotated ? noteId : undefined}
      data-fibonacci={Boolean(fibonacciPhotoSize) || undefined}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
        if (hasAlbum && !magnified && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
          event.preventDefault();
          movePhoto(event.key === "ArrowLeft" ? 1 : -1);
        }
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onPointerCancel={(event) => event.stopPropagation()}
      onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      onClose={(event) => {
        if (event.currentTarget.open) return;
        onOpenChange(false);
        setOpened(false);
        button.current?.focus();
      }}
    >
      <div className={styles.workPhotoBody} data-album={hasAlbum || undefined}>
        <header>
          <h2 id={dialogId}>{name}</h2>
          <div className={styles.workPhotoTools}>
            <button type="button" aria-label="بزرگ‌نمایی عکس" aria-pressed={magnified} onClick={() => setMagnified(!magnified)}>{magnified ? "−" : "+"}</button>
            <button type="button" aria-label="بستن عکس اثر" autoFocus onClick={() => dialog.current?.close()}>×</button>
          </div>
        </header>
        {annotated ? <figure className={styles.fibonacciPhoto}>
          {viewport}
          <figcaption id={noteId}>نام به خط میخی روی پلاک می‌آید و عدد روز تولد کنار پلاک به‌صورت برجسته درج می‌شود.</figcaption>
        </figure> : viewport}
        {hasAlbum && <div className={styles.workPhotoControls} role="group" aria-label="عکس‌های اثر">
          <button type="button" aria-label="عکس قبلی اثر" onClick={() => movePhoto(-1)}><span aria-hidden="true">→</span></button>
          <p aria-live="polite">
            {activePhoto.label}
            <small>{photoNumber.format(index + 1)} از {photoNumber.format(photos.length)}</small>
          </p>
          <button type="button" aria-label="عکس بعدی اثر" onClick={() => movePhoto(1)}><span aria-hidden="true">←</span></button>
        </div>}
      </div>
    </dialog>
  </>;
}
