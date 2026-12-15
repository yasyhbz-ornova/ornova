"use client";

import { useRef, useState } from "react";
import { postalEventsSchema, postalLookupEnabled, type PostalEvent } from "@/lib/account/postal-lookup";

export function PostalTrackingNotice({ code, inquiryId }: { code: string; inquiryId: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const [events, setEvents] = useState<PostalEvent[]>([]);
  const [message, setMessage] = useState("");
  const [checking, setChecking] = useState(false);
  const requestInFlight = useRef(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function checkStatus() {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    setChecking(true);
    setMessage("");
    try {
      const response = await fetch("/api/account/postal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "tracking", inquiryId }),
        signal: AbortSignal.timeout(12_000),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(typeof result.error === "string" ? result.error : "استعلام مرسوله انجام نشد.");
        return;
      }
      setEvents(postalEventsSchema.parse(result.events));
      setMessage("وضعیت مرسوله به‌روز شد.");
    } catch {
      setMessage("استعلام مرسوله انجام نشد. می‌توانید آن را در سایت پست بررسی کنید.");
    } finally {
      requestInFlight.current = false;
      setChecking(false);
    }
  }

  return <section aria-label="رهگیری پستی" className="grid gap-2 rounded-md border border-silver bg-ivory/70 px-4 py-3 text-sm">
    <h4 className="font-semibold text-sapphire">کد رهگیری پستی</h4>
    <bdi dir="ltr" className="w-fit max-w-full select-all break-all font-mono tabular-nums text-graphite">{code}</bdi>
    <div className="flex flex-wrap gap-x-4">
      {postalLookupEnabled && <button type="button" disabled={checking} className="min-h-11 text-sapphire underline underline-offset-4 disabled:opacity-60" onClick={checkStatus}>{checking ? "در حال استعلام…" : "بررسی وضعیت مرسوله"}</button>}
      <button type="button" className="min-h-11 text-sapphire underline underline-offset-4" onClick={copy}>کپی کد رهگیری</button>
      <a className="inline-flex min-h-11 items-center text-sapphire underline underline-offset-4" href="https://tracking.post.ir/" target="_blank" rel="noreferrer">رهگیری در سایت پست <span aria-hidden="true">↗</span></a>
    </div>
    {copied !== null && <p role="status">{copied ? "کد کپی شد." : "کد را از همین برگه انتخاب و کپی کنید."}</p>}
    {message && <p role="status">{message}</p>}
    {events.length > 0 && <ol aria-label="آخرین رویدادهای مرسوله" className="grid gap-2 border-t border-silver pt-3">
      {events.map(({ date, time, event }, index) => <li key={`${date}-${time}-${index}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className={index === 0 ? "font-semibold text-sapphire" : ""}>{event}</span>
        <bdi dir="ltr" className="text-xs text-graphite/70">{date} {time}</bdi>
      </li>)}
    </ol>}
  </section>;
}
