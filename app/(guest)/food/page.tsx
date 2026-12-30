import type { Metadata } from "next";
import { PosterTestBottomNav } from "@/components/poster-test/PosterTestBottomNav";
import { PosterTestFoodMenu } from "@/components/poster-test/PosterTestFoodMenu";
import type { PosterFoodMenuItem } from "@/lib/poster/mapProducts";
import { getPosterMenuForVenue } from "@/lib/poster/menuService";

export const metadata: Metadata = {
  title: "GASTROFOOD — Menu",
};

export const dynamic = "force-dynamic";

export default async function PosterTestFoodPage() {
  const menu = await getPosterMenuForVenue("food");

  return (
    <div className="poster-test-food-light">
      <PosterTestFoodMenu
        items={(menu.items as PosterFoodMenuItem[]) ?? []}
        loadError={menu.success ? null : menu.errorText ?? menu.error ?? "Unknown error"}
      />
      <PosterTestBottomNav />
    </div>
  );
}
