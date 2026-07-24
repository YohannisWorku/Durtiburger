import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

function stripHtml(v: string): string {
  return v.replace(/<[^>]*>/g, "");
}

const createSpinItemSchema = z.object({
  name: z.string().min(1).max(100).transform(stripHtml),
  nameAm: z.string().nullable().optional().transform((v) => v ? stripHtml(v) : v),
});

export async function GET() {
  try {
    const items = await prisma.spinItem.findMany({
      orderBy: { order: "asc" },
    });
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: "Failed to fetch spin items" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createSpinItemSchema.parse(body);

    const count = await prisma.spinItem.count();

    const item = await prisma.spinItem.create({
      data: {
        name: parsed.name,
        nameAm: parsed.nameAm || null,
        order: count,
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to create spin item" }, { status: 500 });
  }
}
