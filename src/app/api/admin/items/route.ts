import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

function stripHtml(v: string): string {
  return v.replace(/<[^>]*>/g, "");
}

const createItemSchema = z.object({
  name: z.string().min(1).max(200).transform(stripHtml),
  nameAm: z.string().nullable().optional().transform((v) => v ? stripHtml(v) : v),
  description: z.string().nullable().optional().transform((v) => v ? stripHtml(v) : v),
  descriptionAm: z.string().nullable().optional().transform((v) => v ? stripHtml(v) : v),
  price: z.number().min(0, "Price must be 0 or greater"),
  image: z.string().nullable().optional(),
  categoryId: z.string().min(1),
  available: z.boolean().optional(),
  featured: z.boolean().optional(),
  tags: z.array(z.object({ name: z.string().transform(stripHtml), icon: z.string().nullable().optional() })).optional(),
});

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
    const parsed = createItemSchema.parse(body);

    const count = await prisma.menuItem.count({ where: { categoryId: parsed.categoryId } });

    const item = await prisma.menuItem.create({
      data: {
        name: parsed.name,
        nameAm: parsed.nameAm || null,
        description: parsed.description || null,
        descriptionAm: parsed.descriptionAm || null,
        price: parsed.price,
        image: parsed.image || null,
        categoryId: parsed.categoryId,
        available: parsed.available !== false,
        featured: parsed.featured === true,
        order: count,
        tags: {
          create: (parsed.tags || []).map((tag: { name: string; icon?: string | null }) => ({
            name: tag.name,
            icon: tag.icon || null,
          })),
        },
      },
      include: { tags: true, category: true },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to create item" }, { status: 500 });
  }
}
