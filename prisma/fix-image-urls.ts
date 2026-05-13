import { prisma } from "../src/lib/prisma";

async function main() {
  const items = await prisma.menuItem.findMany({
    where: { image: { startsWith: "/uploads/" } },
  });
  for (const item of items) {
    await prisma.menuItem.update({
      where: { id: item.id },
      data: { image: item.image!.replace("/uploads/", "/api/uploads/") },
    });
    console.log("Fixed:", item.name);
  }
  console.log("Done. Updated", items.length, "items.");
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error("Failed:", e);
  process.exit(1);
});
