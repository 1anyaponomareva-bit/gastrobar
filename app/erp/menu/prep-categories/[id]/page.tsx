import { MenuPrepCategoryEditPage } from "@/components/erp/MenuPrepCategoriesPage";

export default async function ErpMenuPrepCategoryEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MenuPrepCategoryEditPage id={id} />;
}
