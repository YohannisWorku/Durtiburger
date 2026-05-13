import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const loseMessages = [
  "Almost! Try again!",
  "So close! Next time!",
  "Not today! Spin again!",
  "Missed it! One more try!",
  "Close call! Spin again!",
  "Nice try! Keep going!",
  "So near! Try once more!",
  "Unlucky! One more spin!",
  "Off by a hair! Spin again!",
  "Tough luck! Try again!",
];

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

    const message = loseMessages[Math.floor(Math.random() * loseMessages.length)];

    return NextResponse.json({
      success: false,
      message,
      points: visitor.points,
    });
  } catch {
    return NextResponse.json({ error: "Spin failed" }, { status: 500 });
  }
}
