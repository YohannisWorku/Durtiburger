import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

function stripHtml(v: string): string {
  return v.replace(/<[^>]*>/g, "");
}

const updateItemSchema = z.object({
  name: z.string().min(1).max(200).optional().transform((v) => v ? stripHtml(v) : v),
  nameAm: z.string().nullable().optional().transform((v) => v ? stripHtml(v) : v),
  description: z.string().nullable().optional().transform((v) => v ? stripHtml(v) : v),
  descriptionAm: z.string().nullable().optional().transform((v) => v ? stripHtml(v) : v),
  price: z.number().min(0, "Price must be 0 or greater").optional(),
  image: z.string().nullable().optional(),
  categoryId: z.string().optional(),
  order: z.number().int().min(0).optional(),
  available: z.boolean().optional(),
  featured: z.boolean().optional(),
  tags: z.array(z.object({ name: z.string().transform(stripHtml), icon: z.string().nullable().optional() })).optional(),
});

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = updateItemSchema.parse(body);

    const data: Record<string, unknown> = {};
    if (parsed.name !== undefined) data.name = parsed.name;
    if (parsed.nameAm !== undefined) data.nameAm = parsed.nameAm;
    if (parsed.description !== undefined) data.description = parsed.description;
    if (parsed.descriptionAm !== undefined) data.descriptionAm = parsed.descriptionAm;
    if (parsed.price !== undefined) data.price = parsed.price;
    if (parsed.image !== undefined) data.image = parsed.image;
    if (parsed.categoryId !== undefined) data.categoryId = parsed.categoryId;
    if (parsed.order !== undefined) data.order = parsed.order;
    if (parsed.available !== undefined) data.available = parsed.available;
    if (parsed.featured !== undefined) data.featured = parsed.featured;

    if (parsed.tags !== undefined) {
      await prisma.dietaryTag.deleteMany({ where: { itemId: id } });
      for (const tag of parsed.tags) {
        await prisma.dietaryTag.create({
          data: { name: tag.name, icon: tag.icon || null, itemId: id },
        });
      }
    }

    const item = await prisma.menuItem.update({
      where: { id },
      data,
      include: { tags: true, category: true },
    });

    return NextResponse.json({ item });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to update item" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await prisma.menuItem.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Failed to delete item" }, { status: 500 });
  }
}
