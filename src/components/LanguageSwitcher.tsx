"use client";

import { useLanguage } from "@/context/LanguageContext";
import { Languages } from "lucide-react";

export default function LanguageSwitcher() {
  const { lang, setLang } = useLanguage();

  return (
    <button
      onClick={() => setLang(lang === "en" ? "am" : "en")}
      className="flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/30 transition-colors backdrop-blur-sm"
    >
      <Languages className="h-3.5 w-3.5" />
      {lang === "en" ? "አማ" : "EN"}
    </button>
  );
}
