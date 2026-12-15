import "server-only";
import { cache } from "react";
import { workspaceSession } from "../account/workspace-session";

export const administratorSession = cache(async (writable = false) => {
  const session = await workspaceSession(writable);
  if (!session?.workspaceAllowed) return null;
  const { data, error } = await session.client.rpc("catalog_admin_access");
  if (error || (data !== "allowed" && data !== "mfa")) return null;
  return { ...session, access: data as "allowed" | "mfa" };
});
