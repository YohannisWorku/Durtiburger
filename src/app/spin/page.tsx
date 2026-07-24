"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getDeviceId } from "@/lib/device";
import { useLanguage } from "@/context/LanguageContext";
import { t } from "@/lib/translations";
import { ArrowLeft, Sparkles, Star } from "lucide-react";

const COLORS = [
  "#e74c3c",
  "#e67e22",
  "#2ecc71",
  "#3498db",
  "#9b59b6",
  "#1abc9c",
  "#f39c12",
];

const FALLBACK_ITEMS = [
  { name: "Burger", nameAm: "በርገር" },
  { name: "Pizza", nameAm: "ፒዛ" },
  { name: "Pasta", nameAm: "ፓስታ" },
  { name: "Salad", nameAm: "ሰላጣ" },
  { name: "Steak", nameAm: "ስቴክ" },
  { name: "Sushi", nameAm: "ሱሺ" },
  { name: "Coffee", nameAm: "ቡና" },
];

const WHEEL_SIZE = 280;

export default function SpinPage() {
  const { lang } = useLanguage();
  const [points, setPoints] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [message, setMessage] = useState("");
  const [won, setWon] = useState(false);
  const [loading, setLoading] = useState(true);
  const [spinItems, setSpinItems] = useState(FALLBACK_ITEMS);
  const [itemsLoaded, setItemsLoaded] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId: getDeviceId() }),
    })
      .then((r) => r.json())
      .then((d) => setPoints(d.points))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetch("/api/spin-items")
      .then((r) => r.json())
      .then((data) => {
        if (data.items && data.items.length > 0) {
          setSpinItems(data.items);
        }
        setItemsLoaded(true);
      })
      .catch(() => setItemsLoaded(true));
  }, []);

  const itemSegments = spinItems.slice(0, 7).map((item, i) => ({
    label: lang === "am" && item.nameAm ? item.nameAm : item.name,
    color: COLORS[i],
  }));

  const segments = [
    ...itemSegments,
    { label: t("spin.segment.tryAgain", lang), color: "#95a5a6" },
  ];

  const SEGMENT_COUNT = segments.length;
  const SEGMENT_ANGLE = 360 / SEGMENT_COUNT;

  const gradientStops = segments
    .map((seg, i) => {
      const start = i * SEGMENT_ANGLE;
      const end = (i + 1) * SEGMENT_ANGLE;
      return `${seg.color} ${start}deg ${end}deg`;
    })
    .join(", ");

  const truncate = (s: string, max: number) =>
    s.length > max ? s.slice(0, max - 1) + "\u2026" : s;

  const spin = async () => {
    if (spinning || points < 1 || !itemsLoaded) return;
    setSpinning(true);
    setMessage("");
    setWon(false);

    const res = await fetch("/api/spin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId: getDeviceId() }),
    });

    if (!res.ok) {
      setSpinning(false);
      return;
    }

    const data = await res.json();
    setPoints(data.points);

    const tryAgainIndex = SEGMENT_COUNT - 1;
    const targetIndex = Math.floor(Math.random() * SEGMENT_COUNT);
    const midAngle = targetIndex * SEGMENT_ANGLE + SEGMENT_ANGLE / 2;
    const extraSpins = 5 + Math.floor(Math.random() * 3);
    const targetRotation = extraSpins * 360 + (360 - midAngle);

    setRotation((prev) => prev + targetRotation);

    setTimeout(() => {
      if (targetIndex === tryAgainIndex) {
        setMessage(t("spin.wonTryAgain", lang));
        setWon(false);
      } else {
        setMessage(
          t("spin.wonItem", lang).replace(
            "{item}",
            segments[targetIndex]?.label || ""
          )
        );
        setWon(true);
      }
      setSpinning(false);
    }, 3500);
  };

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col items-center px-4 py-8">
      <button
        onClick={() => router.back()}
        className="self-start flex items-center gap-1 text-sm text-stone-500 hover:text-stone-700 mb-6 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("spin.back", lang)}
      </button>

      <div className="text-center mb-6">
        <Sparkles className="h-8 w-8 text-amber-400 mx-auto mb-2" />
        <h1 className="text-2xl font-bold text-stone-800">{t("spin.title", lang)}</h1>
        <p className="text-sm text-stone-500 mt-1">{t("spin.subtitle", lang)}</p>
      </div>

      {!loading && (
        <div className="flex items-center gap-2 rounded-full bg-white border border-stone-200 px-5 py-2 shadow-sm mb-8">
          <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
          <span className="text-sm font-semibold text-stone-700">
            {points} {t("points.label", lang)}
          </span>
        </div>
      )}

      <div className="relative mb-6">
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
          <div className="w-0 h-0 border-l-[14px] border-r-[14px] border-t-[24px] border-l-transparent border-r-transparent border-t-stone-800 drop-shadow" />
        </div>

        <div
          className="rounded-full shadow-xl"
          style={{
            width: WHEEL_SIZE,
            height: WHEEL_SIZE,
            transition: spinning
              ? "transform 3.2s cubic-bezier(0.17, 0.67, 0.12, 0.99)"
              : "none",
            transform: `rotate(${rotation}deg)`,
          }}
        >
          <div
            className="w-full h-full rounded-full"
            style={{
              background: `conic-gradient(from 0deg, ${gradientStops})`,
            }}
          />

          {segments.map((seg, i) => {
            const angle = i * SEGMENT_ANGLE + SEGMENT_ANGLE / 2;
            const rad = (angle * Math.PI) / 180;
            const radius = WHEEL_SIZE / 2 - 28;
            const x = Math.sin(rad) * radius;
            const y = -Math.cos(rad) * radius;
            return (
              <span
                key={i}
                className="absolute text-[11px] font-bold text-white drop-shadow leading-tight pointer-events-none"
                style={{
                  left: `calc(50% + ${x}px)`,
                  top: `calc(50% + ${y}px)`,
                  transform: "translate(-50%, -50%)",
                  textShadow: "0 1px 2px rgba(0,0,0,0.3)",
                  maxWidth: 60,
                  textAlign: "center",
                }}
              >
                {truncate(seg.label, 14)}
              </span>
            );
          })}

          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-white shadow-inner border-2 border-stone-200 flex items-center justify-center">
            <Sparkles className="h-5 w-5 text-amber-400" />
          </div>
        </div>
      </div>

      <button
        onClick={spin}
        disabled={spinning || points < 1 || !itemsLoaded}
        className="rounded-full bg-emerald-600 px-10 py-3 text-white font-bold text-lg shadow-lg hover:bg-emerald-700 hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95"
      >
        {spinning ? t("spin.spinning", lang) : t("spin.spin", lang)}
      </button>

      {points < 1 && !loading && (
        <p className="text-xs text-stone-400 mt-2">{t("spin.noPoints", lang)}</p>
      )}

      {message && (
        <div
          className={`mt-6 rounded-xl border shadow-sm px-6 py-4 text-center animate-fade-in ${
            won
              ? "bg-emerald-50 border-emerald-200"
              : "bg-white border-stone-200"
          }`}
        >
          <p
            className={`text-lg font-semibold ${
              won ? "text-emerald-700" : "text-stone-700"
            }`}
          >
            {message}
          </p>
        </div>
      )}

      {loading && (
        <div className="animate-pulse text-stone-400 text-sm mt-4">
          {t("spin.loading", lang)}
        </div>
      )}
    </div>
  );
}
