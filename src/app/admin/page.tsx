import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { QrCode, Settings, Plus } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const restaurant = await prisma.restaurant.findFirst();
  const categoryCount = await prisma.category.count();
  const itemCount = await prisma.menuItem.count();
  const unavailableCount = await prisma.menuItem.count({ where: { available: false } });

  const quickActions = [
    { href: "/admin/menu", label: "Add Menu Item", icon: Plus, color: "bg-emerald-600 hover:bg-emerald-700" },
    { href: "/admin/settings", label: "Settings", icon: Settings, color: "bg-stone-600 hover:bg-stone-700" },
    { href: "/admin/qr", label: "View QR Code", icon: QrCode, color: "bg-amber-600 hover:bg-amber-700" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>

      {!restaurant ? (
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-6 mb-6">
          <h2 className="font-semibold text-amber-800 mb-2">No restaurant configured yet</h2>
          <p className="text-amber-700 mb-4">
            Go to the Menu section to create categories and items. A default restaurant will be created automatically.
          </p>
          <Link
            href="/admin/menu"
            className="inline-block rounded-lg bg-amber-600 px-4 py-2 text-white text-sm font-medium hover:bg-amber-700 transition-colors"
          >
            Go to Menu
          </Link>
        </div>
      ) : (
        <div className="rounded-lg bg-white border border-stone-200 p-6 mb-6">
          <h2 className="font-semibold text-lg mb-2">{restaurant.name}</h2>
          <p className="text-sm text-stone-500">
            Menu URL: <Link href={`/r/${restaurant.slug}`} className="text-emerald-600 hover:underline" target="_blank">/r/{restaurant.slug}</Link>
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="rounded-lg bg-white border border-stone-200 p-6">
          <p className="text-3xl font-bold text-emerald-600">{categoryCount}</p>
          <p className="text-sm text-stone-500 mt-1">Categories</p>
        </div>
        <div className="rounded-lg bg-white border border-stone-200 p-6">
          <p className="text-3xl font-bold text-emerald-600">{itemCount}</p>
          <p className="text-sm text-stone-500 mt-1">Menu Items</p>
        </div>
        <div className="rounded-lg bg-white border border-stone-200 p-6">
          <p className="text-3xl font-bold text-stone-600">{unavailableCount}</p>
          <p className="text-sm text-stone-500 mt-1">Unavailable</p>
        </div>
      </div>

      <h2 className="text-lg font-semibold mb-3">Quick Actions</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className={`flex items-center gap-3 rounded-lg ${action.color} px-5 py-4 text-white font-medium transition-colors`}
            >
              <Icon className="h-5 w-5" />
              {action.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
