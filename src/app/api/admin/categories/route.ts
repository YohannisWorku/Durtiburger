import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";
import { z } from "zod";

function stripHtml(v: string): string {
  return v.replace(/<[^>]*>/g, "");
}

const createCategorySchema = z.object({
  name: z.string().min(1).max(100).transform(stripHtml),
  nameAm: z.string().nullable().optional().transform((v) => v ? stripHtml(v) : v),
});

const updateCategorySchema = z.object({
  name: z.string().min(1).max(100).optional().transform((v) => v ? stripHtml(v) : v),
  nameAm: z.string().nullable().optional().transform((v) => v ? stripHtml(v) : v),
});

export async function GET() {
  try {
    const restaurant = await prisma.restaurant.findFirst();
    if (!restaurant) {
      return NextResponse.json({ categories: [] });
    }
    const categories = await prisma.category.findMany({
      where: { restaurantId: restaurant.id },
      orderBy: { order: "asc" },
      include: {
        items: {
          orderBy: { order: "asc" },
          include: { tags: true },
        },
      },
    });
    return NextResponse.json({ categories });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch categories" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createCategorySchema.parse(body);

    let restaurant = await prisma.restaurant.findFirst();
    if (!restaurant) {
      restaurant = await prisma.restaurant.create({
        data: { name: "My Restaurant", slug: "my-restaurant" },
      });
    }

    const count = await prisma.category.count({ where: { restaurantId: restaurant.id } });
    const category = await prisma.category.create({
      data: {
        name: parsed.name,
        nameAm: parsed.nameAm || null,
        slug: slugify(parsed.name),
        order: count,
        restaurantId: restaurant.id,
      },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}
