import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";
import { z } from "zod";

function stripHtml(v: string): string {
  return v.replace(/<[^>]*>/g, "");
}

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
    const body = await request.json();
    const parsed = z.object({
      name: z.string().min(1).max(100).optional().transform((v) => v ? stripHtml(v) : v),
      nameAm: z.string().nullable().optional().transform((v) => v ? stripHtml(v) : v),
      slug: z.string().min(1).max(100).optional(),
      logo: z.string().nullable().optional(),
      primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    }).parse(body);

    let restaurant = await prisma.restaurant.findFirst();

    if (!restaurant) {
      restaurant = await prisma.restaurant.create({
        data: {
          name: parsed.name || "My Restaurant",
          slug: parsed.slug || slugify(parsed.name || "my-restaurant"),
          logo: parsed.logo || null,
          primaryColor: parsed.primaryColor || "#059669",
        },
      });
      return NextResponse.json({ restaurant }, { status: 201 });
    }

    const data: Record<string, string | null> = {};
    if (parsed.name !== undefined) data.name = parsed.name;
    if (parsed.nameAm !== undefined) data.nameAm = parsed.nameAm;
    if (parsed.slug !== undefined) data.slug = parsed.slug;
    if (parsed.logo !== undefined) data.logo = parsed.logo;
    if (parsed.primaryColor !== undefined) data.primaryColor = parsed.primaryColor;

    restaurant = await prisma.restaurant.update({
      where: { id: restaurant.id },
      data,
    });

    return NextResponse.json({ restaurant });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
