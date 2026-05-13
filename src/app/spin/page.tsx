"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getDeviceId } from "@/lib/device";
import { ArrowLeft, Sparkles, Star } from "lucide-react";

const SEGMENTS = [
  { label: "Lose", color: "#ef4444" },
  { label: "Win", color: "#fbbf24" },
  { label: "Try Again", color: "#22c55e" },
  { label: "Miss", color: "#3b82f6" },
  { label: "Almost", color: "#ef4444" },
  { label: "Nope", color: "#fbbf24" },
  { label: "Close!", color: "#22c55e" },
  { label: "Next Time", color: "#3b82f6" },
];

const WHEEL_SIZE = 280;
const SEGMENT_COUNT = 8;
const SEGMENT_ANGLE = 360 / SEGMENT_COUNT;

const gradientStops = SEGMENTS.map((seg, i) => {
  const start = i * SEGMENT_ANGLE;
  const end = (i + 1) * SEGMENT_ANGLE;
  return `${seg.color} ${start}deg ${end}deg`;
}).join(", ");

export default function SpinPage() {
  const [points, setPoints] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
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

  const spin = async () => {
    if (spinning || points < 1) return;
    setSpinning(true);
    setMessage("");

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

    const loseIndices = [0, 2, 3, 4, 5, 6, 7];
    const targetIndex = loseIndices[Math.floor(Math.random() * loseIndices.length)];
    const midAngle = targetIndex * SEGMENT_ANGLE + SEGMENT_ANGLE / 2;
    const extraSpins = 5 + Math.floor(Math.random() * 3);
    const targetRotation = extraSpins * 360 + (360 - midAngle);

    setRotation((prev) => prev + targetRotation);

    setTimeout(() => {
      setMessage(data.message);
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
        Back
      </button>

      <div className="text-center mb-6">
        <Sparkles className="h-8 w-8 text-amber-400 mx-auto mb-2" />
        <h1 className="text-2xl font-bold text-stone-800">Lucky Spin</h1>
        <p className="text-sm text-stone-500 mt-1">Spend 1 point for a chance to win!</p>
      </div>

      {/* Points display */}
      {!loading && (
        <div className="flex items-center gap-2 rounded-full bg-white border border-stone-200 px-5 py-2 shadow-sm mb-8">
          <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
          <span className="text-sm font-semibold text-stone-700">{points} points</span>
        </div>
      )}

      {/* Wheel */}
      <div className="relative mb-6">
        {/* Pointer */}
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
          <div className="w-0 h-0 border-l-[14px] border-r-[14px] border-t-[24px] border-l-transparent border-r-transparent border-t-stone-800 drop-shadow" />
        </div>

        <div
          className="rounded-full shadow-xl"
          style={{
            width: WHEEL_SIZE,
            height: WHEEL_SIZE,
            transition: spinning ? "transform 3.2s cubic-bezier(0.17, 0.67, 0.12, 0.99)" : "none",
            transform: `rotate(${rotation}deg)`,
          }}
        >
          {/* Colored segments */}
          <div
            className="w-full h-full rounded-full"
            style={{ background: `conic-gradient(from 0deg, ${gradientStops})` }}
          />

          {/* Segment labels */}
          {SEGMENTS.map((seg, i) => {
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
                {seg.label}
              </span>
            );
          })}

          {/* Center circle */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-white shadow-inner border-2 border-stone-200 flex items-center justify-center">
            <Sparkles className="h-5 w-5 text-amber-400" />
          </div>
        </div>
      </div>

      {/* Spin button */}
      <button
        onClick={spin}
        disabled={spinning || points < 1}
        className="rounded-full bg-emerald-600 px-10 py-3 text-white font-bold text-lg shadow-lg hover:bg-emerald-700 hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95"
      >
        {spinning ? "Spinning..." : `SPIN (1 point)`}
      </button>

      {points < 1 && !loading && (
        <p className="text-xs text-stone-400 mt-2">Visit the menu daily to earn more points!</p>
      )}

      {/* Result message */}
      {message && (
        <div className="mt-6 rounded-xl bg-white border border-stone-200 shadow-sm px-6 py-4 text-center animate-fade-in">
          <p className="text-lg font-semibold text-stone-700">{message}</p>
          <p className="text-xs text-stone-400 mt-1">Try again tomorrow for more points!</p>
        </div>
      )}

      {loading && (
        <div className="animate-pulse text-stone-400 text-sm mt-4">Loading...</div>
      )}
    </div>
  );
}
