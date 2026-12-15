import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { workspaceSession } from "../../../../../features/account/workspace-session";
import { calculatorFor } from "../../../../../features/account/workspace-snapshot";
import { Calculator } from "../../../../../features/calculators/calculator";
import { createDraft } from "../../../../../features/calculators/draft";
import { equipmentReference } from "../../../../../features/equipment/catalog";

export const metadata = { title: "Calculate with personal equipment" };

export default async function PersonalEquipmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const session = await workspaceSession();
  if (!session) redirect("/login");
  if (!session.workspaceAllowed) notFound();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { mode } = await searchParams;
  if (mode !== "runtime" && mode !== "simulation" && mode !== "compare") notFound();
  const { data, error } = await session.client
    .from("personal_equipment")
    .select("nickname,capacity_wh,continuous_ac_w,provenance")
    .eq("id", id)
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (error) throw new Error("Equipment could not be loaded.");
  if (!data) notFound();
  const draft = createDraft(mode);
  draft.fields.batteryWh = String(data.capacity_wh);
  draft.fields.inverterMaximum = String(data.continuous_ac_w);
  const reference = equipmentReference.safeParse(data.provenance);
  if (reference.success) draft.equipment = { primary: reference.data };
  return (
    <section className="workspace">
      <Link href="/account#equipment" prefetch={false}>
        Back to personal equipment
      </Link>
      <h1>
        {calculatorFor(mode)?.title} with {data.nickname}
      </h1>
      <Calculator key={id + mode} mode={mode} savedDraft={draft} />
    </section>
  );
}
