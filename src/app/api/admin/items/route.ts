import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const restaurant = await prisma.restaurant.findFirst();
    if (!restaurant) {
      return NextResponse.json({ items: [] });
    }
    const items = await prisma.menuItem.findMany({
      where: { category: { restaurantId: restaurant.id } },
      orderBy: [{ categoryId: "asc" }, { order: "asc" }],
      include: { category: true, tags: true },
    });
    return NextResponse.json({ items });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch items" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, description, price, image, categoryId, available, featured, tags } = body;

    if (!name || price === undefined || !categoryId) {
      return NextResponse.json({ error: "Name, price, and category are required" }, { status: 400 });
    }

    const count = await prisma.menuItem.count({ where: { categoryId } });

    const item = await prisma.menuItem.create({
      data: {
        name,
        description: description || null,
        price: parseFloat(price),
        image: image || null,
        categoryId,
        available: available !== false,
        featured: featured === true,
        order: count,
        tags: {
          create: (tags || []).map((tag: { name: string; icon?: string }) => ({
            name: tag.name,
            icon: tag.icon || null,
          })),
        },
      },
      include: { tags: true, category: true },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to create item" }, { status: 500 });
  }
}
