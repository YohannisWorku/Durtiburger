"use client";

import { useState, useEffect } from "react";
import { Sparkles, X } from "lucide-react";
import { getDeviceId } from "@/lib/device";
import { useLanguage } from "@/context/LanguageContext";
import { t } from "@/lib/translations";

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

const WHEEL_SIZE = 260;

interface SpinWheelProps {
  points: number;
  onPointsChange: (points: number) => void;
  onClose: () => void;
  initialItems?: { name: string; nameAm: string | null }[];
}

export default function SpinWheel({ points, onPointsChange, onClose, initialItems }: SpinWheelProps) {
  const { lang } = useLanguage();
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [message, setMessage] = useState("");
  const [won, setWon] = useState(false);
  const [spinItems, setSpinItems] = useState(initialItems?.length ? initialItems : FALLBACK_ITEMS);
  const [itemsLoaded, setItemsLoaded] = useState(!!(initialItems?.length));

  useEffect(() => {
    if (initialItems?.length) return;
    fetch("/api/spin-items")
      .then((r) => r.json())
      .then((data) => {
        if (data.items && data.items.length > 0) {
          setSpinItems(data.items);
        }
        setItemsLoaded(true);
      })
      .catch(() => setItemsLoaded(true));
  }, [initialItems]);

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

  useEffect(() => {
    if (message) {
      const timer = setTimeout(onClose, 3000);
      return () => clearTimeout(timer);
    }
  }, [message, onClose]);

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
    onPointsChange(data.points);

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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="relative w-full max-w-sm rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl p-6 animate-slide-up">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 rounded-full p-1.5 text-stone-400 hover:text-stone-600 hover:bg-stone-100 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="text-center mb-5 mt-2">
          <Sparkles className="h-7 w-7 text-amber-400 mx-auto mb-1" />
          <h2 className="text-xl font-bold text-stone-800">{t("spin.title", lang)}</h2>
          <p className="text-xs text-stone-500 mt-0.5">{t("spin.subtitle", lang)}</p>
        </div>

        <div className="flex items-center justify-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-4 py-1.5 mx-auto w-fit mb-5">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          <span className="text-sm font-semibold text-amber-700">
            {points} {t("points.label", lang)}
          </span>
        </div>

        <div className="relative flex justify-center mb-5">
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
              const radius = WHEEL_SIZE / 2 - 24;
              const x = Math.sin(rad) * radius;
              const y = -Math.cos(rad) * radius;
              return (
                <span
                  key={i}
                  className="absolute text-[10px] font-bold text-white drop-shadow leading-tight pointer-events-none"
                  style={{
                    left: `calc(50% + ${x}px)`,
                    top: `calc(50% + ${y}px)`,
                    transform: "translate(-50%, -50%)",
                    textShadow: "0 1px 2px rgba(0,0,0,0.3)",
                    maxWidth: 56,
                    textAlign: "center",
                  }}
                >
                  {truncate(seg.label, 14)}
                </span>
              );
            })}

            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white shadow-inner border-2 border-stone-200 flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-amber-400" />
            </div>
          </div>
        </div>

        <button
          onClick={spin}
          disabled={spinning || points < 1 || !itemsLoaded}
          className="w-full rounded-full bg-emerald-600 px-8 py-3 text-white font-bold text-base shadow-lg hover:bg-emerald-700 hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95"
        >
          {spinning ? t("spin.spinning", lang) : t("spin.spin", lang)}
        </button>

        {points < 1 && (
          <p className="text-xs text-stone-400 mt-2 text-center">
            {t("spin.noPoints", lang)}
          </p>
        )}

        {message && (
          <div
            className={`mt-4 rounded-xl border px-5 py-3.5 text-center ${
              won
                ? "bg-emerald-50 border-emerald-200"
                : "bg-stone-50 border-stone-200"
            }`}
          >
            <p
              className={`text-base font-semibold ${
                won ? "text-emerald-700" : "text-stone-700"
              }`}
            >
              {message}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
