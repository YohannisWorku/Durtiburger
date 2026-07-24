import { getRestaurantWithMenu } from "@/lib/queries";
import MenuContent from "./MenuContent";

export const revalidate = 60;

export default async function MenuPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = await getRestaurantWithMenu(slug);

  if (!restaurant) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8">
        <div className="text-center max-w-sm">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-stone-200 flex items-center justify-center">
            <svg className="h-8 w-8 text-stone-400" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-stone-800 mb-2">Menu not found</h1>
          <p className="text-stone-500 text-sm leading-relaxed">
            The restaurant you&apos;re looking for doesn&apos;t exist or has been removed.
          </p>
        </div>
      </div>
    );
  }

  return <MenuContent restaurant={restaurant} />;
}
