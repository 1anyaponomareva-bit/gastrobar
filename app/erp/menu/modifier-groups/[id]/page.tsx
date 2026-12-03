import { ModifierGroupEditPage } from "@/components/erp/ModifierGroupsPage";

export default async function ErpMenuModifierGroupEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ModifierGroupEditPage id={id} />;
}
