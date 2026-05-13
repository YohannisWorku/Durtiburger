"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

export default function AdminQRPage() {
  const [slug, setSlug] = useState<string>("");
  const [restaurantName, setRestaurantName] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin/categories");
        const data = await res.json();
        if (data.categories?.length > 0) {
          const first = data.categories[0];
          const name = first.items?.[0]?.id ? "Restaurant" : "My Restaurant";
          setSlug("my-restaurant");
          setRestaurantName(name);

          const { default: QRCode } = await import("qrcode");
          const url = `${window.location.origin}/r/my-restaurant`;
          const dataUrl = await QRCode.toDataURL(url, { width: 300, margin: 2 });
          setQrDataUrl(dataUrl);
        }
      } catch {
        // no restaurant configured yet
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return <div className="animate-pulse text-stone-400">Loading...</div>;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">QR Code</h1>

      {!slug ? (
        <div className="rounded-lg bg-stone-50 border border-stone-200 p-6 text-center">
          <p className="text-stone-500">No restaurant configured yet. Add menu items first.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-lg bg-white border border-stone-200 p-6">
            <h2 className="font-semibold mb-4">Menu URL</h2>
            <p className="text-sm text-stone-600 mb-2">
              Customers scan this QR code to view the menu:
            </p>
            <p className="text-emerald-600 font-mono text-sm bg-emerald-50 rounded-lg px-4 py-2">
              {typeof window !== "undefined" && `${window.location.origin}/r/${slug}`}
            </p>
          </div>

          <div className="rounded-lg bg-white border border-stone-200 p-6 flex flex-col items-center">
            <h2 className="font-semibold mb-4">Scan to View Menu</h2>
            {qrDataUrl && (
              <Image
                src={qrDataUrl}
                alt={`QR Code for ${restaurantName}`}
                width={300}
                height={300}
                className="rounded-lg"
              />
            )}
            <p className="text-sm text-stone-500 mt-4 text-center">
              Print this QR code and place it on tables
            </p>
          </div>

          <div className="rounded-lg bg-stone-50 border border-stone-200 p-6">
            <h2 className="font-semibold mb-2">Instructions</h2>
            <ol className="list-decimal list-inside text-sm text-stone-600 space-y-1">
              <li>Download or screenshot the QR code above</li>
              <li>Print it and place on your restaurant tables</li>
              <li>Customers scan it with their phone camera</li>
              <li>They&apos;ll see your digital menu instantly</li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
