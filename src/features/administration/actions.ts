"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { readAuthConfig } from "../authentication/config";
import { sameOrigin } from "../authentication/policy";
import { starterCatalog } from "../equipment/starter";
import { normalizeEquipmentPng, pngLimit } from "../equipment/png";
import { administratorSession } from "./session";

type MfaState = { message: string; secret?: string; factor?: string };
const slug = z
  .string()
  .max(96)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const text = (max: number) => z.string().trim().min(1).max(max);
const optional = (max: number) => z.string().trim().max(max).nullish();
const https = z
  .url({ protocol: /^https$/ })
  .max(512)
  .refine((input) => {
    const url = new URL(input);
    return !url.username && !url.password;
  });

async function checkedSession() {
  const config = readAuthConfig();
  if (!config || !sameOrigin((await headers()).get("origin"), config.origin)) return null;
  return administratorSession(true);
}

export async function manageMfa(previous: MfaState, form: FormData): Promise<MfaState> {
  const session = await checkedSession();
  if (session?.access !== "mfa") return { message: "MFA setup is unavailable." };
  const { mfa } = session.client.auth;
  if (form.get("operation") === "enroll") {
    const list = await mfa.listFactors();
    if (list.error || list.data.totp.length) return { message: "Use your enrolled authenticator." };
    const pending = list.data.all.filter(
      (factor) => factor.factor_type === "totp" && factor.status === "unverified",
    );
    for (const factor of pending) {
      if ((await mfa.unenroll({ factorId: factor.id })).error)
        return { message: "Could not reset the pending enrollment." };
    }
    const result = await mfa.enroll({
      factorType: "totp",
      issuer: "SolarIQ",
      friendlyName: "SolarIQ administration",
    });
    if (result.error) return { message: "Authenticator enrollment failed." };
    return {
      message: "Add this key to your authenticator and enter its six-digit code.",
      secret: result.data.totp.secret,
      factor: result.data.id,
    };
  }
  const code = z
    .string()
    .regex(/^\d{6}$/)
    .safeParse(form.get("code"));
  const factors = await mfa.listFactors();
  const factor = factors.data?.all.find(
    (item) =>
      item.factor_type === "totp" &&
      (previous.factor ? item.id === previous.factor : item.status === "verified"),
  );
  if (!code.success || !factor)
    return { ...previous, message: "Enter a valid authenticator code." };
  const response = await mfa.challengeAndVerify({ factorId: factor.id, code: code.data });
  if (response.error)
    return { ...previous, message: "The code could not be verified. Try a fresh code." };
  redirect("/admin");
}

const draftInput = z.object({
  manufacturer: slug,
  category: z.enum(["portable-power-station", "solar-generator"]),
  series: text(64),
  model: text(96),
  modelNumber: optional(64),
  capacityWh: z
    .string()
    .trim()
    .refine((value) => value === "" || (Number(value) > 0 && Number(value) <= 1000000)),
  continuousAcW: z
    .string()
    .trim()
    .refine((value) => value === "" || (Number(value) > 0 && Number(value) <= 1000000)),
  source: z.union([https, z.literal("")]),
  verifiedOn: z.union([z.iso.date(), z.literal("")]),
  evidence: optional(2000),
  request: z.union([z.uuid(), z.literal("")]).nullish(),
  title: optional(90),
  description: optional(180),
  guide: optional(4000),
  index: z.literal("on").optional(),
});

export async function changeCatalog(_previous: string, form: FormData): Promise<string> {
  const session = await checkedSession();
  if (session?.access !== "allowed") return "Administrator MFA is required.";
  const action = form.get("operation");
  const id = form.get("id");
  if (typeof id !== "string" || typeof action !== "string") return "Missing action or identifier.";
  let data: Record<string, unknown> = {};
  if (action === "media" || action === "remove-media") {
    if (!slug.safeParse(id).success) return "Invalid model identifier.";
    if (action === "media") {
      const file = form.get("image");
      const rights = z.string().trim().min(12).max(500).safeParse(form.get("rights"));
      if (
        !(file instanceof File) ||
        file.size > pngLimit ||
        file.type !== "image/png" ||
        !rights.success ||
        form.get("rightsConfirmed") !== "yes"
      )
        return "Choose an authorized PNG within 256 KiB and record your usage rights.";
      const png = normalizeEquipmentPng(Buffer.from(await file.arrayBuffer()));
      if (!png) return "Use an RGB or RGBA PNG up to 1024 pixels per side.";
      data = { png: png.toString("hex"), rights: rights.data };
    }
  } else if (action === "draft" || action === "discover") {
    const result = draftInput.safeParse(Object.fromEntries(form));
    if (!slug.safeParse(id).success || !result.success)
      return "Enter valid model details and ratings.";
    const {
      capacityWh,
      continuousAcW,
      source,
      verifiedOn,
      evidence,
      request,
      title,
      description,
      guide,
      index,
      ...model
    } = result.data;
    if (
      (title || description || guide || index) &&
      (!(title && description && guide) || description.length < 70 || guide.length < 350)
    )
      return "For a public page, enter a title, at least 70 characters of description and 350 characters of guidance.";
    data = {
      ...model,
      spec: {
        capacityWh: capacityWh ? Number(capacityWh) : null,
        continuousAcW: continuousAcW ? Number(continuousAcW) : null,
        source,
        verifiedOn,
      },
      evidence,
      request: request || null,
      editorial: title ? { title, description, guide, index: index === "on" } : null,
    };
  } else if (action === "manufacturer" || action === "category") {
    const name = text(64).safeParse(form.get("name"));
    const website = z.union([https, z.literal(""), z.null()]).safeParse(form.get("website"));
    if (!slug.safeParse(id).success || !name.success || !website.success)
      return "Enter a valid name and HTTPS website.";
    data = { name: name.data, website: website.data };
  } else if (action === "request") {
    const result = z
      .object({
        decision: z.enum(["in_review", "duplicate", "rejected", "completed"]),
        model: z.union([slug, z.literal("")]),
        notes: z.string().trim().max(2000),
      })
      .safeParse(Object.fromEntries(form));
    if (!z.uuid().safeParse(id).success || !result.success)
      return "Enter a valid request decision.";
    data = result.data;
  } else if (action === "restrict" || action === "unrestrict") {
    if (!z.uuid().safeParse(id).success) return "Invalid account identifier.";
  } else if (action === "settings") {
    data = { open: form.get("open") === "on" };
  } else if (
    ["review", "verify", "publish", "archive", "return", "archive-starter"].includes(action)
  ) {
    if (!slug.safeParse(id).success) return "Invalid model identifier.";
    if (action === "archive-starter" && !starterCatalog.records.some((record) => record.id === id))
      return "Select a starter preset.";
  } else return "Unknown operation.";
  if (
    ["publish", "archive", "archive-starter", "settings", "restrict", "unrestrict"].includes(
      action,
    ) &&
    form.get("confirm") !== "yes"
  )
    return "Confirm the change before continuing.";
  const { error } = await session.client.rpc("catalog_admin_write", {
    p_action: action,
    p_id: id,
    p_data: data,
  });
  if (error?.code === "23505") return "That identifier or model identity already exists.";
  if (error) return "Change rejected. Check the required fields and lifecycle state.";
  revalidatePath("/admin");
  return "Change saved.";
}
