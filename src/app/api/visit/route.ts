import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const { deviceId } = await request.json();
    if (!deviceId) {
      return NextResponse.json({ error: "deviceId required" }, { status: 400 });
    }

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!checkRateLimit(`visit:${ip}`, 20, 24 * 60 * 60 * 1000)) {
      return NextResponse.json({ error: "Too many visits from this network" }, { status: 429 });
    }

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    let visitor = await prisma.visitor.findUnique({ where: { deviceId } });

    if (!visitor) {
      visitor = await prisma.visitor.create({
        data: { deviceId, points: 1, lastVisit: now },
      });
      return NextResponse.json({ points: visitor.points, visitedToday: true, isNew: true });
    }

    const lastVisit = visitor.lastVisit;
    const lastDate = lastVisit
      ? new Date(lastVisit.getFullYear(), lastVisit.getMonth(), lastVisit.getDate())
      : null;

    const alreadyVisitedToday = lastDate && lastDate.getTime() === today.getTime();

    if (alreadyVisitedToday) {
      return NextResponse.json({ points: visitor.points, visitedToday: false });
    }

    visitor = await prisma.visitor.update({
      where: { id: visitor.id },
      data: { points: { increment: 1 }, lastVisit: now },
    });

    return NextResponse.json({ points: visitor.points, visitedToday: true });
  } catch {
    return NextResponse.json({ error: "Failed to track visit" }, { status: 500 });
  }
}
