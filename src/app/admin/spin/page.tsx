"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown } from "lucide-react";

interface SpinItem {
  id: string;
  name: string;
  nameAm: string | null;
  order: number;
}

export default function AdminSpinPage() {
  const [items, setItems] = useState<SpinItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newNameAm, setNewNameAm] = useState("");
  const [editing, setEditing] = useState<SpinItem | null>(null);

  const fetchItems = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/spin-items");
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setItems(data.items || []);
    } catch (err) {
      console.error("Failed to fetch spin items", err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const addItem = async () => {
    if (!newName.trim()) return;
    const res = await fetch("/api/admin/spin-items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName, nameAm: newNameAm || null }),
    });
    if (res.ok) {
      setNewName("");
      setNewNameAm("");
      setShowAdd(false);
      fetchItems();
    }
  };

  const deleteItem = async (id: string) => {
    if (!confirm("Delete this spin item?")) return;
    await fetch(`/api/admin/spin-items/${id}`, { method: "DELETE" });
    fetchItems();
  };

  const moveItem = async (id: string, newOrder: number) => {
    await fetch(`/api/admin/spin-items/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order: newOrder }),
    });
    fetchItems();
  };

  const saveEdit = async () => {
    if (!editing || !editing.name.trim()) return;
    await fetch(`/api/admin/spin-items/${editing.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editing.name, nameAm: editing.nameAm || null }),
    });
    setEditing(null);
    fetchItems();
  };

  if (loading) {
    return <div className="animate-pulse text-stone-400">Loading spin items...</div>;
  }

  const maxItems = items.length >= 7;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Spin Wheel Items</h1>
          <p className="text-sm text-stone-500 mt-1">
            {items.length}/7 items &middot; These appear as prizes on the Lucky Spin wheel
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          disabled={maxItems}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Item
        </button>
      </div>

      {showAdd && (
        <div className="rounded-lg bg-white border border-stone-200 p-4 mb-6">
          <div className="flex gap-2 mb-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Item name (English)"
              className="flex-1 rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              onKeyDown={(e) => e.key === "Enter" && addItem()}
              autoFocus
            />
            <button onClick={addItem} className="rounded-lg bg-emerald-600 px-4 py-2 text-white text-sm font-medium hover:bg-emerald-700">
              Add
            </button>
            <button
              onClick={() => { setShowAdd(false); setNewName(""); setNewNameAm(""); }}
              className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-600 hover:bg-stone-50"
            >
              Cancel
            </button>
          </div>
          <input
            value={newNameAm}
            onChange={(e) => setNewNameAm(e.target.value)}
            placeholder="Item name (አማርኛ)"
            className="w-full rounded-lg border border-stone-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            onKeyDown={(e) => e.key === "Enter" && addItem()}
          />
        </div>
      )}

      {items.length === 0 ? (
        <div className="text-center py-12 text-stone-400">
          No spin items yet. Add items that will appear as prizes on the wheel.
        </div>
      ) : (
        <div className="rounded-lg bg-white border border-stone-200 divide-y divide-stone-100">
          {items.map((item, i) => (
            <div key={item.id} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 transition-colors">
              <div className="flex flex-col gap-0.5 shrink-0">
                <button
                  onClick={() => moveItem(item.id, item.order - 1)}
                  disabled={i === 0}
                  className="p-0.5 text-stone-300 hover:text-stone-600 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => moveItem(item.id, item.order + 1)}
                  disabled={i === items.length - 1}
                  className="p-0.5 text-stone-300 hover:text-stone-600 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>

              {editing?.id === item.id ? (
                <div className="flex-1 flex items-center gap-2">
                  <input
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    autoFocus
                    onKeyDown={(e) => e.key === "Enter" && saveEdit()}
                  />
                  <input
                    value={editing.nameAm || ""}
                    onChange={(e) => setEditing({ ...editing, nameAm: e.target.value || null })}
                    placeholder="አማርኛ"
                    className="w-32 rounded-lg border border-stone-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    onKeyDown={(e) => e.key === "Enter" && saveEdit()}
                  />
                  <button onClick={saveEdit} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs text-white font-medium hover:bg-emerald-700">
                    Save
                  </button>
                  <button onClick={() => setEditing(null)} className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-600 hover:bg-stone-50">
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-stone-400 w-5">#{i + 1}</span>
                      <span className="font-medium text-sm text-stone-800">{item.name}</span>
                      {item.nameAm && (
                        <span className="text-xs text-stone-400">/ {item.nameAm}</span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => setEditing({ ...item })}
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
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {maxItems && (
        <p className="text-xs text-amber-600 mt-3 text-center">
          Maximum of 7 items reached. Remove one to add another.
        </p>
      )}
    </div>
  );
}
