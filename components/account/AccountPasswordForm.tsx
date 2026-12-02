"use client";

import { type FormEvent, useRef, useState } from "react";
import { toLatinDigits } from "@/lib/auth/inputs";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const fieldClass = "w-full border-b border-silver bg-transparent px-1 py-3 text-left outline-none focus:border-sapphire";
const linkClass = "min-h-11 w-fit text-sm text-sapphire underline underline-offset-4";

export function AccountPasswordForm({ userId }: { userId: string }) {
  const [pending, setPending] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const [needsCurrent, setNeedsCurrent] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);
  const busy = useRef(false);

  async function run(action: "save" | "send", form?: HTMLFormElement) {
    if (busy.current) return;
    const values = form ? new FormData(form) : null;
    const password = String(values?.get("password") ?? "");
    const currentPassword = String(values?.get("current") ?? "");
    const nonce = toLatinDigits(String(values?.get("nonce") ?? "")).trim();
    if (action === "save" && (password.length < 12 || password !== values?.get("confirm"))) {
      setFeedback({ error: true, text: "رمز باید دست‌کم ۱۲ نویسه داشته باشد و با تکرار آن یکسان باشد." });
      return;
    }
    busy.current = true;
    setPending(true);
    setFeedback(null);
    try {
      const client = createSupabaseBrowserClient();
      const { data: { user }, error: sessionError } = await client.auth.getUser();
      if (sessionError || user?.id !== userId) {
        setFeedback({ error: true, text: "نشست حساب تغییر کرده است. دوباره وارد حساب شوید." });
        return;
      }
      if (action === "send") {
        const { error } = await client.auth.reauthenticate();
        if (error) throw error;
        setFeedback({ error: false, text: "کد تأیید برای راه ارتباطی تأییدشدهٔ حساب ارسال شد." });
        return;
      }
      const { error } = await client.auth.updateUser({
        password, ...(nonce ? { nonce } : {}), ...(currentPassword ? { current_password: currentPassword } : {}),
      });
      if (error?.code === "reauthentication_needed" || error?.code === "reauthentication_not_valid") {
        setNeedsCode(true);
        setFeedback({ error: true, text: "برای ذخیرهٔ رمز، کد تأیید را دریافت و وارد کنید." });
        return;
      }
      if (error?.code === "current_password_required" || error?.code === "invalid_credentials") {
        setNeedsCurrent(true);
        setFeedback({ error: true, text: "رمز فعلی حساب را وارد و دوباره بررسی کنید." });
        return;
      }
      if (error?.code === "same_password") {
        setFeedback({ error: true, text: "یک رمز متفاوت از رمز فعلی انتخاب کنید." });
        return;
      }
      if (error) throw error;
      form?.reset();
      setNeedsCode(false);
      setNeedsCurrent(false);
      setFeedback({ error: false, text: "رمز ورود ذخیره شد. اکنون می‌توانید با ایمیل و این رمز وارد شوید." });
    } catch {
      setFeedback({ error: true, text: action === "send" ? "ارسال کد تأیید نشد. کمی بعد دوباره تلاش کنید." : "ذخیرهٔ رمز تأیید نشد. رمز و اتصال را بررسی کنید." });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run("save", event.currentTarget);
  }

  return <details className="border-t border-silver py-3">
    <summary className="min-h-11 cursor-pointer py-2 text-sm text-sapphire">تنظیم یا تغییر رمز ورود</summary>
    <form onSubmit={submit} aria-label="تغییر رمز ورود" className="grid gap-3 py-2">
      <fieldset disabled={pending} className="grid min-w-0 gap-3">
        {needsCurrent && <label className="grid gap-1 text-sm">رمز فعلی<input className={fieldClass} name="current" type="password" dir="ltr" autoComplete="current-password" maxLength={128} required /></label>}
        <label className="grid gap-1 text-sm">رمز جدید<input className={fieldClass} name="password" type="password" dir="ltr" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
        <label className="grid gap-1 text-sm">تکرار رمز جدید<input className={fieldClass} name="confirm" type="password" dir="ltr" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
        {needsCode && <div className="grid gap-2">
          <button type="button" className={linkClass} onClick={() => void run("send")}>دریافت کد تأیید</button>
          <label className="grid gap-1 text-sm">کد تأیید<input className={fieldClass} name="nonce" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={12} required /></label>
        </div>}
        <button type="submit" className="min-h-11 w-fit rounded-full bg-sapphire px-5 text-sm text-ivory disabled:opacity-60">{pending ? "در حال بررسی…" : "ذخیرهٔ رمز"}</button>
      </fieldset>
      {feedback && <p role={feedback.error ? "alert" : "status"} className="text-sm leading-7 text-sapphire">{feedback.text}</p>}
    </form>
  </details>;
}
