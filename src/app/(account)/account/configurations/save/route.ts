import { revalidatePath } from "next/cache";
import { FILE_BYTES_LIMIT } from "../../../../../features/calculators/transfers";
import { readAuthConfig } from "../../../../../features/authentication/config";
import { sameOrigin } from "../../../../../features/authentication/policy";
import { workspaceSession } from "../../../../../features/account/workspace-session";
import { prepareWorkspaceSnapshot } from "../../../../../features/account/workspace-snapshot";

const reply = (message: string, status: number, id?: string) =>
  Response.json({ message, id }, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: Request) {
  const config = readAuthConfig();
  if (!config || !sameOrigin(request.headers.get("origin"), config.origin))
    return reply("Account saving is unavailable.", 403);
  const session = await workspaceSession(true);
  if (!session) return reply("Sign in to save to your account.", 401);
  if (!session.workspaceAllowed) return reply("Personal workspace access is unavailable.", 403);
  const url = new URL(request.url);
  const name = (url.searchParams.get("name") ?? "").trim();
  const kind = url.searchParams.get("kind") ?? "calculation";
  if (
    !name ||
    name.length > 120 ||
    [...name].some((character) => character < " " || character.charCodeAt(0) === 127) ||
    (kind !== "calculation" && kind !== "plan")
  )
    return reply("Enter a valid name and save type.", 400);
  const reader = request.body?.getReader();
  if (!reader) return reply("Configuration is missing.", 400);
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > FILE_BYTES_LIMIT) {
        await reader.cancel();
        return reply("Configuration is too large.", 413);
      }
      chunks.push(value);
    }
    const snapshot = prepareWorkspaceSnapshot(
      new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
    );
    if (!snapshot) return reply("Configuration could not be validated.", 400);
    const { data, error } = await session.client
      .from("solar_systems")
      .insert({ name, kind, ...snapshot })
      .select("id")
      .single();
    if (error?.code === "23505") {
      const existing = await session.client
        .from("solar_systems")
        .select("id")
        .eq("user_id", session.user.id)
        .eq("kind", kind)
        .eq("fingerprint", snapshot.fingerprint)
        .maybeSingle();
      if (existing.data)
        return reply("This configuration is already in your account.", 200, existing.data.id);
    }
    if (error || !data) return reply("Save failed. Please try again.", 503);
    revalidatePath("/account");
    return reply("Saved to your account.", 201, data.id);
  } catch {
    return reply("The configuration could not be saved.", 400);
  }
}
