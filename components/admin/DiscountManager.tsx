"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { toLatinDigits } from "@/lib/auth/inputs";

type Discount = { code: string; percent: number; active: boolean };
const empty = { code: "", percent: "", active: true };
const fieldClass = "min-h-11 min-w-0 border border-silver bg-ivory px-3 text-left focus-visible:outline-2 focus-visible:outline-sapphire";
const percentFormat = new Intl.NumberFormat("fa-IR", { style: "percent" });

export function DiscountManager() {
  const [codes, setCodes] = useState<Discount[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    const abort = new AbortController();
    void fetch("/api/discounts", { signal: abort.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (!abort.signal.aborted) setCodes(result.codes);
      })
      .catch(() => { if (!abort.signal.aborted) setMessage("فهرست کدها فعلاً در دسترس نیست."); });
    return () => abort.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!codes || busy.current) return;
    const raw = toLatinDigits(form.percent).trim();
    if (!/^[1-9]\d?$/.test(raw)) { setMessage("درصد باید عدد صحیحی از ۱ تا ۹۹ باشد."); return; }
    const visibleCode = form.code.trim().toUpperCase();
    if (!editing && codes.some((entry) => entry.code === visibleCode)) { setMessage("این کد وجود دارد. برای ویرایش آن را از فهرست انتخاب کنید."); return; }
    busy.current = true;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operation: "save", code: visibleCode, percent: Number(raw), active: form.active }),
      });
      if (!response.ok) throw new Error();
      const result = await response.json() as { code: Discount };
      setCodes((current) => [...(current ?? []).filter((entry) => entry.code !== result.code.code), result.code].sort((a,b) => a.code.localeCompare(b.code)));
      setForm(empty);
      setEditing(false);
      setMessage("کد تخفیف ذخیره شد.");
    } catch { setMessage("ذخیره تأیید نشد. قالب کد و اتصال را بررسی کنید."); }
    finally { busy.current = false; setPending(false); }
  }

  return <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
    <section className="space-y-2" aria-label="فهرست کدهای تخفیف">
      {codes === null && !message && <p role="status">در حال دریافت کدها…</p>}
      {codes?.length === 0 && <p>هنوز کدی ثبت نشده است.</p>}
      {codes?.map((entry) => <button key={entry.code} type="button" className="flex min-h-11 w-full flex-wrap justify-between gap-2 rounded-md border border-silver p-3 text-sm hover:border-sapphire" disabled={pending} onClick={() => { setEditing(true); setForm({ ...entry, percent: String(entry.percent) }); setMessage(""); }}>
        <bdi dir="ltr">{entry.code}</bdi><span>{percentFormat.format(entry.percent / 100)}</span><span>{entry.active ? "فعال" : "غیرفعال"}</span>
      </button>)}
    </section>
    <form onSubmit={submit} aria-label="تنظیم کد تخفیف" className="space-y-3 rounded-lg border border-silver p-4">
      <fieldset disabled={codes === null || pending} className="grid gap-3">
        <legend className="mb-3 text-sapphire">{editing ? "ویرایش کد" : "کد تازه"}</legend>
        <label className="grid gap-1 text-sm">کد<input className={fieldClass} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} dir="ltr" autoComplete="off" minLength={3} maxLength={32} readOnly={editing} required /></label>
        <label className="grid gap-1 text-sm">درصد تخفیف<input className={fieldClass} value={form.percent} onChange={(event) => setForm({ ...form, percent: event.target.value })} dir="ltr" inputMode="numeric" maxLength={2} required /></label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} />کد فعال است</label>
        <div className="flex flex-wrap gap-4">
          <button type="submit" className="min-h-11 rounded-full bg-sapphire px-5 text-sm text-ivory">{pending ? "در حال ذخیره…" : "ذخیرهٔ کد"}</button>
          {editing && <button type="button" className="min-h-11 px-2 text-sm text-sapphire underline underline-offset-4" onClick={() => { setEditing(false); setForm(empty); }}>کد تازه</button>}
        </div>
      </fieldset>
      {message && <p role="status" className="text-sm leading-7">{message}</p>}
    </form>
  </div>;
}
