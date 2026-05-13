"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Trash2, Star, EyeOff, Plus } from "lucide-react";

interface Tag {
  id: string;
  name: string;
  icon: string | null;
}

interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image: string | null;
  order: number;
  available: boolean;
  featured: boolean;
  categoryId: string;
  tags: Tag[];
}

interface Category {
  id: string;
  name: string;
  slug: string;
  order: number;
  items: MenuItem[];
}

export default function CategoryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [category, setCategory] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchCategory = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/categories");
      const data = await res.json();
      const found = data.categories?.find((c: Category) => c.id === params.id);
      setCategory(found || null);
    } catch (err) {
      console.error("Failed to fetch category", err);
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    if (params.id) fetchCategory();
  }, [params.id, fetchCategory]);

  const deleteItem = async (id: string) => {
    if (!confirm("Delete this item?")) return;
    await fetch(`/api/admin/items/${id}`, { method: "DELETE" });
    fetchCategory();
  };

  const toggleAvailable = async (item: MenuItem) => {
    await fetch(`/api/admin/items/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ available: !item.available }),
    });
    fetchCategory();
  };

  const toggleFeatured = async (item: MenuItem) => {
    await fetch(`/api/admin/items/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ featured: !item.featured }),
    });
    fetchCategory();
  };

  if (loading) {
    return <div className="animate-pulse text-stone-400">Loading category...</div>;
  }

  if (!category) {
    return (
      <div className="text-center py-12">
        <p className="text-stone-500 mb-4">Category not found.</p>
        <button
          onClick={() => router.push("/admin/menu")}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-white text-sm font-medium hover:bg-emerald-700 transition-colors"
        >
          Back to Menu
        </button>
      </div>
    );
  }

  return (
    <div>
      <button
        onClick={() => router.push("/admin/menu")}
        className="flex items-center gap-1 text-sm text-stone-500 hover:text-stone-700 mb-4 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Menu
      </button>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{category.name}</h1>
          <p className="text-sm text-stone-500 mt-1">{category.items.length} item{category.items.length !== 1 ? "s" : ""}</p>
        </div>
        <button
          onClick={() => {
            const form = document.getElementById("add-item-form");
            form?.classList.toggle("hidden");
          }}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-white text-sm font-medium hover:bg-emerald-700 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Item
        </button>
      </div>

      <div id="add-item-form" className="hidden rounded-lg bg-amber-50 border border-amber-200 p-4 mb-6">
        <p className="text-sm text-amber-700">Use the main Menu page to add items to this category.</p>
        <button
          onClick={() => router.push("/admin/menu")}
          className="mt-2 rounded-lg bg-amber-600 px-4 py-1.5 text-white text-xs font-medium hover:bg-amber-700 transition-colors"
        >
          Go to Menu
        </button>
      </div>

      <div className="rounded-lg bg-white border border-stone-200">
        <div className="divide-y divide-stone-100">
          {category.items.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-stone-400">
              No items in this category yet.
            </div>
          ) : (
            category.items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 transition-colors group">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`font-medium text-sm ${!item.available ? "text-stone-400 line-through" : ""}`}>
                      {item.name}
                    </span>
                    {item.featured && <Star className="h-3.5 w-3.5 text-amber-400 fill-amber-400" />}
                    {!item.available && <EyeOff className="h-3.5 w-3.5 text-stone-400" />}
                  </div>
                  {item.description && (
                    <p className="text-xs text-stone-400 truncate mt-0.5">{item.description}</p>
                  )}
                </div>
                <span className="text-sm font-medium text-stone-700">${item.price.toFixed(2)}</span>
                {item.tags.length > 0 && (
                  <div className="hidden sm:flex gap-1">
                    {item.tags.map((tag) => (
                      <span key={tag.id} className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">
                        {tag.icon && <span>{tag.icon}</span>} {tag.name}
                      </span>
                    ))}
                  </div>
                )}
                <button
                  onClick={() => toggleFeatured(item)}
                  className={`rounded-lg p-1.5 transition-colors ${item.featured ? "text-amber-400 hover:bg-amber-50" : "text-stone-300 hover:text-amber-400 hover:bg-amber-50"}`}
                  title="Toggle featured"
                >
                  <Star className="h-4 w-4" />
                </button>
                <button
                  onClick={() => toggleAvailable(item)}
                  className={`rounded-lg p-1.5 transition-colors ${!item.available ? "text-stone-500 hover:bg-stone-100" : "text-stone-300 hover:text-stone-500 hover:bg-stone-100"}`}
                  title="Toggle availability"
                >
                  <EyeOff className="h-4 w-4" />
                </button>
                <button
                  onClick={() => router.push(`/admin/menu`)}
                  className="rounded-lg p-1.5 text-stone-300 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                  title="Edit item"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => deleteItem(item.id)}
                  className="rounded-lg p-1.5 text-stone-300 hover:text-red-600 hover:bg-red-50 transition-colors"
                  title="Delete item"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
