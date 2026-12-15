"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { readAuthConfig } from "../authentication/config";
import { sameOrigin } from "../authentication/policy";
import { accountClient, verifiedAccount } from "../../lib/supabase/server";
import { applyEquipment } from "../equipment/presets";
import { mergeCatalog } from "../equipment/catalog";
import { starterCatalog } from "../equipment/starter";
import { createDraft } from "../calculators/draft";
import { parseSnapshot } from "./snapshot";
import { readEditable } from "./workspace-snapshot";
import { workspaceSession } from "./workspace-session";

const label = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((value) =>
      [...value].every((character) => character >= " " && character.charCodeAt(0) !== 127),
    );
const idSchema = z.uuid();
const rating = z.string().trim().min(1).pipe(z.coerce.number<string>().positive().max(1_000_000));
const equipmentInput = z.object({
  nickname: label(120),
  status: z.enum(["owned", "considering"]),
  capacity_wh: rating,
  continuous_ac_w: rating,
});
const requestInput = z.object({
  manufacturer: label(80),
  product: label(120),
  model: z.string().trim().max(80),
  url: z.union([
    z.literal(""),
    z
      .url({ protocol: /^https?$/ })
      .max(500)
      .refine((value) => {
        const url = new URL(value);
        return !url.username && !url.password;
      }),
  ]),
  notes: z.string().trim().max(1000),
});

export async function submitEquipmentRequest(_state: string, form: FormData) {
  const config = readAuthConfig();
  if (!config || !sameOrigin((await headers()).get("origin"), config.origin))
    return "Equipment requests are currently unavailable.";
  const parsed = requestInput.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return "Check the product details and enter an HTTP or HTTPS URL if available.";
  try {
    const client = await accountClient(config, true);
    const { data: claims, error: claimsError } = await client.auth.getClaims();
    if (claims?.claims && !(await verifiedAccount(client)))
      return "Verify your email before submitting.";
    if (claimsError && claimsError.name !== "AuthSessionMissingError")
      return "Your session could not be verified. Please retry.";
    const { manufacturer, product, model, url, notes } = parsed.data;
    const { data, error } = await client.rpc("submit_equipment_request", {
      p_manufacturer: manufacturer,
      p_product: product,
      p_model: model,
      p_url: url || null,
      p_notes: notes,
    });
    if (error) return "The request could not be submitted. Try again later.";
    if (!data) return "The request could not be accepted. Check the details or try again later.";
    revalidatePath("/account");
    return "Request received. Matching requests are recorded once.";
  } catch {
    return "Equipment requests are temporarily unavailable.";
  }
}

async function loadPersonalCatalog(client: Awaited<ReturnType<typeof accountClient>>) {
  const { data } = await client
    .from("equipment_publications")
    .select("payload")
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  return mergeCatalog(starterCatalog, data?.payload);
}

export async function mutateWorkspace(_state: string, form: FormData) {
  const config = readAuthConfig();
  if (!config || !sameOrigin((await headers()).get("origin"), config.origin))
    return "Account changes are unavailable.";
  const session = await workspaceSession(true);
  if (!session) return "Sign in to make this change.";
  if (!session.workspaceAllowed) return "Personal workspace access is unavailable.";
  const { client, user } = session;
  const operation = form.get("operation");
  const id = idSchema.safeParse(form.get("id"));
  try {
    if (operation === "profile") {
      const name = label(80).safeParse(form.get("name"));
      const theme = z.enum(["system", "light", "dark"]).safeParse(form.get("theme"));
      if (!theme.success || (!name.success && form.get("name") !== ""))
        return "Check your name and appearance preference.";
      const { error } = await client
        .from("profiles")
        .upsert(
          { display_name: name.success ? name.data : null, preferences: { theme: theme.data } },
          { defaultToNull: false },
        );
      if (error) return "Settings could not be saved.";
    } else if (operation === "add-equipment" || operation === "edit-equipment") {
      const parsed = equipmentInput.safeParse(Object.fromEntries(form));
      if (!parsed.success) return "Enter a nickname, status and positive Wh and W ratings.";
      const catalogId = form.get("catalog");
      if (operation === "add-equipment") {
        let provenance;
        if (typeof catalogId === "string" && catalogId) {
          const catalog = await loadPersonalCatalog(client);
          const record = catalog.records.find((entry) => entry.id === catalogId);
          if (!record) return "That catalog item is no longer available. Refresh and retry.";
          provenance = applyEquipment(createDraft("runtime"), "primary", record, catalog.version)
            .equipment?.primary;
        }
        const { error } = await client
          .from("personal_equipment")
          .insert({ ...parsed.data, provenance });
        if (error) return "Equipment could not be saved.";
      } else {
        if (!id.success) return "Invalid equipment ID.";
        const { data, error } = await client
          .from("personal_equipment")
          .update(parsed.data)
          .eq("id", id.data)
          .eq("user_id", user.id)
          .select("id")
          .maybeSingle();
        if (error || !data) return "Equipment could not be updated.";
      }
    } else {
      if (!id.success) return "Invalid record ID.";
      if (operation === "remove-equipment" || operation === "remove-save") {
        if (form.get("confirm") !== "yes") return "Confirm removal first.";
        const table = operation === "remove-equipment" ? "personal_equipment" : "solar_systems";
        const { data, error } = await client
          .from(table)
          .delete()
          .eq("user_id", user.id)
          .eq("id", id.data)
          .select("id")
          .maybeSingle();
        if (error || !data) return "Record could not be removed.";
      } else if (operation === "rename") {
        const name = label(120).safeParse(form.get("name"));
        if (!name.success) return "Enter a valid name.";
        const { data, error } = await client
          .from("solar_systems")
          .update({ name: name.data })
          .eq("id", id.data)
          .eq("user_id", user.id)
          .select("id")
          .maybeSingle();
        if (error || !data) return "Calculation could not be renamed.";
      } else if (operation === "duplicate") {
        const { data } = await client
          .from("solar_systems")
          .select("name,kind,configuration,editable")
          .eq("id", id.data)
          .eq("user_id", user.id)
          .maybeSingle();
        if (
          !data ||
          !parseSnapshot(data.configuration) ||
          (data.editable && !readEditable(data.editable))
        )
          return "The original configuration could not be read.";
        const { error } = await client.from("solar_systems").insert({
          ...data,
          name: String(data.name).slice(0, 113) + " (copy)",
        });
        if (error) return "The copy could not be saved.";
      } else return "Unknown account change.";
    }
    revalidatePath("/account");
    return "Saved.";
  } catch {
    return "Your changes could not be saved. Please retry.";
  }
}
