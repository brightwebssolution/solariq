import Link from "next/link";
import { tools } from "../../content/public-pages";
import { mergeCatalog, equipmentReference } from "../equipment/catalog";
import { starterCatalog } from "../equipment/starter";
import { mutateWorkspace } from "./workspace-actions";
import { WorkspaceForm } from "./workspace-form";
import { GuestImport } from "./guest-import";
import { PersonalEquipmentFields } from "./personal-equipment-fields";
import { EquipmentRequest } from "./equipment-request";
import { calculatorFor } from "./workspace-snapshot";
import type { workspaceSession } from "./workspace-session";

type Search = Record<string, string | string[] | undefined>;
const pageSize = 24;
const date = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export async function Dashboard({
  session,
  search,
}: {
  session: NonNullable<Awaited<ReturnType<typeof workspaceSession>>>;
  search: Search;
}) {
  const { client, user } = session;
  const name = typeof search.q === "string" ? search.q.trim().slice(0, 120) : "";
  const mode = calculatorFor(search.mode);
  const kind = search.kind === "plan" || search.kind === "calculation" ? search.kind : "";
  const page =
    typeof search.page === "string" && /^\d{1,4}$/.test(search.page)
      ? Math.max(1, Number(search.page))
      : 1;
  const filters = new URLSearchParams();
  if (name) filters.set("q", name);
  if (mode) filters.set("mode", mode.mode);
  if (kind) filters.set("kind", kind);
  function pageUrl(value: number) {
    const params = new URLSearchParams(filters);
    params.set("page", String(value));
    return "/account?" + params + "#saved";
  }

  let savedQuery = client
    .from("solar_systems")
    .select("id,name,kind,calculator_mode,created_at", { count: "exact" })
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .order("id")
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (name) savedQuery = savedQuery.ilike("name", "%" + name.replace(/[\\%_]/g, "\\$&") + "%");
  if (kind) savedQuery = savedQuery.eq("kind", kind);
  if (mode) savedQuery = savedQuery.eq("calculator_mode", mode.mode);
  const [saved, equipment, requests, publication, profile, savesCount] = await Promise.all([
    savedQuery,
    client
      .from("personal_equipment")
      .select("id,nickname,status,capacity_wh,continuous_ac_w,provenance")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    client
      .from("equipment_requests")
      .select("id,manufacturer,product,model,status,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    client
      .from("equipment_publications")
      .select("payload")
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle(),
    client.from("profiles").select("display_name,preferences").eq("id", user.id).maybeSingle(),
    client
      .from("solar_systems")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
  ]);
  const catalog = mergeCatalog(starterCatalog, publication.data?.payload);
  const options = catalog.records.map(({ id, manufacturer, model, capacityWh, continuousAcW }) => ({
    id,
    title: manufacturer + " " + model,
    ratings: { capacityWh, continuousAcW },
  }));

  return (
    <div className="workspace">
      <nav aria-label="Personal workspace">
        <a href="#saved">Saved workspace</a>
        <a href="#equipment">Equipment</a>
        <a href="#requests">Requests</a>
        <a href="#settings">Settings</a>
      </nav>
      <dl className="workspace-stats">
        <div>
          <dt>Saved configurations</dt>
          <dd>{savesCount.count ?? "Unavailable"}</dd>
        </div>
        <div>
          <dt>Personal equipment</dt>
          <dd>{equipment.data?.length ?? "Unavailable"}</dd>
        </div>
        <div>
          <dt>Equipment requests</dt>
          <dd>{requests.data?.length ?? "Unavailable"}</dd>
        </div>
      </dl>
      <section id="saved" className="workspace-panel" aria-labelledby="saved-title">
        <h2 id="saved-title">Saved calculations and plans</h2>
        <p>
          Open an original configuration to review its inputs. Select Calculate when you want a new
          result.
        </p>
        <GuestImport />
        <form action="/account#saved" className="workspace-form">
          <label>
            Search by name
            <input type="search" name="q" defaultValue={name} maxLength={120} />
          </label>
          <label>
            Calculator
            <select name="mode" defaultValue={mode?.mode ?? ""}>
              <option value="">All calculators</option>
              {tools.map((item) => (
                <option key={item.mode} value={item.mode}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Save type
            <select name="kind" defaultValue={kind}>
              <option value="">All saves</option>
              <option value="calculation">Calculations</option>
              <option value="plan">Energy plans</option>
            </select>
          </label>
          <button className="button">Apply filters</button>
        </form>
        {saved.error ? (
          <p role="alert">Saved configurations could not be loaded.</p>
        ) : !saved.data.length ? (
          <p>
            {filters.size || page > 1
              ? "No configurations match this page."
              : "Save your first calculation from any calculator."}
          </p>
        ) : (
          <ul className="workspace-list">
            {saved.data.map((row) => (
              <li key={row.id}>
                <h3>{row.name}</h3>
                <p>
                  {calculatorFor(row.calculator_mode)?.title ?? "Saved configuration"} ·{" "}
                  {row.kind === "plan" ? "Energy plan" : "Calculation"} ·{" "}
                  {date.format(new Date(row.created_at))}
                </p>
                <Link
                  className="button"
                  href={"/account/configurations/" + row.id}
                  prefetch={false}
                >
                  Open original configuration
                </Link>
                <details>
                  <summary>Manage {row.name}</summary>
                  <WorkspaceForm
                    action={mutateWorkspace}
                    operation="rename"
                    id={row.id}
                    label="Rename"
                  >
                    <label>
                      Name
                      <input name="name" defaultValue={row.name} required maxLength={120} />
                    </label>
                  </WorkspaceForm>
                  <WorkspaceForm
                    action={mutateWorkspace}
                    operation="duplicate"
                    id={row.id}
                    label="Duplicate"
                  />
                  <RemoveForm operation="remove-save" id={row.id} />
                </details>
              </li>
            ))}
          </ul>
        )}
        <div className="action-row">
          {page > 1 && (
            <Link href={pageUrl(page - 1)} prefetch={false}>
              Previous page
            </Link>
          )}
          {saved.count && saved.count > page * pageSize ? (
            <Link href={pageUrl(page + 1)} prefetch={false}>
              Next page
            </Link>
          ) : null}
        </div>
      </section>
      <section id="equipment" className="workspace-panel" aria-labelledby="equipment-title">
        <h2 id="equipment-title">Personal equipment</h2>
        {equipment.error ? (
          <p role="alert">Personal equipment could not be loaded.</p>
        ) : !equipment.data.length ? (
          <p>Add a verified station or enter your own ratings to use in a calculator.</p>
        ) : (
          <ul className="workspace-list">
            {equipment.data.map((row) => {
              const source = equipmentReference.safeParse(row.provenance);
              return (
                <li key={row.id}>
                  <h3>{row.nickname}</h3>
                  <p>
                    {row.status === "owned" ? "Owned" : "Considering"} · {row.capacity_wh} Wh ·{" "}
                    {row.continuous_ac_w} W AC
                  </p>
                  {source.success && (
                    <p>
                      Catalog specification {source.data.specVersion} · {source.data.capacityWh} Wh
                      · {source.data.continuousAcW} W AC
                    </p>
                  )}
                  <div className="action-row">
                    <Link href={"/account/equipment/" + row.id + "?mode=runtime"} prefetch={false}>
                      Estimate runtime
                    </Link>
                    <Link
                      href={"/account/equipment/" + row.id + "?mode=simulation"}
                      prefetch={false}
                    >
                      Model solar and battery
                    </Link>
                    <Link href={"/account/equipment/" + row.id + "?mode=compare"} prefetch={false}>
                      Compare systems
                    </Link>
                  </div>
                  <details>
                    <summary>Manage {row.nickname}</summary>
                    <WorkspaceForm
                      action={mutateWorkspace}
                      operation="edit-equipment"
                      id={row.id}
                      label="Save equipment changes"
                    >
                      <PersonalEquipmentFields
                        existing={{
                          nickname: row.nickname,
                          status: row.status,
                          capacityWh: row.capacity_wh,
                          continuousAcW: row.continuous_ac_w,
                        }}
                      />
                    </WorkspaceForm>
                    <RemoveForm operation="remove-equipment" id={row.id} />
                  </details>
                </li>
              );
            })}
          </ul>
        )}
        <details className="form-section">
          <summary>Add equipment</summary>
          <WorkspaceForm action={mutateWorkspace} operation="add-equipment" label="Save equipment">
            <PersonalEquipmentFields options={options} />
          </WorkspaceForm>
        </details>
      </section>
      <section id="requests" className="workspace-panel" aria-labelledby="requests-title">
        <h2 id="requests-title">Equipment requests</h2>
        {requests.error ? (
          <p role="alert">Requests could not be loaded.</p>
        ) : !requests.data.length ? (
          <p>You have no equipment requests.</p>
        ) : (
          <ul className="workspace-list">
            {requests.data.map((row) => (
              <li key={row.id}>
                <h3>
                  {row.manufacturer} {row.product} {row.model}
                </h3>
                <p>
                  {row.status === "in_review"
                    ? "In review"
                    : row.status === "closed"
                      ? "Closed"
                      : "Submitted"}{" "}
                  · {date.format(new Date(row.created_at))}
                </p>
              </li>
            ))}
          </ul>
        )}
        <EquipmentRequest />
      </section>
      <section id="settings" className="workspace-panel" aria-labelledby="settings-title">
        <h2 id="settings-title">Profile and appearance</h2>
        {profile.error && <p role="alert">Profile settings could not be loaded.</p>}
        <WorkspaceForm action={mutateWorkspace} operation="profile" label="Save preferences">
          <label>
            Display name
            <input name="name" defaultValue={profile.data?.display_name ?? ""} maxLength={80} />
          </label>
          <label>
            Account appearance
            <select name="theme" defaultValue={profile.data?.preferences?.theme ?? "system"}>
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
        </WorkspaceForm>
        <Link href="/forgot-password" prefetch={false}>
          Change password by email
        </Link>
      </section>
    </div>
  );
}

function RemoveForm({ operation, id }: { operation: string; id: string }) {
  return (
    <WorkspaceForm
      action={mutateWorkspace}
      operation={operation}
      id={id}
      label="Delete permanently"
    >
      <label>
        <input type="checkbox" name="confirm" value="yes" required /> Confirm deletion
      </label>
    </WorkspaceForm>
  );
}
