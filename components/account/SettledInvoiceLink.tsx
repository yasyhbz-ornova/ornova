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
  return <a className={className} href={`${url}?download=1`}>دانلود فاکتور تسویه</a>;
}
