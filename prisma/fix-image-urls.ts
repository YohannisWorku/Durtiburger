import { prisma } from "../src/lib/prisma";

async function main() {
  // Fix menu item images from /api/uploads/xxx.png to /uploads/xxx.webp
  const items = await prisma.menuItem.findMany({
    where: { image: { startsWith: "/api/uploads/" } },
  });
  for (const item of items) {
    const newImage = item.image!.replace("/api/uploads/", "/uploads/").replace(/\.(png|jpg|jpeg)$/i, ".webp");
    await prisma.menuItem.update({
      where: { id: item.id },
      data: { image: newImage },
    });
    console.log("Fixed item:", item.name, "->", newImage);
  }

  // Fix restaurant logo from /api/uploads/ to /uploads/
  const restaurants = await prisma.restaurant.findMany({
    where: { logo: { startsWith: "/api/uploads/" } },
  });
  for (const r of restaurants) {
    const newLogo = r.logo!.replace("/api/uploads/", "/uploads/").replace(/\.(png|jpg|jpeg)$/i, ".webp");
    await prisma.restaurant.update({
      where: { id: r.id },
      data: { logo: newLogo },
    });
    console.log("Fixed restaurant:", r.name, "->", newLogo);
  }

  console.log("Done. Updated", items.length, "items and", restaurants.length, "restaurants.");
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error("Failed:", e);
  process.exit(1);
});
