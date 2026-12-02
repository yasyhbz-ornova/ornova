import { redirect } from "next/navigation";
import { accountEntryPath } from "@/lib/auth/inputs";

export const metadata = {
  title: "ساخت حساب اُرنوا | Ornova by Yas",
  robots: { index: false, follow: false },
};

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  redirect(accountEntryPath("signup", next));
}
