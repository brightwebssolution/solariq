import Link from "next/link";
import { WorkspaceForm } from "../account/workspace-form";
import { starterCatalog } from "../equipment/starter";
import { changeCatalog } from "./actions";

export const sections = {
  overview: "Overview",
  models: "Equipment catalog",
  taxonomy: "Manufacturers and categories",
  requests: "Customer requests",
  users: "Account support",
  versions: "Published versions",
  audit: "Audit history",
  settings: "Settings",
} as const;
export type Section = keyof typeof sections;
type Row = Record<string, unknown>;
const row = (data: unknown): Row =>
  data && typeof data === "object" && !Array.isArray(data) ? (data as Row) : {};
const rows = (data: unknown) => (Array.isArray(data) ? data.map(row) : []);
const value = (data: unknown) =>
  typeof data === "string" || typeof data === "number" ? String(data) : "";

function Field({
  name,
  label,
  initial,
  required = false,
  type = "text",
}: {
  name: string;
  label: string;
  initial?: unknown;
  required?: boolean;
  type?: string;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value(initial)}
        required={required}
        step={type === "number" ? "any" : undefined}
      />
    </label>
  );
}
function Confirm() {
  return (
    <label>
      <input type="checkbox" name="confirm" value="yes" required /> Confirm operational change
    </label>
  );
}
function DraftForm({
  model = {},
  request,
  fixedId,
  discovery = false,
}: {
  model?: Row;
  request?: string;
  fixedId?: string;
  discovery?: boolean;
}) {
  const spec = row(model.spec);
  const content = row(model.editorial);
  return (
    <WorkspaceForm
      action={changeCatalog}
      operation={discovery ? "discover" : "draft"}
      id={fixedId}
      label={discovery ? "Record discovery" : "Save draft"}
    >
      {!fixedId && <Field name="id" label="Stable model slug" required />}
      {request && <input type="hidden" name="request" value={request} />}
      <Field
        name="manufacturer"
        label="Existing manufacturer slug"
        initial={model.manufacturer}
        required
      />
      <label>
        Category
        <select name="category" defaultValue={value(model.category) || "portable-power-station"}>
          <option value="portable-power-station">Portable power station</option>
          <option value="solar-generator">Solar generator</option>
        </select>
      </label>
      <Field name="series" label="Series" initial={model.series} required />
      <Field name="model" label="Model name" initial={model.model} required />
      <Field name="modelNumber" label="Exact model number" initial={model.model_number} />
      <p>Nigeria market (NG)</p>
      <Field
        name="capacityWh"
        label="Nominal capacity (Wh)"
        initial={spec.capacityWh}
        type="number"
      />
      <Field
        name="continuousAcW"
        label="Continuous AC output (W)"
        initial={spec.continuousAcW}
        type="number"
      />
      <Field
        name="source"
        label="Manufacturer specification URL"
        initial={spec.source}
        type="url"
      />
      <Field name="verifiedOn" label="Verification date" initial={spec.verifiedOn} type="date" />
      <label>
        Verification evidence
        <textarea name="evidence" maxLength={2000} defaultValue={value(model.evidence)} />
      </label>
      <details>
        <summary>Equipment page and search metadata</summary>
        <Field name="title" label="Page and search title" initial={content.title} />
        <label>
          Search description
          <textarea name="description" maxLength={180} defaultValue={value(content.description)} />
        </label>
        <label>
          Equipment guidance
          <textarea name="guide" rows={8} maxLength={4000} defaultValue={value(content.guide)} />
        </label>
        <label>
          <input type="checkbox" name="index" defaultChecked={content.index === true} /> Allow
          indexing and sitemap inclusion after publication
        </label>
      </details>
    </WorkspaceForm>
  );
}

function Model({ model }: { model: Row }) {
  const id = value(model.id);
  const state = value(model.state);
  const next =
    state === "draft"
      ? ["review"]
      : state === "review"
        ? ["verify", "return"]
        : state === "verified"
          ? ["publish", "return"]
          : state === "published"
            ? ["archive"]
            : [];
  return (
    <li>
      <h3>{value(model.model)}</h3>
      <p>
        {id} · {state} · Specification {value(model.revision)}
      </p>
      {state === "draft" && (
        <details>
          <summary>Product image</summary>
          <WorkspaceForm action={changeCatalog} operation="media" id={id} label="Save draft image">
            <label>
              Product PNG
              <input type="file" name="image" accept="image/png" required />
            </label>
            <p>RGB or RGBA PNG. Up to 256 KiB and 1024 pixels per side.</p>
            <label>
              Usage rights and source
              <textarea name="rights" maxLength={500} required />
            </label>
            <label>
              <input type="checkbox" name="rightsConfirmed" value="yes" required /> I confirm
              permission to publish this image.
            </label>
          </WorkspaceForm>
          <WorkspaceForm
            action={changeCatalog}
            operation="remove-media"
            id={id}
            label="Remove draft image"
          />
        </details>
      )}
      {["draft", "published", "archived", "discovery"].includes(state) && (
        <details>
          <summary>
            {state === "published" || state === "archived" ? "Draft a new revision" : "Edit draft"}
          </summary>
          <DraftForm fixedId={id} model={model} />
        </details>
      )}
      {next.map((action) => (
        <WorkspaceForm
          key={action}
          action={changeCatalog}
          operation={action}
          id={id}
          label={
            {
              review: "Send to review",
              verify: "Verify specification",
              return: "Return to draft",
              publish: "Publish equipment",
              archive: "Archive equipment",
            }[action] ?? action
          }
        >
          {["publish", "archive"].includes(action) && <Confirm />}
        </WorkspaceForm>
      ))}
    </li>
  );
}
function Manufacturer({ data }: { data?: Row }) {
  return (
    <WorkspaceForm
      action={changeCatalog}
      operation="manufacturer"
      id={data ? value(data.slug) : undefined}
      label="Save manufacturer"
    >
      {!data && <Field name="id" label="Manufacturer slug" required />}
      <Field name="name" label="Manufacturer name" initial={data?.name} required />
      <Field name="website" label="Official website" initial={data?.website} type="url" />
    </WorkspaceForm>
  );
}

function Request({ data }: { data: Row }) {
  const id = value(data.id);
  return (
    <li>
      <h3>
        {value(data.manufacturer)} {value(data.product)}
      </h3>
      <p>
        {value(data.model)} · {value(data.decision || data.status)} · Matching submissions{" "}
        {value(data.matching_requests)}
      </p>
      {value(data.product_url) && <p>{value(data.product_url)}</p>}
      {value(data.notes) && <p>{value(data.notes)}</p>}
      <details>
        <summary>Review submission</summary>
        <WorkspaceForm action={changeCatalog} operation="request" id={id} label="Save decision">
          <label>
            Decision
            <select name="decision" defaultValue={value(data.decision) || "in_review"}>
              <option value="in_review">In review</option>
              <option value="duplicate">Duplicate</option>
              <option value="rejected">Rejected</option>
              <option value="completed">Completed</option>
            </select>
          </label>
          <Field name="model" label="Associated managed model slug" initial={data.model_id} />
          <label>
            Internal notes
            <textarea name="notes" maxLength={2000} defaultValue={value(data.internal_notes)} />
          </label>
        </WorkspaceForm>
      </details>
      <details>
        <summary>Convert to equipment draft</summary>
        <DraftForm request={id} model={{ model: data.product, model_number: data.model }} />
      </details>
    </li>
  );
}

export function AdministrationDashboard({
  section,
  data,
  page,
  query,
}: {
  section: Section;
  data: unknown;
  page: number;
  query: string;
}) {
  const items = rows(data);
  const details = row(data);
  const manufacturers = rows(details.manufacturers);
  const paginated = section !== "settings" && section !== "overview";
  function href(next: number) {
    return "/admin?" + new URLSearchParams({ section, q: query, page: String(next) });
  }
  return (
    <section className="workspace-panel">
      <h2>{sections[section]}</h2>
      {paginated && section !== "taxonomy" && (
        <form action="/admin" className="workspace-form">
          <input type="hidden" name="section" value={section} />
          <Field name="q" label="Search this module" initial={query} />
          <button className="button">Search</button>
        </form>
      )}
      {section === "overview" && (
        <>
          <dl className="workspace-stats">
            {Object.entries({
              accounts: "Registered accounts",
              publishedTotal: "Published equipment",
              requests: "Open requests",
              configurations: "Saved configurations",
            }).map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{value(details[key]) || "0"}</dd>
              </div>
            ))}
          </dl>
          {(["byState", "byManufacturer", "byCategory"] as const).map((key) => (
            <section key={key}>
              <h3>
                {
                  {
                    byState: "Managed equipment by state",
                    byManufacturer: "Managed equipment by manufacturer",
                    byCategory: "Managed equipment by category",
                  }[key]
                }
              </h3>
              {Object.keys(row(details[key])).length ? (
                <dl>
                  {Object.entries(row(details[key])).map(([name, count]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>{value(count)}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p>No managed models yet.</p>
              )}
            </section>
          ))}
        </>
      )}
      {section === "models" && (
        <>
          <details>
            <summary>Create equipment draft</summary>
            <DraftForm />
          </details>
          <details>
            <summary>Record a discovery</summary>
            <DraftForm discovery />
          </details>
          <details>
            <summary>Archive a starter preset</summary>
            <WorkspaceForm
              action={changeCatalog}
              operation="archive-starter"
              label="Archive starter preset"
            >
              <label>
                Starter preset
                <select name="id">
                  {starterCatalog.records.map((preset) => (
                    <option value={preset.id} key={preset.id}>
                      {preset.manufacturer} {preset.model}
                    </option>
                  ))}
                </select>
              </label>
              <Confirm />
            </WorkspaceForm>
          </details>
          <ul className="workspace-list">
            {items.map((model) => (
              <Model model={model} key={value(model.id)} />
            ))}
          </ul>
        </>
      )}
      {section === "taxonomy" && (
        <>
          <details>
            <summary>Add manufacturer</summary>
            <Manufacturer />
          </details>
          <ul className="workspace-list">
            {manufacturers.map((item) => (
              <li key={value(item.slug)}>
                <details>
                  <summary>
                    {value(item.name)} · {value(item.slug)}
                  </summary>
                  <Manufacturer data={item} />
                </details>
              </li>
            ))}
          </ul>
          <h3>Supported categories</h3>
          {rows(details.categories).map((item) => (
            <WorkspaceForm
              action={changeCatalog}
              operation="category"
              id={value(item.id)}
              key={value(item.id)}
              label="Save category label"
            >
              <Field name="name" label={value(item.id)} initial={item.name} required />
            </WorkspaceForm>
          ))}
        </>
      )}
      {section === "requests" && (
        <ul className="workspace-list">
          {items.map((request) => (
            <Request key={value(request.id)} data={request} />
          ))}
        </ul>
      )}
      {section === "users" && (
        <ul className="workspace-list">
          {items.map((item) => (
            <li key={value(item.id)}>
              <strong>{value(item.id)}</strong>
              <span>
                {item.verified ? "Email verified" : "Verification pending"} ·{" "}
                {item.administrator ? "Administrator" : "Account holder"}
              </span>
              <span>Registered {value(item.created_at).slice(0, 10)}</span>
              <span>{item.restricted ? "Workspace restricted" : "Workspace available"}</span>
              {!item.administrator && (
                <details>
                  <summary>Manage workspace access</summary>
                  <WorkspaceForm
                    action={changeCatalog}
                    operation={item.restricted ? "unrestrict" : "restrict"}
                    id={value(item.id)}
                    label={
                      item.restricted ? "Restore workspace access" : "Restrict workspace access"
                    }
                  >
                    <Confirm />
                  </WorkspaceForm>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
      {section === "versions" && (
        <ul className="workspace-list">
          {items.map((item) => (
            <li key={value(item.model_id) + ":" + value(item.revision)}>
              <h3>
                {value(item.model_id)} · Version {value(item.revision)}
              </h3>
              <p>
                {value(row(item.specification).capacityWh)} Wh ·{" "}
                {value(row(item.specification).continuousAcW)} W
              </p>
              <p>{value(item.evidence)}</p>
            </li>
          ))}
        </ul>
      )}
      {section === "audit" && (
        <ul className="workspace-list">
          {items.map((item) => (
            <li key={value(item.id)}>
              <h3>{value(item.action)}</h3>
              <p>
                {value(item.target)} · {value(item.occurred_at)}
              </p>
              <p>Actor {value(item.actor) || "Database operator"}</p>
            </li>
          ))}
        </ul>
      )}
      {section === "settings" && (
        <WorkspaceForm
          action={changeCatalog}
          operation="settings"
          id="equipment-requests"
          label="Save request availability"
        >
          <label>
            <input type="checkbox" name="open" defaultChecked={details.requestsOpen === true} />{" "}
            Accept new equipment requests
          </label>
          <Confirm />
        </WorkspaceForm>
      )}
      {paginated && (
        <>
          {(section === "taxonomy" ? !manufacturers.length : !items.length) && (
            <p>No records match this page.</p>
          )}
          <div className="action-row">
            {page > 0 && (
              <Link href={href(page - 1)} prefetch={false}>
                Previous page
              </Link>
            )}
            {(section === "taxonomy" ? manufacturers : items).length === 25 && (
              <Link href={href(page + 1)} prefetch={false}>
                Next page
              </Link>
            )}
          </div>
        </>
      )}
    </section>
  );
}
