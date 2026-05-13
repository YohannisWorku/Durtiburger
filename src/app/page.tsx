import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
      <h1 className="text-4xl font-bold mb-4">DigiMenu</h1>
      <p className="text-stone-600 mb-8">Digital menu for your restaurant</p>
      <div className="flex gap-4">
        <Link
          href="/admin"
          className="rounded-lg bg-emerald-600 px-6 py-3 text-white font-medium hover:bg-emerald-700 transition-colors"
        >
          Admin Panel
        </Link>
      </div>
    </main>
  );
}
