"use client";

import { useEffect, useState } from "react";
import { Upload, CheckCircle } from "lucide-react";
import { slugify } from "@/lib/utils";

export default function AdminSettingsPage() {
  const [name, setName] = useState("");
  const [nameAm, setNameAm] = useState("");
  const [slug, setSlug] = useState("");
  const [logo, setLogo] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#059669");
  const [colorText, setColorText] = useState("#059669");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.restaurant) {
          setName(data.restaurant.name || "");
          setNameAm(data.restaurant.nameAm || "");
          setSlug(data.restaurant.slug || "");
          setLogo(data.restaurant.logo || "");
          const color = data.restaurant.primaryColor || "#059669";
          setPrimaryColor(color);
          setColorText(color);
        }
      })
      .catch(() => setError("Failed to load settings"))
      .finally(() => setLoading(false));
  }, []);

  const handleNameChange = (value: string) => {
    setName(value);
    setSlug(slugify(value));
  };

  const handleColorChange = (value: string) => {
    setPrimaryColor(value);
    setColorText(value);
  };

  const handleColorTextChange = (value: string) => {
    setColorText(value);
    if (/^#[0-9a-fA-F]{6}$/.test(value)) {
      setPrimaryColor(value);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (data.url) setLogo(data.url);
    } catch {
      setError("Failed to upload logo");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name || null,
          nameAm: nameAm || null,
          slug: slug || null,
          logo: logo || null,
          primaryColor: /^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : "#059669",
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setName("");
    setNameAm("");
    setSlug("");
    setLogo("");
    setPrimaryColor("#059669");
    setColorText("#059669");
  };

  if (loading) {
    return <div className="animate-pulse text-stone-400">Loading settings...</div>;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Settings</h1>

      <div className="space-y-6">
        <div className="rounded-lg bg-white border border-stone-200 p-6">
          <h2 className="font-semibold text-lg mb-4">Restaurant Details</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Restaurant Name (English)</label>
              <input
                type="text"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Bella Italia"
                className="w-full rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Restaurant Name (አማርኛ)</label>
              <input
                type="text"
                value={nameAm}
                onChange={(e) => setNameAm(e.target.value)}
                placeholder="ለምሳሌ ቤላ ኢጣሊያ"
                className="w-full rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Slug</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="menu-url-identifier"
                className="w-full rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <p className="text-xs text-stone-400 mt-1">Appears in the menu URL: /r/{slug || "your-slug"}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Logo</label>
              <div className="flex items-start gap-4">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={logo}
                      onChange={(e) => setLogo(e.target.value)}
                      placeholder="Paste image URL..."
                      className="flex-1 rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <label className="cursor-pointer rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-600 hover:bg-stone-50 transition-colors shrink-0">
                      {uploading ? (
                        <span className="flex items-center gap-1.5">
                          <span className="inline-block h-3 w-3 border-2 border-stone-400 border-t-transparent rounded-full animate-spin" />
                          Uploading
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5">
                          <Upload className="h-4 w-4" />
                          Upload
                        </span>
                      )}
                      <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" disabled={uploading} />
                    </label>
                  </div>
                </div>
                <div className="h-16 w-16 shrink-0 rounded-lg border border-stone-200 overflow-hidden flex items-center justify-center bg-stone-50">
                  {logo ? (
                    <img src={logo} alt="Logo preview" className="h-full w-full object-cover" />
                  ) : (
                    <div className="text-center">
                      <Upload className="h-5 w-5 text-stone-300 mx-auto" />
                      <span className="text-[10px] text-stone-400 block leading-none mt-0.5">Preview</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-lg bg-white border border-stone-200 p-6">
          <h2 className="font-semibold text-lg mb-4">Branding</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Primary Color</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => handleColorChange(e.target.value)}
                  className="h-10 w-10 rounded-lg border border-stone-300 cursor-pointer bg-transparent p-0.5"
                />
                <input
                  type="text"
                  value={colorText}
                  onChange={(e) => handleColorTextChange(e.target.value)}
                  placeholder="#059669"
                  className="w-28 rounded-lg border border-stone-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500 uppercase"
                />
                <div className="h-8 w-8 rounded-full border border-stone-200" style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : "#059669" }} />
              </div>
            </div>
            <div className="rounded-lg bg-stone-50 border border-stone-200 p-4">
              <p className="text-xs text-stone-500 mb-2">Preview</p>
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium" style={{ color: /^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : "#059669" }}>
                  {name || "Your Restaurant"}
                </span>
                <span
                  className="rounded-full px-3 py-1 text-xs text-white"
                  style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : "#059669" }}
                >
                  Menu Item
                </span>
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">{error}</div>
        )}

        {saved && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-700 flex items-center gap-2">
            <CheckCircle className="h-4 w-4" />
            Settings saved successfully
          </div>
        )}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="rounded-lg border border-stone-300 px-6 py-2 text-sm text-stone-600 hover:bg-stone-50 transition-colors"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-lg bg-emerald-600 px-6 py-2 text-sm text-white font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
