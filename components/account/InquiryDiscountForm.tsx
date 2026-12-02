"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";

export function InquiryDiscountForm({ inquiryId }: { inquiryId: string }) {
  const [code, setCode] = useState("");
  const [saved, setSaved] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const sending = useRef(false);

  useEffect(() => {
    const request = new AbortController();
    void fetch(`/api/discounts?inquiry=${inquiryId}`, { cache: "no-store", signal: request.signal })
      .then(async (response) => response.ok ? response.json() : null)
      .then((result) => { if (!request.signal.aborted && !sending.current && typeof result?.code === "string") setSaved(result.code); })
      .catch(() => undefined);
    return () => request.abort();
  }, [inquiryId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operation: "assign", code, inquiryId }),
      });
      if (response.status === 422) { setMessage("کد پیدا نشد یا دیگر برای این سفارش قابل ثبت نیست."); return; }
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (typeof result.code !== "string") throw new Error();
      setSaved(result.code);
      setCode("");
      setMessage("کد برای بازبینی در پیشنهاد قیمت ثبت شد.");
    } catch { setMessage("ثبت کد تأیید نشد. کمی بعد دوباره تلاش کنید."); }
    finally { sending.current = false; setPending(false); }
  }

  return <details className="border-t border-silver py-2">
    <summary className="min-h-11 cursor-pointer py-2 text-sm text-sapphire">کد تخفیف سفارش</summary>
    <form onSubmit={submit} className="grid gap-3 text-sm">
      {saved && <p>کد ثبت‌شده <bdi dir="ltr">{saved}</bdi></p>}
      <label className="grid gap-1">کد تخفیف<input required value={code} onChange={(event) => setCode(event.target.value)} minLength={3} maxLength={32} dir="ltr" autoComplete="off" disabled={pending} className="min-h-11 border border-silver bg-ivory px-3 text-left" /></label>
      <button type="submit" className="min-h-11 w-fit px-3 text-sapphire underline underline-offset-4" disabled={pending}>{pending ? "در حال ثبت…" : "ثبت کد برای این سفارش"}</button>
      {message && <p role="status">{message}</p>}
    </form>
  </details>;
}
