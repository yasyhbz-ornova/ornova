"use client";

import { type FormEvent, useRef, useState } from "react";
import { isPostalTracking, normalizePostalCode } from "@/lib/account/postal-tracking";

export function PostalTrackingEditor({ inquiryId, initialCode }: { inquiryId: string; initialCode: string }) {
  const [code, setCode] = useState(initialCode);
  const [saved, setSaved] = useState(initialCode);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ message: string; error: boolean } | null>(null);
  const busy = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const normalized = normalizePostalCode(code);
    if (!normalized) {
      setResult({ message: "شمارهٔ روی رسید پست را به‌صورت عدد وارد کنید.", error: true });
      return;
    }
    busy.current = true;
    setPending(true);
    setResult(null);
    try {
      const response = await fetch("/api/admin/finance/tracking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inquiryId, code: normalized }),
      });
      if (!response.ok) throw new Error();
      const { tracking } = await response.json();
      if (!isPostalTracking(tracking) || tracking.inquiry_id !== inquiryId || tracking.tracking_code !== normalized) throw new Error();
      setCode(tracking.tracking_code);
      setSaved(tracking.tracking_code);
      setResult({ message: "کد ذخیره شد و در دفتر مشتری دیده می‌شود.", error: false });
    } catch {
      setResult({ message: "ذخیرهٔ کد تأیید نشد. شماره و اتصال را بررسی کنید.", error: true });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return <section className="mt-7 rounded-lg border border-silver bg-ivory-soft p-5" aria-labelledby="postal-editor-title">
    <h2 className="text-xl text-graphite" id="postal-editor-title">ارسال پستی</h2>
    <form className="mt-3 grid gap-3" onSubmit={submit}>
      <label className="grid gap-1 text-sm">کد رهگیری روی رسید پست
        <input type="text" dir="ltr" inputMode="numeric" autoComplete="off" maxLength={80}
          className="min-h-11 w-full max-w-sm border border-silver bg-ivory px-3 text-left" value={code}
          onChange={(event) => { setCode(event.target.value); setResult(null); }} required disabled={pending} />
      </label>
      <button type="submit" className="min-h-11 w-fit rounded-md bg-sapphire px-4 text-sm text-ivory disabled:bg-silver/50 disabled:text-graphite/70" disabled={pending || normalizePostalCode(code) === saved}>{pending ? "در حال ذخیره…" : saved ? "به‌روزرسانی کد رهگیری" : "ثبت کد رهگیری"}</button>
      {result && <p role={result.error ? "alert" : "status"} className="text-sm leading-7">{result.message}</p>}
    </form>
  </section>;
}
