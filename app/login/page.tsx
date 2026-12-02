import { redirect } from "next/navigation";
import { accountEntryPath, getAccountAuthMode } from "@/lib/auth/inputs";

export const metadata = {
  title: "ورود به حساب Ornova | Ornova by Yas",
  robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string; auth?: string }> }) {
  const { auth, error, next } = await searchParams;
  redirect(accountEntryPath(getAccountAuthMode(auth), next, error));
}
