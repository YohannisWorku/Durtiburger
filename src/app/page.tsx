"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { t } from "@/lib/translations";
import LanguageSwitcher from "@/components/LanguageSwitcher";

export default function Home() {
  const { lang } = useLanguage();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
      <div className="absolute top-4 right-4">
        <LanguageSwitcher />
      </div>
      <h1 className="text-4xl font-bold mb-4" style={{ fontFamily: lang === "am" ? "var(--font-noto-ethiopic)" : undefined }}>{t("home.title", lang)}</h1>
      <p className="text-stone-600 mb-8">{t("home.subtitle", lang)}</p>
      <div className="flex gap-4">
        <Link
          href="/admin"
          className="rounded-lg bg-emerald-600 px-6 py-3 text-white font-medium hover:bg-emerald-700 transition-colors"
        >
          {t("home.admin", lang)}
        </Link>
      </div>
    </main>
  );
}
