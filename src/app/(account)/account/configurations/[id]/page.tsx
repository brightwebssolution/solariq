import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { workspaceSession } from "../../../../../features/account/workspace-session";
import { calculatorFor, readEditable } from "../../../../../features/account/workspace-snapshot";
import { parseSnapshot } from "../../../../../features/account/snapshot";
import { Calculator } from "../../../../../features/calculators/calculator";

export const metadata = { title: "Saved configuration" };

export default async function ConfigurationPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await workspaceSession();
  if (!session) redirect("/login");
  if (!session.workspaceAllowed) notFound();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { data, error } = await session.client
    .from("solar_systems")
    .select("name,configuration,editable")
    .eq("id", id)
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (error) throw new Error("Configuration could not be loaded.");
  if (!data) notFound();
  const snapshot = parseSnapshot(data.configuration);
  const draft = snapshot ? readEditable(data.editable) : null;
  return (
    <section className="workspace">
      <Link href="/account#saved" prefetch={false}>
        Back to saved workspace
      </Link>
      <h1>{data.name}</h1>
      {draft ? (
        <>
          <p>
            {calculatorFor(draft.mode)?.title}. Review the original inputs and choose Calculate to
            generate a new result.
          </p>
          <Calculator key={id} mode={draft.mode} savedDraft={draft} />
        </>
      ) : snapshot ? (
        <>
          <p>
            This older save contains the original engine inputs. Download them to retain the
            versioned record.
          </p>
          <a
            download="solariq-engine-inputs.json"
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(snapshot, null, 2))
            }
          >
            Download original engine inputs
          </a>
        </>
      ) : (
        <p>The saved configuration uses an unsupported or invalid version.</p>
      )}
    </section>
  );
}
