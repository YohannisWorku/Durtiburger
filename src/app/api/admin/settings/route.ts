import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";

export async function GET() {
  try {
    const restaurant = await prisma.restaurant.findFirst();
    if (!restaurant) {
      return NextResponse.json({ restaurant: null });
    }
    return NextResponse.json({ restaurant });
  } catch {
    return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { name, slug, logo, primaryColor } = await request.json();

    let restaurant = await prisma.restaurant.findFirst();

    if (!restaurant) {
      restaurant = await prisma.restaurant.create({
        data: {
          name: name || "My Restaurant",
          slug: slug || slugify(name || "my-restaurant"),
          logo: logo || null,
          primaryColor: primaryColor || "#059669",
        },
      });
      return NextResponse.json({ restaurant }, { status: 201 });
    }

    const data: Record<string, string | null> = {};
    if (name !== undefined) data.name = name;
    if (slug !== undefined) data.slug = slug;
    if (logo !== undefined) data.logo = logo;
    if (primaryColor !== undefined) data.primaryColor = primaryColor;

    restaurant = await prisma.restaurant.update({
      where: { id: restaurant.id },
      data,
    });

    return NextResponse.json({ restaurant });
  } catch {
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
