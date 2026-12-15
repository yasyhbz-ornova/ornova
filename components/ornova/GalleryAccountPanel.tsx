"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { signOutCurrentSession } from "@/app/account/actions";
import { MagicLinkForm } from "@/components/auth/MagicLinkForm";
import { AccountPasswordForm } from "@/components/account/AccountPasswordForm";
import { ProfileForm } from "@/components/account/ProfileForm";
import { InquiryConversation } from "@/components/account/InquiryConversation";
import { CustomerQuoteDocument } from "@/components/account/CustomerQuoteDocument";
import { SettledInvoiceLink } from "@/components/account/SettledInvoiceLink";
import { InquiryDiscountForm } from "@/components/account/InquiryDiscountForm";
import { PostalTrackingNotice } from "@/components/account/PostalTrackingNotice";
import type { PostalTracking } from "@/lib/account/postal-tracking";
import { InquiryQuoteCard } from "@/components/commerce/InquiryQuoteCard";
import { ProductPreferencesSummary } from "@/components/commerce/ProductPreferencesSummary";
import { getInquiryStatusGuidance, getInquiryStatusLabel } from "@/lib/commerce/inquiry-status";
import type { CustomerQuoteDTO } from "@/lib/account/inquiry-quotes";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AccountAuthMode } from "@/lib/auth/inputs";
import styles from "./VirtualGallery.module.css";

type AccountProfile = {
  display_name: string | null;
  phone: string | null;
  design_note: string | null;
  province: string | null;
  city: string | null;
  postal_code: string | null;
  address_line: string | null;
};

type PanelState = "checking" | "guest" | "signed-in" | "ready" | "unavailable";
type AccountIdentity = { id: string; email: string; phone: string; displayName: string; canOpenIdea: boolean };
type AccountInquiry = { id: string; status: string; created_at: string; message: string; archiveTitle?: string | null };
type InquiryItem = { inquiry_id: string; product_name: string; quantity: number; preferences?: unknown };
type InquiryFile = { id: string; inquiry_id: string; original_name: string };
type InquiryHistory = { inquiries: AccountInquiry[]; items: InquiryItem[]; files: InquiryFile[]; quotes: CustomerQuoteDTO[]; detailsError: boolean; quoteError: boolean; quoteReadAt: string; postalTracking?: PostalTracking[] };
type ActiveQuote = { quote: CustomerQuoteDTO; isPreviousVersion: boolean; checkedAt: string };
export type WorkshopBookPage = "profile" | "orders" | "idea";
const bookPages = [
  { id: "profile", title: "مشخصات من", bookmark: "مشخصات من" },
  { id: "orders", title: "سفارش‌های من", bookmark: "سفارش‌های من" },
  { id: "idea", title: "ایده و سفارش اختصاصی", bookmark: "ایدهٔ سفارشی" },
] as const;
const orderDate = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeZone: "Asia/Tehran" });
type WorkshopBook = { page: WorkshopBookPage; onPageChange(page: WorkshopBookPage): void; authorizeIdea(accountId: string): boolean; idea: ReactNode; hasDraft: boolean; busy: boolean };
const subscribeToHydration = () => () => {};

export function GalleryAccountPanel({ completionMode, initialGuest = false, initialAuthMode, initialError, signOutFailed = false, onContinueCheckout, checkoutTitle, nextDestination, prepareEmailDestination, workshopBook }: { completionMode: boolean; initialGuest?: boolean; initialAuthMode?: AccountAuthMode; initialError?: string | null; signOutFailed?: boolean; onContinueCheckout?: () => void; checkoutTitle?: string; nextDestination?: string; prepareEmailDestination?: () => string | null; workshopBook?: WorkshopBook }) {
  const [state, setState] = useState<PanelState>(initialGuest ? "guest" : "checking");
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [identity, setIdentity] = useState<AccountIdentity | null>(null);
  const [profileUnavailable, setProfileUnavailable] = useState(false);
  const [history, setHistory] = useState<InquiryHistory | null>(null);
  const [historyError, setHistoryError] = useState(false);
  const [openedInquiries, setOpenedInquiries] = useState<ReadonlySet<string>>(() => new Set());
  const [activeQuote, setActiveQuote] = useState<ActiveQuote | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [editingCheckoutProfile, setEditingCheckoutProfile] = useState(false);
  const [accountPage, setAccountPage] = useState<"profile" | "orders">("orders");
  const bookNav = useRef<HTMLElement>(null);
  const bookContent = useRef<HTMLDivElement>(null);
  const quoteReturn = useRef<HTMLButtonElement>(null);
  const quoteView = useRef<HTMLDivElement>(null);
  const activePage = workshopBook?.page ?? accountPage;
  const visiblePages = workshopBook ? bookPages : bookPages.slice(0, 2);
  const bookPageIndex = visiblePages.findIndex((page) => page.id === activePage);
  const authorizeIdea = workshopBook?.authorizeIdea;
  const wantsHistory = !completionMode && activePage === "orders";
  const showingQuote = Boolean(activeQuote && state === "signed-in");

  useEffect(() => {
    if (showingQuote) quoteView.current?.focus();
  }, [showingQuote]);

  function closeQuote() {
    setActiveQuote(null);
    window.requestAnimationFrame(() => {
      const trigger = quoteReturn.current;
      const quotes = trigger?.closest("details");
      if (quotes) quotes.open = true;
      trigger?.focus();
    });
  }

  function turnPage(index: number) {
    const next = visiblePages[index];
    if (!next || workshopBook?.busy || index === bookPageIndex) return;
    setActiveQuote(null);
    if (workshopBook) workshopBook.onPageChange(next.id);
    else if (next.id !== "idea") setAccountPage(next.id);
    window.requestAnimationFrame(() => {
      const book = bookContent.current;
      const nav = bookNav.current;
      if (book && nav && book.getBoundingClientRect().top < nav.getBoundingClientRect().top - 1) {
        book.scrollIntoView({ block: "start" });
      }
      nav?.querySelector<HTMLButtonElement>('[aria-current="page"]')?.focus({ preventScroll: true });
    });
  }

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe(): void } | undefined;
    async function loadSession() {
      if (!initialGuest || attempt > 0) setState("checking");
      setHistory(null);
      setHistoryError(false);
      setOpenedInquiries(new Set());
      try {
        const client = createSupabaseBrowserClient();
        subscription = client.auth.onAuthStateChange((event) => {
          if (event !== "SIGNED_OUT") return;
          active = false;
          setProfile(null);
          setIdentity(null);
          setHistory(null);
          setOpenedInquiries(new Set());
          setActiveQuote(null);
          setState("guest");
        }).data.subscription;
        const { data: { user }, error: authError } = await client.auth.getUser();
        if (!active) return;
        if (authError && !isAuthSessionMissingError(authError)) throw authError;
        if (!user) { setIdentity(null); setProfile(null); setState("guest"); return; }

        const { data, error } = await client
          .from("profiles")
          .select("display_name,phone,design_note,province,city,postal_code,address_line")
          .eq("id", user.id)
          .maybeSingle();
        if (!active) return;
        setIdentity({
          id: user.id,
          email: user.email ?? "",
          phone: user.phone ?? "",
          displayName: typeof user.user_metadata?.display_name === "string" ? user.user_metadata.display_name : typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "",
          canOpenIdea: authorizeIdea?.(user.id) ?? false,
        });
        setProfileUnavailable(Boolean(error));
        setProfile(error ? null : data as AccountProfile | null);
        setState(completionMode ? "ready" : "signed-in");
      } catch {
        if (active) setState("unavailable");
      }
    }
    void loadSession();
    return () => { active = false; subscription?.unsubscribe(); };
  }, [attempt, authorizeIdea, completionMode, initialGuest]);

  useEffect(() => {
    if (state !== "signed-in" || !wantsHistory || history || historyError) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15_000);
    let active = true;
    async function loadHistory() {
      try {
        const response = await fetch("/api/account/inquiries", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("History unavailable");
        const result = await response.json() as InquiryHistory;
        if (active) setHistory(result);
      } catch {
        if (active) setHistoryError(true);
      } finally {
        window.clearTimeout(timer);
      }
    }
    void loadHistory();
    return () => { active = false; controller.abort(); window.clearTimeout(timer); };
  }, [state, wantsHistory, history, historyError]);

  const profileReady = Boolean(profile?.display_name?.trim() && profile.phone?.trim() && profile.province?.trim() && profile.city?.trim() && profile.address_line?.trim());
  const checkoutSummary = state === "ready" && completionMode && profileReady && !editingCheckoutProfile;
  const saveBookProfile = useCallback((saved: AccountProfile) => {
    setProfile(saved);
    setProfileUnavailable(false);
    setEditingCheckoutProfile(false);
  }, []);
  const profileForm = <ProfileForm
    displayName={profile?.display_name?.trim() || identity?.displayName || ""}
    phone={profile?.phone ?? identity?.phone ?? ""}
    designNote={profile?.design_note ?? ""}
    province={profile?.province ?? ""}
    city={profile?.city ?? ""}
    postalCode={profile?.postal_code ?? ""}
    addressLine={profile?.address_line ?? ""}
    requireAddress={completionMode}
    galleryMode
    onSaved={saveBookProfile}
  />;

  let content;
  if (state === "checking") content = <p className="text-sm leading-7 text-graphite/65" role="status">در حال بررسی حساب…</p>;
  else if (state === "unavailable") content = <div className="grid gap-3 text-sm leading-7 text-graphite/70" role="alert"><p>{workshopBook ? "حساب فعلاً در دسترس نیست. برای بازکردن دفتر دوباره تلاش کن." : "اتصال امن حساب فعلاً پاسخ نداد؛ انتخاب‌های صندوق در همین مرورگر محفوظ‌اند."}</p><button type="button" className="w-fit border-b border-silver pb-1 text-sapphire" onClick={() => setAttempt((value) => value + 1)}>تلاش دوباره</button></div>;
  else if (state === "guest") content = <>
    <div className={styles.accountLogin}>
      {completionMode && <p className={styles.accountLoginHeading}>برای ادامهٔ سفارش، وارد دفتر شخصی‌ات شو.</p>}
      {workshopBook?.hasDraft && <p className={styles.accountLoginHeading}>برای ادامه بعد از ورود، پیش‌نویس تا ۳۰ دقیقه در همین مرورگر می‌ماند.</p>}
      <MagicLinkForm key={initialAuthMode} compact interactive={hydrated} initialMode={initialAuthMode} initialError={initialError} nextDestination={nextDestination ?? (completionMode ? "/?galleryPanel=account&complete=1" : undefined)} prepareEmailDestination={prepareEmailDestination} />
    </div>
  </>;
  else if (checkoutSummary && profile) content = <div className={styles.checkoutLeaf}>
      <h2>اطلاعات سفارش</h2>
      <p>{profile.display_name}</p>
      <p><bdi dir="ltr">{profile.phone}</bdi></p>
      <p>{[profile.province, profile.city, profile.address_line, profile.postal_code].filter(Boolean).join("، ")}</p>
      <button type="button" className={styles.primaryLink} onClick={onContinueCheckout}>بازبینی و ثبت سفارش <span aria-hidden="true">←</span></button>
      <button type="button" className={styles.secondaryLink} onClick={() => setEditingCheckoutProfile(true)}>ویرایش اطلاعات</button>
    </div>;
  else content = <div className={styles.profileLeaf}>
      {profileUnavailable && <p className="text-sm leading-7" role="status">اطلاعات ذخیره‌شده فعلاً باز نمی‌شود. نام، شمارهٔ تماس و نشانی را بررسی کن.</p>}
      {identity?.email && <p className={styles.accountEmail}>ایمیل حساب <bdi dir="ltr">{identity.email}</bdi></p>}
      {profileForm}
      {!completionMode && identity?.email && <AccountPasswordForm key={identity.id} userId={identity.id} />}
    </div>;

  const historyPage = state === "signed-in" && <section className={styles.accountHistory} aria-labelledby="gallery-account-inquiries-title">
      <div className={styles.orderHeading}>
        <h2 id="gallery-account-inquiries-title" className={styles.leafTitle}>درخواست‌های من</h2>
        {Boolean(history?.inquiries.length) && <button type="button" className="min-h-11 text-sm text-sapphire underline underline-offset-4" onClick={() => setHistory(null)}>تازه‌سازی سفارش‌ها</button>}
      </div>
      {historyError ? <div className="account-empty" role="alert"><p>درخواست‌ها فعلاً باز نمی‌شوند.</p><button type="button" className={styles.secondaryLink} onClick={() => setHistoryError(false)}>تلاش دوباره</button></div>
        : !history ? <p className="account-empty" role="status">در حال بازکردن درخواست‌ها…</p>
        : history.inquiries.length === 0 ? <div className="account-empty"><p>هنوز سفارشی در دفترت ثبت نشده است.</p>{workshopBook && <button type="button" className={styles.secondaryLink} disabled={workshopBook.busy} onClick={() => turnPage(2)}>ثبت ایدهٔ سفارش</button>}</div>
        : <div className={styles.orderEntries}>
          {history.detailsError && <p className="account-empty" role="status">بعضی پیوست‌ها فعلاً در دسترس نیستند. وضعیت هر درخواست در فهرست مشخص است.</p>}
          {history.inquiries.map((inquiry) => {
            const items = history.items.filter((item) => item.inquiry_id === inquiry.id);
            const files = history.files.filter((file) => file.inquiry_id === inquiry.id);
            const quotes = history.quotes.filter((quote) => quote.inquiry_id === inquiry.id);
            const tracking = history.postalTracking?.find((row) => row.inquiry_id === inquiry.id);
            const accepted = quotes.some((quote) => quote.accepted_at);
            const title = items[0]?.product_name || inquiry.archiveTitle || inquiry.message.trim().split(/\r?\n/, 1)[0] || "درخواست گالری";
            const canShowGuidance = inquiry.status !== "quoted" || quotes.length === 0;
            return <details key={inquiry.id} className={styles.orderEntry} onToggle={(event) => {
              if (event.target !== event.currentTarget || !event.currentTarget.open || openedInquiries.has(inquiry.id)) return;
              setOpenedInquiries((current) => new Set(current).add(inquiry.id));
            }}>
              <summary>
                <span className={styles.orderTitle}>{title}</span>
                <span className={styles.orderStatus}>{tracking ? "کد رهگیری ثبت شد" : getInquiryStatusLabel(inquiry.status)}</span>
                <time dateTime={inquiry.created_at}>{orderDate.format(new Date(inquiry.created_at))}</time>
              </summary>
              <div className={styles.orderDetail}>
                {openedInquiries.has(inquiry.id) && accepted && <SettledInvoiceLink inquiryId={inquiry.id} className={styles.ledgerPrimary} />}
                {tracking && <PostalTrackingNotice key={tracking.tracking_code} code={tracking.tracking_code} inquiryId={tracking.inquiry_id} />}
                {canShowGuidance && getInquiryStatusGuidance(inquiry.status) && <p className="text-sm leading-7 text-graphite/75">{getInquiryStatusGuidance(inquiry.status)}</p>}
                {history.quoteError && <p role="alert" className="text-sm leading-7">پیشنهادهای قیمت فعلاً باز نمی‌شوند. از بالای دفتر دوباره سفارش‌ها را تازه‌سازی کن.</p>}
                {!history.quoteError && quotes.length > 0 && <details className={styles.orderExtras} open={!accepted}>
                  <summary>{accepted ? "سوابق پیشنهاد قیمت" : "پیشنهادهای قیمت"}</summary>
                  <div className="space-y-5 pb-3">{quotes.map((quote) => {
                    const isPreviousVersion = quotes.some((other) => other.document_id === quote.document_id && other.source_revision > quote.source_revision);
                    return <div key={quote.id}>
                      <InquiryQuoteCard quote={quote} now={history.quoteReadAt} isPreviousVersion={isPreviousVersion} />
                      <button type="button" className={styles.secondaryLink} onClick={(event) => {
                        quoteReturn.current = event.currentTarget;
                        setActiveQuote({ quote, isPreviousVersion, checkedAt: history.quoteReadAt });
                      }}>بازکردن پیشنهاد قیمت <span aria-hidden="true">←</span></button>
                    </div>;
                  })}</div>
                </details>}
                {openedInquiries.has(inquiry.id) && !history.quoteError && !accepted && <InquiryDiscountForm inquiryId={inquiry.id} />}
                <details className={styles.orderExtras}>
                  <summary>شرح و پیوست‌های سفارش</summary>
                  <div className="account-inquiry-body"><p>{inquiry.message}</p>
                    {items.length > 0 && <ul className="account-inquiry-items" aria-label="قطعات درخواست‌شده">{items.map((item, index) => <li key={`${item.product_name}-${index}`}><div>{item.product_name}<ProductPreferencesSummary value={item.preferences} /></div><span>تعداد {item.quantity.toLocaleString("fa-IR")}</span></li>)}</ul>}
                    {files.length > 0 && <div className="account-inquiry-files"><p>فایل‌های پرونده</p><ul>{files.map((file) => <li key={file.id}><a href={`/api/inquiries/${inquiry.id}/files?fileId=${encodeURIComponent(file.id)}`}>{file.original_name}</a></li>)}</ul></div>}
                  </div>
                </details>
                {openedInquiries.has(inquiry.id) && <InquiryConversation inquiryId={inquiry.id} status={inquiry.status} viewer="customer" />}
              </div>
            </details>;
          })}
        </div>}
    </section>;
  return <div className={styles.accountWorkflow} data-signed-in={state === "signed-in" || undefined}>
    {showingQuote && activeQuote && <div ref={quoteView} tabIndex={-1} role="region" aria-label="برگهٔ پیشنهاد قیمت"><CustomerQuoteDocument quote={activeQuote.quote} isPreviousVersion={activeQuote.isPreviousVersion} checkedAt={activeQuote.checkedAt} embedded onBack={closeQuote} onAccepted={(acceptedAt) => { setActiveQuote(current => current && { ...current, quote: { ...current.quote, accepted_at: acceptedAt } }); setHistory(current => current && { ...current, quotes: current.quotes.map(quote => quote.id === activeQuote.quote.id ? { ...quote, accepted_at: acceptedAt } : quote) }); }} /></div>}
    <div className={styles.accountBookContent} hidden={showingQuote} inert={showingQuote || undefined}>
    {signOutFailed && <p className="border-r-2 border-sapphire px-4 py-2 text-sm leading-7 text-graphite/70" role="alert">خروج از حساب انجام نشد؛ دوباره تلاش کن.</p>}
    {completionMode && <p className="text-sm leading-7 text-graphite/75">{checkoutTitle ?? "ادامهٔ سفارش از صندوق گالری"}</p>}
    {state === "signed-in" ? <div className={styles.accountLedger} ref={bookContent}>
      <nav ref={bookNav} className={styles.customerBookIndex} aria-label="برگ‌های دفتر مشتری">
        {visiblePages.map((page, index) => <button key={page.id} type="button" aria-label={page.title} aria-controls={`gallery-account-${page.id}`} aria-current={activePage === page.id ? "page" : undefined} disabled={workshopBook?.busy} onClick={() => turnPage(index)}>{page.bookmark}</button>)}
      </nav>
      <div className={styles.customerBookPages}>
        {visiblePages.map((page) => <section key={page.id} id={`gallery-account-${page.id}`} className={styles.customerBookLeaf} aria-label={page.title} hidden={activePage !== page.id} inert={activePage !== page.id}>
          {page.id !== "orders" && <h2 className={styles.leafTitle}>{page.title}</h2>}
          {page.id === "profile" ? content : page.id === "orders" ? historyPage : identity?.canOpenIdea ? workshopBook?.idea : <p role="status">برای بازکردن پیش‌نویس ایده، با حسابی وارد شو که ایده را در آن شروع کردی.</p>}
        </section>)}
      </div>
      <form action={signOutCurrentSession} className={styles.ledgerSignOut}>
        <button type="submit">خروج از حساب</button>
      </form>
    </div> : <div className={state === "ready" ? styles.customerBook : styles.customerBookLock}>{content}</div>}
    </div>
  </div>;
}
