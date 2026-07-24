"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Search, Star, ChevronRight, Sparkles } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { getDeviceId } from "@/lib/device";
import { useLanguage } from "@/context/LanguageContext";
import { t } from "@/lib/translations";
import LanguageSwitcher from "@/components/LanguageSwitcher";

const SpinWheel = dynamic(() => import("@/components/SpinWheel"), { ssr: false });

interface Tag {
  id: string;
  name: string;
  icon: string | null;
}

interface MenuItem {
  id: string;
  name: string;
  nameAm: string | null;
  description: string | null;
  descriptionAm: string | null;
  price: number;
  image: string | null;
  available: boolean;
  featured: boolean;
  tags: Tag[];
}

interface Category {
  id: string;
  name: string;
  nameAm: string | null;
  items: MenuItem[];
}

interface RestaurantData {
  id: string;
  name: string;
  nameAm: string | null;
  logo: string | null;
  primaryColor: string | null;
  categories: Category[];
}

export default function MenuContent({ restaurant: initialData }: { restaurant: RestaurantData }) {
  const { lang } = useLanguage();

  const [restaurant] = useState(initialData);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState(
    initialData.categories.length > 0 ? initialData.categories[0].id : ""
  );
  const [visibleSections, setVisibleSections] = useState<Set<string>>(new Set());
  const [points, setPoints] = useState<number | null>(null);
  const [showSpin, setShowSpin] = useState(false);
  const [spinItems, setSpinItems] = useState<{ name: string; nameAm: string | null }[] | null>(null);

  const sectionRefs = useRef<Map<string, HTMLElement>>(new Map());

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch("/api/visit", {
        signal: controller.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: getDeviceId() }),
      }).then((r) => r.json()),
      fetch("/api/spin-items", { signal: controller.signal }).then((r) => r.json()),
    ])
      .then(([visitData, spinData]) => {
        setPoints(visitData.points);
        if (spinData.items && spinData.items.length > 0) {
          setSpinItems(spinData.items);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 200);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!restaurant) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisibleSections((prev) => new Set(prev).add(entry.target.id));
          }
        }
      },
      { threshold: 0.1 }
    );
    for (const [, el] of sectionRefs.current) {
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [restaurant]);

  useEffect(() => {
    if (!restaurant) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveCategory(entry.target.id.replace("cat-", ""));
          }
        }
      },
      { threshold: 0.2, rootMargin: "-80px 0px 0px 0px" }
    );
    for (const cat of restaurant.categories) {
      const el = document.getElementById(`cat-${cat.id}`);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [restaurant]);

  const setSectionRef = useCallback((id: string, el: HTMLElement | null) => {
    if (el) sectionRefs.current.set(id, el);
    else sectionRefs.current.delete(id);
  }, []);

  const scrollToCategory = (id: string) => {
    document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const localizedName = (item: { name: string; nameAm: string | null }) =>
    lang === "am" && item.nameAm ? item.nameAm : item.name;

  const localizedDesc = (item: { description: string | null; descriptionAm: string | null }) =>
    lang === "am" && item.descriptionAm ? item.descriptionAm : item.description;

  if (!restaurant) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8">
        <div className="text-center max-w-sm">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-stone-200 flex items-center justify-center">
            <ChevronRight className="h-8 w-8 text-stone-400" />
          </div>
          <h1 className="text-2xl font-bold text-stone-800 mb-2">{t("menu.notFound", lang)}</h1>
          <p className="text-stone-500 text-sm leading-relaxed">
            {t("menu.notFoundDesc", lang)}
          </p>
        </div>
      </div>
    );
  }

  const pc = restaurant.primaryColor || "#059669";

  const allItems = restaurant.categories.flatMap((c) => c.items);
  const featuredItems = allItems.filter((i) => i.featured);

  const searchLower = debouncedSearch.toLowerCase();
  const filteredCategories = restaurant.categories
    .map((cat) => ({
      ...cat,
      items: cat.items.filter(
        (item) =>
          localizedName(item).toLowerCase().includes(searchLower) ||
          (localizedDesc(item) || "").toLowerCase().includes(searchLower)
      ),
    }))
    .filter((cat) => cat.items.length > 0);

  const showFeatured = featuredItems.length > 0 && !debouncedSearch;

  return (
    <div className="min-h-screen bg-stone-50">
      <div
        className="relative overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${pc}dd 0%, ${pc} 50%, ${pc}dd 100%)` }}
      >
        <div className="absolute inset-0 opacity-10">
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white" />
          <div className="absolute -bottom-32 -left-32 w-80 h-80 rounded-full bg-white" />
        </div>
        <div className="relative px-5 pt-14 pb-12">
          <div className="absolute top-4 right-4">
            <LanguageSwitcher />
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 max-w-7xl mx-auto">
            {restaurant.logo && (
              <div className="shrink-0 w-20 h-20 sm:w-28 sm:h-28 lg:w-36 lg:h-36 rounded-full overflow-hidden ring-4 ring-white/30 shadow-lg">
                <Image
                  src={restaurant.logo}
                  alt={localizedName(restaurant)}
                  width={144}
                  height={144}
                  className="object-cover w-full h-full"
                  priority
                />
              </div>
            )}
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold text-white drop-shadow-sm leading-tight" style={{ fontFamily: lang === "am" ? "var(--font-noto-ethiopic)" : undefined }}>{localizedName(restaurant)}</h1>
              <p className="text-sm text-white/80 mt-2 font-medium">
                {allItems.length} item{allItems.length !== 1 ? "s" : ""} &middot; {t("menu.tapToOrder", lang)}
              </p>
            </div>
            <div className="shrink-0 text-center sm:text-right">
              <p className="text-lg sm:text-3xl lg:text-4xl text-white/90 italic font-light tracking-wide leading-snug" style={{ fontFamily: "var(--font-playfair)" }}>
                taste, drink<br />&amp; comfort
              </p>
            </div>
          </div>
        </div>
      </div>

      {points !== null && (
        <button
          onClick={() => setShowSpin(true)}
          className="flex items-center justify-center gap-2 bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-sm text-amber-800 hover:bg-amber-100 transition-colors w-full"
        >
          <Sparkles className="h-4 w-4 text-amber-500" />
          <span className="font-medium">{points} {t("points.label", lang)}</span>
          <span className="text-amber-600">·</span>
          <span className="text-amber-700 font-medium">{points > 0 ? t("points.spinToWin", lang) : t("points.earnPoints", lang)}</span>
        </button>
      )}

      {showSpin && (
        <SpinWheel
          points={points ?? 0}
          onPointsChange={setPoints}
          onClose={() => setShowSpin(false)}
          initialItems={spinItems ?? undefined}
        />
      )}

      <div className="sticky top-0 z-30 bg-stone-50/90 backdrop-blur-md border-b border-stone-200/60">
        <div className="max-w-7xl mx-auto px-4 pt-3 pb-2.5">
          <div className="relative mb-2.5">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("menu.search", lang)}
              className="w-full rounded-xl border border-stone-200 bg-white/90 pl-10 pr-4 py-2.5 text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-400 transition-all shadow-sm"
            />
          </div>

          {!debouncedSearch && (
            <div className="flex gap-2 overflow-x-auto md:overflow-x-visible md:flex-wrap pb-1 -mx-1 px-1">
              {showFeatured && (
                <button
                  onClick={() => document.getElementById("featured-section")?.scrollIntoView({ behavior: "smooth" })}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
                    activeCategory === "featured"
                      ? "text-white shadow-md"
                      : "text-stone-600 bg-white border border-stone-200 hover:bg-stone-100"
                  }`}
                  style={activeCategory === "featured" ? { backgroundColor: pc } : {}}
                >
                  <Star className="h-3 w-3 inline mr-1 -mt-0.5" />
                  {t("menu.featured", lang)}
                </button>
              )}
              {restaurant.categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => scrollToCategory(cat.id)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
                    activeCategory === cat.id
                      ? "text-white shadow-md"
                      : "text-stone-600 bg-white border border-stone-200 hover:bg-stone-100"
                  }`}
                  style={activeCategory === cat.id ? { backgroundColor: pc } : {}}
                >
                  {localizedName(cat)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-5 space-y-8">
        {showFeatured && (
          <section
            id="featured-section"
            className={`transition-all duration-500 ${
              visibleSections.has("featured-section") ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
            ref={(el) => setSectionRef("featured-section", el)}
          >
            <div className="flex items-center gap-2 mb-3">
              <Star className="h-4 w-4" style={{ color: pc }} />
              <h2 className="text-sm font-semibold text-stone-700 uppercase tracking-wider">{t("menu.featured", lang)}</h2>
            </div>
            <div className="flex gap-3 overflow-x-auto md:overflow-x-visible scrollbar-hide -mx-4 px-4 pb-2 md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 md:gap-3 md:-mx-0 md:px-0">
              {featuredItems.map((item) => (
                <div
                  key={item.id}
                  className="shrink-0 w-48 md:w-auto rounded-xl bg-white border border-stone-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                >
                  {item.image && (
                    <div className="relative h-28 w-full">
                      <Image src={item.image} alt={localizedName(item)} fill className="object-cover" sizes="(max-width: 768px) 192px, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw" />
                      <span
                        className="absolute top-2 left-2 rounded-full px-2 py-0.5 text-xs font-medium text-white shadow"
                        style={{ backgroundColor: pc }}
                      >
                        {t("menu.featured", lang)}
                      </span>
                    </div>
                  )}
                  <div className="p-3">
                    <h3 className="font-semibold text-sm text-stone-900 truncate">{localizedName(item)}</h3>
                    <p className="text-xs text-stone-400 mt-0.5 line-clamp-1">{localizedDesc(item) || ""}</p>
                    <span className="inline-block mt-2 text-sm font-bold" style={{ color: pc }}>
                      {formatPrice(item.price)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {debouncedSearch && filteredCategories.length === 0 && (
          <div className="text-center py-16">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-stone-100 flex items-center justify-center">
              <Search className="h-6 w-6 text-stone-400" />
            </div>
            <p className="text-stone-500 font-medium">{t("menu.noItems", lang)}</p>
            <p className="text-sm text-stone-400 mt-1">{t("menu.tryDifferent", lang)}</p>
          </div>
        )}

        {filteredCategories.map((category) => (
          <section
            key={category.id}
            id={`cat-${category.id}`}
            className={`transition-all duration-500 delay-75 ${
              visibleSections.has(`cat-${category.id}`) ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
            ref={(el) => setSectionRef(`cat-${category.id}`, el)}
          >
            <h2
              className="text-base font-bold mb-3 pb-2 border-b-2 inline-block"
              style={{ borderColor: pc, color: pc }}
            >
              {localizedName(category)}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 mt-3">
              {category.items.map((item) => (
                <MenuItemCard key={item.id} item={item} primaryColor={pc} lang={lang} />
              ))}
            </div>
          </section>
        ))}

        {!debouncedSearch && restaurant.categories.length === 0 && (
          <div className="text-center py-16">
            <p className="text-stone-400">{t("menu.preparing", lang)}</p>
          </div>
        )}

        <footer className="text-center py-6 border-t border-stone-200">
          <p className="text-xs text-stone-400">
            {t("menu.poweredBy", lang)} <span className="font-medium text-stone-500">DigiMenu</span>
          </p>
        </footer>
      </div>
    </div>
  );
}

function MenuItemCard({ item, primaryColor, lang }: { item: MenuItem; primaryColor: string; lang: "en" | "am" }) {
  const [imgError, setImgError] = useState(false);

  const localizedName = (it: { name: string; nameAm: string | null }) =>
    lang === "am" && it.nameAm ? it.nameAm : it.name;

  const localizedDesc = (it: { description: string | null; descriptionAm: string | null }) =>
    lang === "am" && it.descriptionAm ? it.descriptionAm : it.description;

  return (
    <div className="group rounded-xl bg-white border border-stone-200 shadow-sm hover:shadow-lg hover:border-stone-300 transition-all duration-200 overflow-hidden active:scale-[0.98]">
      {item.image && !imgError && (
        <div className="relative h-36 w-full overflow-hidden bg-stone-100">
          <Image
            src={item.image}
            alt={localizedName(item)}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
            onError={() => setImgError(true)}
          />
        </div>
      )}
      <div className="p-3.5">
        <div className="flex items-start justify-between gap-2 mb-1">
          <h3 className="font-semibold text-sm text-stone-900 leading-tight">{localizedName(item)}</h3>
          <span
            className="shrink-0 rounded-md px-2 py-0.5 text-xs font-bold text-white"
            style={{ backgroundColor: primaryColor }}
          >
            {formatPrice(item.price)}
          </span>
        </div>
        {localizedDesc(item) && (
          <p className="text-xs text-stone-500 line-clamp-2 leading-relaxed">{localizedDesc(item)}</p>
        )}
        {item.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2.5">
            {item.tags.map((tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-0.5 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600"
              >
                {tag.icon && <span className="text-xs">{tag.icon}</span>}
                {tag.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
