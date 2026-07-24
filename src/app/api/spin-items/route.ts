import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const cache = new Map<string, { data: { name: string; nameAm: string | null }[]; expiresAt: number }>();
const CACHE_TTL = 60_000;

export async function GET() {
  const cacheKey = "spin-items";
  const cached = cache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return NextResponse.json({ items: cached.data });
  }

  try {
    const items = await prisma.spinItem.findMany({
      orderBy: { order: "asc" },
      select: { name: true, nameAm: true },
    });
    cache.set(cacheKey, { data: items, expiresAt: Date.now() + CACHE_TTL });
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ items: [] });
  }
}
