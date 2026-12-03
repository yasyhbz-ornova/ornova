"use client";

import { useState } from "react";

export function PostalTrackingNotice({ code }: { code: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return <section aria-label="رهگیری پستی" className="grid gap-2 rounded-md border border-silver bg-ivory/70 px-4 py-3 text-sm">
    <h4 className="font-semibold text-sapphire">کد رهگیری پستی</h4>
    <bdi dir="ltr" className="w-fit max-w-full select-all break-all font-mono tabular-nums text-graphite">{code}</bdi>
    <div className="flex flex-wrap gap-x-4">
      <button type="button" className="min-h-11 text-sapphire underline underline-offset-4" onClick={copy}>کپی کد رهگیری</button>
      <a className="inline-flex min-h-11 items-center text-sapphire underline underline-offset-4" href="https://tracking.post.ir/" target="_blank" rel="noreferrer">رهگیری در سایت پست <span aria-hidden="true">↗</span></a>
    </div>
    {copied !== null && <p role="status">{copied ? "کد کپی شد." : "کد را از همین برگه انتخاب و کپی کنید."}</p>}
  </section>;
}
