import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const { deviceId } = await request.json();
    if (!deviceId) {
      return NextResponse.json({ error: "deviceId required" }, { status: 400 });
    }

    let visitor = await prisma.visitor.findUnique({ where: { deviceId } });
    if (!visitor || visitor.points < 1) {
      return NextResponse.json({ error: "Not enough points" }, { status: 400 });
    }

    visitor = await prisma.visitor.update({
      where: { id: visitor.id },
      data: { points: { decrement: 1 } },
    });

    return NextResponse.json({ points: visitor.points });
  } catch {
    return NextResponse.json({ error: "Spin failed" }, { status: 500 });
  }
}
