"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Pencil, Trash2, GripVertical, Star, EyeOff } from "lucide-react";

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
  order: number;
  available: boolean;
  featured: boolean;
  categoryId: string;
  tags: Tag[];
  category?: { id: string; name: string };
}

interface Category {
  id: string;
  name: string;
  nameAm: string | null;
  slug: string;
  order: number;
  items: MenuItem[];
}

export default function AdminMenuPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryNameAm, setNewCategoryNameAm] = useState("");
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [showItemForm, setShowItemForm] = useState(false);

  const fetchMenu = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/categories");
      const data = await res.json();
      setCategories(data.categories);
    } catch (err) {
      console.error("Failed to fetch menu", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMenu();
  }, [fetchMenu]);

  const addCategory = async () => {
    if (!newCategoryName.trim()) return;
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCategoryName, nameAm: newCategoryNameAm || null }),
    });
    if (res.ok) {
      setNewCategoryName("");
      setNewCategoryNameAm("");
      setShowAddCategory(false);
      fetchMenu();
    }
  };

  const deleteCategory = async (id: string) => {
    if (!confirm("Delete this category and all its items?")) return;
    await fetch(`/api/admin/categories/${id}`, { method: "DELETE" });
    fetchMenu();
  };

  const deleteItem = async (id: string) => {
    if (!confirm("Delete this item?")) return;
    await fetch(`/api/admin/items/${id}`, { method: "DELETE" });
    fetchMenu();
  };

  const toggleAvailable = async (item: MenuItem) => {
    await fetch(`/api/admin/items/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ available: !item.available }),
    });
    fetchMenu();
  };

  const toggleFeatured = async (item: MenuItem) => {
    await fetch(`/api/admin/items/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ featured: !item.featured }),
    });
    fetchMenu();
  };

  if (loading) {
    return <div className="animate-pulse text-stone-400">Loading menu...</div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Menu</h1>
        <button
          onClick={() => setShowAddCategory(true)}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-white text-sm font-medium hover:bg-emerald-700 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Category
        </button>
      </div>

      {showAddCategory && (
        <div className="rounded-lg bg-white border border-stone-200 p-4 mb-6">
          <div className="flex gap-2 mb-2">
            <input
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Category name (English)"
              className="flex-1 rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              onKeyDown={(e) => e.key === "Enter" && addCategory()}
              autoFocus
            />
            <button onClick={addCategory} className="rounded-lg bg-emerald-600 px-4 py-2 text-white text-sm font-medium hover:bg-emerald-700">
              Add
            </button>
            <button onClick={() => { setShowAddCategory(false); setNewCategoryName(""); setNewCategoryNameAm(""); }} className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-600 hover:bg-stone-50">
              Cancel
            </button>
          </div>
          <input
            value={newCategoryNameAm}
            onChange={(e) => setNewCategoryNameAm(e.target.value)}
            placeholder="Category name (አማርኛ)"
            className="w-full rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            onKeyDown={(e) => e.key === "Enter" && addCategory()}
          />
        </div>
      )}

      {categories.length === 0 ? (
        <div className="text-center py-12 text-stone-400">
          No categories yet. Add your first category to get started.
        </div>
      ) : (
        <div className="space-y-6">
          {categories.map((category) => (
            <div key={category.id} className="rounded-lg bg-white border border-stone-200">
              <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <GripVertical className="h-4 w-4 text-stone-300" />
                  <h2 className="font-semibold text-stone-800">{category.name}</h2>
                  <span className="text-xs text-stone-400">({category.items.length} items)</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setEditingItem({
                        id: "",
                        name: "",
                        nameAm: "",
                        description: "",
                        descriptionAm: "",
                        price: 0,
                        image: "",
                        order: category.items.length,
                        available: true,
                        featured: false,
                        categoryId: category.id,
                        tags: [],
                      });
                      setShowItemForm(true);
                    }}
                    className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm text-emerald-600 hover:bg-emerald-50 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Item
                  </button>
                  <button
                    onClick={() => deleteCategory(category.id)}
                    className="rounded-lg p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="divide-y divide-stone-100">
                {category.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 transition-colors group">
                    <GripVertical className="h-4 w-4 text-stone-200 group-hover:text-stone-400 transition-colors shrink-0" />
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
                      onClick={() => { setEditingItem(item); setShowItemForm(true); }}
                      className="rounded-lg p-1.5 text-stone-300 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => deleteItem(item.id)}
                      className="rounded-lg p-1.5 text-stone-300 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                {category.items.length === 0 && (
                  <div className="px-4 py-6 text-center text-sm text-stone-400">
                    No items in this category. Click &ldquo;Add Item&rdquo; to add one.
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showItemForm && editingItem && (
        <ItemFormModal
          item={editingItem}
          categories={categories}
          onClose={() => { setShowItemForm(false); setEditingItem(null); }}
          onSave={() => { setShowItemForm(false); setEditingItem(null); fetchMenu(); }}
        />
      )}
    </div>
  );
}

function ItemFormModal({
  item,
  categories,
  onClose,
  onSave,
}: {
  item: MenuItem;
  categories: Category[];
  onClose: () => void;
  onSave: () => void;
}) {
  const [name, setName] = useState(item.name);
  const [nameAm, setNameAm] = useState(item.nameAm || "");
  const [description, setDescription] = useState(item.description || "");
  const [descriptionAm, setDescriptionAm] = useState(item.descriptionAm || "");
  const [price, setPrice] = useState(item.price.toString());
  const [image, setImage] = useState(item.image || "");
  const [categoryId, setCategoryId] = useState(item.categoryId);
  const [available, setAvailable] = useState(item.available);
  const [featured, setFeatured] = useState(item.featured);
  const [tags, setTags] = useState<{ name: string; icon: string }[]>(
    item.tags?.map((t) => ({ name: t.name, icon: t.icon || "" })) || []
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const isNew = !item.id;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/admin/upload", { method: "POST", body: formData });
    const data = await res.json();
    setImage(data.url);
    setUploading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const body = {
      name,
      nameAm: nameAm || null,
      description: description || null,
      descriptionAm: descriptionAm || null,
      price: parseFloat(price),
      image: image || null,
      categoryId,
      available,
      featured,
      tags: tags.filter((t) => t.name),
    };

    const res = isNew
      ? await fetch("/api/admin/items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      : await fetch(`/api/admin/items/${item.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });

    if (res.ok) onSave();
    else setSaving(false);
  };

  const addTag = () => {
    setTags([...tags, { name: "", icon: "" }]);
  };

  const updateTag = (index: number, field: "name" | "icon", value: string) => {
    const newTags = [...tags];
    newTags[index] = { ...newTags[index], [field]: value };
    setTags(newTags);
  };

  const removeTag = (index: number) => {
    setTags(tags.filter((_, i) => i !== index));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-stone-200">
          <h2 className="text-lg font-semibold">{isNew ? "Add Item" : "Edit Item"}</h2>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Name (English) *</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Name (አማርኛ)</label>
            <input
              value={nameAm}
              onChange={(e) => setNameAm(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Description (English)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Description (አማርኛ)</label>
            <textarea
              value={descriptionAm}
              onChange={(e) => setDescriptionAm(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Price *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Category *</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Image</label>
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="Image URL or upload"
                className="flex-1 rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <label className="cursor-pointer rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-600 hover:bg-stone-50 transition-colors">
                {uploading ? "..." : "Upload"}
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={available}
                onChange={(e) => setAvailable(e.target.checked)}
                className="rounded border-stone-300 text-emerald-600 focus:ring-emerald-500"
              />
              Available
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="rounded border-stone-300 text-amber-400 focus:ring-amber-500"
              />
              Featured
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-stone-700">Dietary Tags</label>
              <button type="button" onClick={addTag} className="text-xs text-emerald-600 hover:text-emerald-700">
                + Add tag
              </button>
            </div>
            <div className="space-y-2">
              {tags.map((tag, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    value={tag.name}
                    onChange={(e) => updateTag(i, "name", e.target.value)}
                    placeholder="Tag name (e.g. Vegan)"
                    className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <input
                    value={tag.icon}
                    onChange={(e) => updateTag(i, "icon", e.target.value)}
                    placeholder="Icon (e.g. 🌱)"
                    className="w-20 rounded-lg border border-stone-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button type="button" onClick={() => removeTag(i)} className="text-stone-400 hover:text-red-600">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-600 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white font-medium hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : isNew ? "Add Item" : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
