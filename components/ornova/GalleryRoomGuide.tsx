import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import styles from "./GalleryRoomGuide.module.css";

const stops = [
  { id: "showcase", name: "ویترین", instruction: "مجسمهٔ دستهٔ دلخواهت را انتخاب کن تا آثارش روی سینی نمایش داده شوند." },
  { id: "magazine", name: "مجلهٔ مجموعه‌ها", instruction: "مجله را باز کن و با نشانک‌ها به دسته یا مجموعهٔ دلخواهت برو." },
  { id: "cashier", name: "صندوق", instruction: "انتخاب‌ها، رسیدها و فاکتورهای سفارش را در صندوق ببین." },
  { id: "phone", name: "تلفن گالری", instruction: "روی تلفن بزن تا دفترچهٔ تماس اُرنوا باز شود." },
  { id: "studio", name: "کارگاه", instruction: "از این در به دفتر شخصی‌ات برو یا ایدهٔ یک جواهر را ثبت کن." },
] as const;

export type GalleryGuideStop = (typeof stops)[number]["id"];
const storageKey = "ornova.gallery.guide.v1";
const changeEvent = "ornova:gallery-guide-change";
let lastStep = -2;

function subscribe(listener: () => void) {
  window.addEventListener(changeEvent, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(changeEvent, listener);
    window.removeEventListener("storage", listener);
  };
}

function getStep() {
  let saved: string | null;
  try {
    saved = window.localStorage.getItem(storageKey);
  } catch {
    return lastStep;
  }
  if (saved === null) return lastStep;
  const step = Number(saved);
  return Number.isInteger(step) && step >= 0 && step <= stops.length ? step : 0;
}

function setStep(step: number) {
  lastStep = step;
  try {
    window.localStorage.setItem(storageKey, String(step));
  } catch {
    // Keep the guide usable for the current visit when storage is unavailable.
  }
  window.dispatchEvent(new Event(changeEvent));
}

export function useGalleryRoomGuide() {
  const step = useSyncExternalStore(subscribe, getStep, () => -1);
  return {
    step,
    welcome: step === -2,
    stop: stops[step]?.id,
    follow(stop: GalleryGuideStop) {
      const current = getStep();
      if (stops[current]?.id === stop) setStep(current + 1);
    },
    dismiss() {
      if (!stops[getStep()]) return false;
      setStep(stops.length);
      return true;
    },
  };
}

export function GalleryWelcome() {
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);

  return <dialog ref={dialog} className={styles.welcome} aria-labelledby="gallery-welcome-title" onCancel={(event) => {
    event.preventDefault();
    setStep(stops.length);
  }}>
    <h1 id="gallery-welcome-title">به گالری اُرنوا خوش آمدی</h1>
    <p>اینجا می‌توانی جواهرات نقره را از نزدیک ببینی و برای اثر دلخواهت سفارش ثبت کنی.</p>
    <ol>
      <li>در ویترین، یکی از دسته‌ها را انتخاب کن.</li>
      <li>روی سینی، آثار را ورق بزن و برای دیدن عکس بزرگ‌تر روی اثر بزن.</li>
      <li>«ثبت سفارش» را بزن و درخواستت را از دفتر شخصی پیگیری کن.</li>
    </ol>
    <div className={styles.welcomeActions}>
      <button type="button" autoFocus onClick={() => setStep(0)}>ورود به گالری</button>
      <button type="button" onClick={() => setStep(stops.length)}>بدون راهنما ادامه بده</button>
    </div>
    <div className="mt-3 flex flex-wrap gap-x-4 text-xs text-graphite">
      <Link href="/privacy" className="inline-flex min-h-9 items-center underline underline-offset-4">حریم خصوصی</Link>
      <Link href="/terms" className="inline-flex min-h-9 items-center underline underline-offset-4">شرایط سفارش</Link>
    </div>
  </dialog>;
}

function placeGuideNote(note: HTMLElement, room: HTMLElement, targets: HTMLElement[], stop: GalleryGuideStop) {
  const box = room.getBoundingClientRect();
  const scaleX = box.width / room.clientWidth;
  const scaleY = box.height / room.clientHeight;
  if (!scaleX || !scaleY) return;
  const rects = targets.map((target) => target.getBoundingClientRect());
  const left = (Math.min(...rects.map((rect) => rect.left)) - box.left) / scaleX;
  const right = (Math.max(...rects.map((rect) => rect.right)) - box.left) / scaleX;
  const top = (Math.min(...rects.map((rect) => rect.top)) - box.top) / scaleY;
  const bottom = (Math.max(...rects.map((rect) => rect.bottom)) - box.top) / scaleY;
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  const gutter = 9;
  const gap = 12;
  const minX = Math.max(0, -box.left / scaleX) + gutter;
  const minY = Math.max(0, -box.top / scaleY) + gutter;
  const maxX = Math.min(room.clientWidth, (window.innerWidth - box.left) / scaleX) - gutter;
  const maxY = Math.min(room.clientHeight, (window.innerHeight - box.top) / scaleY) - gutter;
  const width = note.offsetWidth;
  const height = note.offsetHeight;
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
  const options = {
    right: { x: right + gap, y: centerY - height / 2, free: maxX - right - gap - width },
    left: { x: left - gap - width, y: centerY - height / 2, free: left - gap - width - minX },
    above: { x: centerX - width / 2, y: top - gap - height, free: top - gap - height - minY },
    below: { x: centerX - width / 2, y: bottom + gap, free: maxY - bottom - gap - height },
  };
  const narrowShowcase = stop === "showcase" && window.innerWidth <= 700;
  const order = narrowShowcase ? ["below", "right", "above", "left"] as const
    : stop === "phone" ? ["left", "above", "below", "right"] as const
    : stop === "magazine" ? ["right", "above", "left", "below"] as const
    : stop === "studio" ? ["right", "left", "above", "below"] as const
    : ["right", "above", "below", "left"] as const;
  const side = order.find((candidate) => options[candidate].free >= 0)
    ?? order.reduce((best, candidate) => options[candidate].free > options[best].free ? candidate : best);
  const x = clamp(options[side].x, minX, maxX - width);
  const y = clamp(options[side].y, minY, maxY - height);
  note.style.left = x + "px";
  note.style.top = y + "px";
  note.style.setProperty("--tip-x", clamp(centerX - x, 12, width - 12) + "px");
  note.style.setProperty("--tip-y", clamp(centerY - y, 12, height - 12) + "px");
  note.dataset.side = side;
}

export function GalleryRoomGuide({ step }: { step: number }) {
  const primaryControl = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const note = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const card = note.current;
    const room = card?.parentElement;
    const stop = stops[step]?.id;
    if (!card || !room || !stop) return;
    const targets = Array.from(room.querySelectorAll<HTMLElement>('[data-guide-current="true"]'));
    if (!targets.length) return;
    const move = () => placeGuideNote(card, room, targets, stop);
    move();
    const observer = new ResizeObserver(move);
    observer.observe(room);
    observer.observe(card);
    targets.forEach((target) => observer.observe(target));
    window.addEventListener("resize", move);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", move);
    };
  }, [step]);
  useEffect(() => {
    if (!restoreFocus.current) return;
    restoreFocus.current = false;
    primaryControl.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    const card = note.current;
    if (!card || !stops[step] || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: number;
    const pause = () => window.clearTimeout(timer);
    const resume = () => {
      pause();
      if (document.hidden || card.matches(":hover, :focus-within")) return;
      timer = window.setTimeout(() => setStep(step + 1), 9500);
    };
    resume();
    card.addEventListener("pointerenter", pause);
    card.addEventListener("pointerleave", resume);
    card.addEventListener("focusin", pause);
    card.addEventListener("focusout", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      pause();
      card.removeEventListener("pointerenter", pause);
      card.removeEventListener("pointerleave", resume);
      card.removeEventListener("focusin", pause);
      card.removeEventListener("focusout", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [step]);

  function switchGuide(next: number) {
    restoreFocus.current = true;
    setStep(next);
  }

  if (step < 0) return null;
  const stop = stops[step];
  if (!stop) {
    return <button ref={primaryControl} type="button" className={styles.replay} aria-label="راهنمای بازدید" onClick={() => switchGuide(0)}><span>راهنمای بازدید</span></button>;
  }
  const isLast = step === stops.length - 1;

  return (
    <aside ref={note} className={styles.note} data-guide-stop={stop.id} aria-label="راهنمای بازدید">
      <div aria-live="polite" aria-atomic="true">
        <h2>{stop.name}</h2>
        <p>{stop.instruction}</p>
      </div>
      <div className={styles.controls}>
        <button ref={primaryControl} type="button" onClick={() => isLast ? switchGuide(stops.length) : setStep(step + 1)}>{isLast ? "پایان راهنما" : "بخش بعدی"}</button>
        <button type="button" aria-disabled={step === 0 || undefined} onClick={() => { if (step > 0) setStep(step - 1); }}>قبلی</button>
        {!isLast && <button type="button" onClick={() => switchGuide(stops.length)}>رد کردن راهنما</button>}
      </div>
    </aside>
  );
}
