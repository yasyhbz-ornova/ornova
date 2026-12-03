"use client";

import { useEffect, useState } from "react";

export function SettledInvoiceLink({ inquiryId, className }: { inquiryId: string; className?: string }) {
  const url = `/api/account/inquiries/${encodeURIComponent(inquiryId)}/invoice`;
  const [availableUrl, setAvailableUrl] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    void fetch(url, { method: "HEAD", cache: "no-store", signal: controller.signal }).then((response) => {
      if (!controller.signal.aborted) setAvailableUrl(response.ok ? url : undefined);
    }).catch(() => {
      if (!controller.signal.aborted) setAvailableUrl(undefined);
    });
    return () => controller.abort();
  }, [url]);

  if (availableUrl !== url) return null;
  return <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
    <a className={className} href={url} target="_blank" rel="noreferrer">دیدن فاکتور تسویه <span aria-hidden="true">↗</span></a>
    <a className="inline-flex min-h-11 items-center text-sm text-sapphire underline underline-offset-4" href={`${url}?download=1`}>دانلود فاکتور تسویه</a>
  </div>;
}
