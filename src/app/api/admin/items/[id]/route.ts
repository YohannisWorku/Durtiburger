import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, description, price, image, categoryId, order, available, featured, tags } = body;

    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = name;
    if (description !== undefined) data.description = description;
    if (price !== undefined) data.price = parseFloat(price);
    if (image !== undefined) data.image = image;
    if (categoryId !== undefined) data.categoryId = categoryId;
    if (typeof order === "number") data.order = order;
    if (available !== undefined) data.available = available;
    if (featured !== undefined) data.featured = featured;

    if (tags !== undefined) {
      await prisma.dietaryTag.deleteMany({ where: { itemId: id } });
      for (const tag of tags) {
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
