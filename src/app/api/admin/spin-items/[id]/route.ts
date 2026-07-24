import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

function stripHtml(v: string): string {
  return v.replace(/<[^>]*>/g, "");
}

const updateSpinItemSchema = z.object({
  name: z.string().min(1).max(100).optional().transform((v) => v ? stripHtml(v) : v),
  nameAm: z.string().nullable().optional().transform((v) => v ? stripHtml(v) : v),
  order: z.number().int().min(0).optional(),
});

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = updateSpinItemSchema.parse(body);

    const data: Record<string, unknown> = {};
    if (parsed.name !== undefined) data.name = parsed.name;
    if (parsed.nameAm !== undefined) data.nameAm = parsed.nameAm;
    if (parsed.order !== undefined) data.order = parsed.order;

    const item = await prisma.spinItem.update({
      where: { id },
      data,
    });

    return NextResponse.json({ item });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to update spin item" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await prisma.spinItem.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete spin item" }, { status: 500 });
  }
}
