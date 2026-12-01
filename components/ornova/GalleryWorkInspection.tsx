import { useId, useRef, useState, type CSSProperties, type PointerEvent } from "react";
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
  const touch = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const [opened, setOpened] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const index = photoIndex < photos.length ? photoIndex : 0;
  const activePhoto = photos[index];
  const hasAlbum = photos.length > 1;
  const annotated = index === 0 && fibonacciPhotoSize;

  function movePhoto(step: number) {
    setPhotoIndex((index + photos.length + step) % photos.length);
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
    loading="eager" unoptimized={index === 0} />;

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
        if (hasAlbum && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
          event.preventDefault();
          movePhoto(event.key === "ArrowLeft" ? 1 : -1);
        }
      }}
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
          <button type="button" aria-label="بستن عکس اثر" onClick={() => dialog.current?.close()}>×</button>
        </header>
        {annotated ? <figure className={styles.fibonacciPhoto}>
          <div className={styles.fibonacciPhotoImage} style={{
            "--photo-width": annotated[0],
            "--photo-height": annotated[1],
          } as CSSProperties}>
            {fullPhoto}
            <svg className={styles.fibonacciArrow} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path d="M 71,36 H 63 L 54,42 M 57.1,41.7 L 54,42 L 55.2,39.5" vectorEffect="non-scaling-stroke" />
              <path d="M 35,51 H 42 L 50.2,46.6 M 47,46.7 L 50.2,46.6 L 48.8,49" vectorEffect="non-scaling-stroke" />
            </svg>
            <span className={styles.fibonacciArrowLabel} data-label="name" dir="rtl" aria-hidden="true">پلاک نام</span>
            <span className={styles.fibonacciArrowLabel} data-label="birth-day" dir="rtl" aria-hidden="true">عدد روز تولد</span>
          </div>
          <figcaption id={noteId}>نام به خط میخی روی پلاک می‌آید و عدد روز تولد کنار پلاک به‌صورت برجسته درج می‌شود.</figcaption>
        </figure> : <div className={styles.workPhotoFrame}>
          {fullPhoto}
        </div>}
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
