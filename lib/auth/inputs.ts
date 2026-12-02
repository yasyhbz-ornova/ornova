const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export type AuthCallbackErrorCode = "missing_code" | "auth_callback" | "auth_unavailable";
export type AccountAuthMode = "login" | "signup";

export function getAccountAuthMode(value: unknown): AccountAuthMode {
  return value === "signup" ? "signup" : "login";
}
type AuthCallbackErrorMessage = {
  [Code in AuthCallbackErrorCode]: string;
};

const AUTH_CALLBACK_ERROR_MESSAGES: AuthCallbackErrorMessage = {
  missing_code: "پیوند ورود کامل نیست یا کد آن را ندارد. از همین صفحه یک لینک تازه درخواست کنید.",
  auth_callback: "تأیید ورود انجام نشد یا پیوند منقضی شده است. یک لینک تازه درخواست کنید.",
  auth_unavailable: "فعلاً ارتباط با سرویس ورود برقرار نشد. کمی بعد دوباره تلاش کنید.",
};

export function toLatinDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const persianIndex = PERSIAN_DIGITS.indexOf(digit);
    const index = persianIndex >= 0 ? persianIndex : ARABIC_DIGITS.indexOf(digit);
    return String(index);
  });
}

export function normalizeIranianPhone(value: string) {
  const compact = toLatinDigits(value).replace(/[\s()-]/g, "");
  if (compact.startsWith("09") && compact.length === 11) return `+98${compact.slice(1)}`;
  if (compact.startsWith("9") && compact.length === 10) return `+98${compact}`;
  return compact;
}

export function safeInternalPath(value: string | null, fallback = "/account") {
  if (!value?.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  try {
    const base = "https://ornova.invalid";
    const candidate = new URL(value, base);
    if (candidate.origin !== base) return fallback;
    if (!candidate.pathname.startsWith("/") || candidate.pathname.startsWith("//") || candidate.pathname.includes("\\")) {
      return fallback;
    }
    return `${candidate.pathname}${candidate.search}${candidate.hash}`;
  } catch {
    return fallback;
  }
}

export function buildAuthErrorRedirectPath(error: AuthCallbackErrorCode, next: string | null, mode: AccountAuthMode = "login") {
  const destination = safeInternalPath(next);
  const target = new URL(destination, "https://ornova.invalid");
  const bookPage = target.searchParams.get("customerPage");
  if (target.pathname === "/" && target.searchParams.get("galleryPanel") === "studio"
    && (bookPage === "profile" || bookPage === "orders" || bookPage === "idea")) {
    target.searchParams.set("error", error);
    if (mode === "signup") target.searchParams.set("auth", mode);
    return `${target.pathname}${target.search}`;
  }
  const params = new URLSearchParams({ error, next: destination });
  if (mode === "signup") params.set("auth", mode);
  return `/login?${params.toString()}`;
}

export function accountEntryPath(mode: AccountAuthMode, next: unknown, error?: unknown) {
  const params = new URLSearchParams({ galleryPanel: "account" });
  params.set("next", safeInternalPath(typeof next === "string" ? next : null, "/?galleryPanel=studio&customerPage=profile"));
  if (mode === "signup") params.set("auth", mode);
  if (typeof error === "string" && getAuthCallbackErrorMessage(error)) params.set("error", error);
  return `/?${params.toString()}`;
}

export function buildAuthCallbackUrl(activeOrigin: string, configuredSite: string | undefined, next: string | null) {
  const active = new URL(activeOrigin);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(active.hostname);
  const canonical = "https://www.ornova.ir";
  const configured = new URL(configuredSite || canonical);
  const siteOrigin = configured.hostname === "ornova.ir" ? canonical : configured.origin;
  const callback = new URL("/auth/callback", local ? active.origin : siteOrigin);
  callback.searchParams.set("next", safeInternalPath(next));
  return callback.toString();
}

export function getAuthCallbackErrorMessage(error: string | null) {
  if (!error || !Object.hasOwn(AUTH_CALLBACK_ERROR_MESSAGES, error)) return null;
  return AUTH_CALLBACK_ERROR_MESSAGES[error as AuthCallbackErrorCode];
}
