import { prisma } from "../src/lib/prisma";

async function main() {
  const existing = await prisma.restaurant.findFirst();
  if (existing) {
    console.log("Database already has data. Skipping seed.");
    await prisma.$disconnect();
    return;
  }

  const restaurant = await prisma.restaurant.create({
    data: {
      name: "Durti Burger",
      logo: "/api/uploads/durati-burger-logo.png",
      slug: "my-restaurant",
      primaryColor: "#059669",
    },
  });

  const appetizers = await prisma.category.create({
    data: { name: "Appetizers", slug: "appetizers", order: 0, restaurantId: restaurant.id },
  });

  const mains = await prisma.category.create({
    data: { name: "Main Course", slug: "main-course", order: 1, restaurantId: restaurant.id },
  });

  const desserts = await prisma.category.create({
    data: { name: "Desserts", slug: "desserts", order: 2, restaurantId: restaurant.id },
  });

  const drinks = await prisma.category.create({
    data: { name: "Drinks", slug: "drinks", order: 3, restaurantId: restaurant.id },
  });

  await prisma.menuItem.create({
    data: {
      name: "Bruschetta",
      description: "Toasted bread topped with fresh tomatoes, basil, and olive oil",
      price: 8.99,
      image: "https://images.unsplash.com/photo-1761315412730-a6f67208b78d?w=400&h=300&fit=crop",
      order: 0,
      categoryId: appetizers.id,
      tags: { create: [{ name: "Vegetarian", icon: "🌱" }] },
    },
  });

  await prisma.menuItem.create({
    data: {
      name: "Calamari Fritti",
      description: "Crispy fried squid served with marinara sauce",
      price: 10.99,
      image: "https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=400&h=300&fit=crop",
      order: 1,
      categoryId: appetizers.id,
    },
  });

  await prisma.menuItem.create({
    data: {
      name: "Caesar Salad",
      description: "Romaine lettuce, croutons, parmesan with classic Caesar dressing",
      price: 9.99,
      image: "https://images.unsplash.com/photo-1546793665-c74683f339c1?w=400&h=300&fit=crop",
      order: 2,
      categoryId: appetizers.id,
      tags: { create: [{ name: "Gluten-Free", icon: "🌾" }] },
    },
  });

  await prisma.menuItem.create({
    data: {
      name: "Spaghetti Carbonara",
      description: "Creamy egg-based sauce with pancetta and parmesan",
      price: 15.99,
      image: "https://images.unsplash.com/photo-1633337474564-1d9478ca4e2e?w=400&h=300&fit=crop",
      order: 0,
      categoryId: mains.id,
      featured: true,
    },
  });

  await prisma.menuItem.create({
    data: {
      name: "Grilled Salmon",
      description: "Atlantic salmon with lemon butter sauce and seasonal vegetables",
      price: 18.99,
      image: "https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=400&h=300&fit=crop",
      order: 1,
      categoryId: mains.id,
      featured: true,
      tags: { create: [{ name: "Gluten-Free", icon: "🌾" }] },
    },
  });

  await prisma.menuItem.create({
    data: {
      name: "Margherita Pizza",
      description: "San Marzano tomatoes, fresh mozzarella, basil",
      price: 13.99,
      image: "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=400&h=300&fit=crop",
      order: 2,
      categoryId: mains.id,
      tags: { create: [{ name: "Vegetarian", icon: "🌱" }] },
    },
  });

  await prisma.menuItem.create({
    data: {
      name: "Chicken Parmesan",
      description: "Breaded chicken breast with marinara and melted mozzarella",
      price: 16.99,
      image: "https://images.unsplash.com/photo-1632778149955-e80d8ce1421e?w=400&h=300&fit=crop",
      order: 3,
      categoryId: mains.id,
    },
  });

  await prisma.menuItem.create({
    data: {
      name: "Tiramisu",
      description: "Classic Italian dessert with espresso-soaked ladyfingers",
      price: 7.99,
      image: "https://images.unsplash.com/photo-1766232333746-b0a2697d6d0d?w=400&h=300&fit=crop",
      order: 0,
      categoryId: desserts.id,
      featured: true,
    },
  });

  await prisma.menuItem.create({
    data: {
      name: "Panna Cotta",
      description: "Silky vanilla cream with berry compote",
      price: 6.99,
      image: "https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400&h=300&fit=crop",
      order: 1,
      categoryId: desserts.id,
      tags: { create: [{ name: "Gluten-Free", icon: "🌾" }] },
    },
  });

  await prisma.menuItem.create({
    data: {
      name: "Espresso",
      description: "Double shot of our signature espresso blend",
      price: 3.50,
      image: "https://images.unsplash.com/photo-1769264962972-39cc2acd2591?w=400&h=300&fit=crop",
      order: 0,
      categoryId: drinks.id,
    },
  });

  await prisma.menuItem.create({
    data: {
      name: "Italian Soda",
      description: "Sparkling water with your choice of fruit syrup",
      price: 4.50,
      image: "https://images.unsplash.com/photo-1521483451569-e33803c0330c?w=400&h=300&fit=crop",
      order: 1,
      categoryId: drinks.id,
      tags: { create: [{ name: "Vegan", icon: "🌱" }] },
    },
  });

  console.log("Seed data created successfully!");
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error("Seed failed:", e);
  process.exit(1);
});
