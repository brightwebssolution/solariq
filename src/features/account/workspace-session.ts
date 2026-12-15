import "server-only";
import { cache } from "react";
import { readAuthConfig } from "../authentication/config";
import { accountClient, verifiedAccount } from "../../lib/supabase/server";

export const workspaceSession = cache(async (writable = false) => {
  const config = readAuthConfig();
  if (!config) return null;
  const client = await accountClient(config, writable);
  const user = await verifiedAccount(client);
  if (!user) return null;
  const { data, error } = await client.rpc("workspace_access_allowed");
  return { client, user, workspaceAllowed: data === true || error?.code === "PGRST202" };
});
