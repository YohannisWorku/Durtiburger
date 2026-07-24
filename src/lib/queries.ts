import { prisma } from "./prisma";

export const getRestaurantWithMenu = async (slug: string) => {
  return prisma.restaurant.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      nameAm: true,
      slug: true,
      logo: true,
      primaryColor: true,
      categories: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          name: true,
          nameAm: true,
          items: {
            where: { available: true },
            orderBy: { order: "asc" },
            select: {
              id: true,
              name: true,
              nameAm: true,
              description: true,
              descriptionAm: true,
              price: true,
              image: true,
              available: true,
              featured: true,
              tags: {
                select: { id: true, name: true, icon: true },
              },
            },
          },
        },
      },
    },
  });
};
