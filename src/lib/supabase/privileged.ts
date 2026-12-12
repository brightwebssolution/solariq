import "server-only";

import { createClient } from "@supabase/supabase-js";
import { legacyKeyRole, type AuthConfig } from "../../features/authentication/config";
import { privateFetch } from "./server";

function deletionKey() {
  const key = process.env.SOLARIQ_SUPABASE_SECRET_KEY?.trim();
  return key &&
    (/^sb_secret_[A-Za-z0-9_-]{16,160}$/.test(key) || legacyKeyRole(key, "service_role"))
    ? key
    : null;
}

export function deletionAvailable() {
  return deletionKey() !== null;
}

export async function deleteVerifiedAccount(config: AuthConfig, userId: string) {
  const key = deletionKey();
  if (!key) return false;
  const admin = createClient(config.provider, key, {
    auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: false },
    global: { fetch: privateFetch },
  });
  const { error } = await admin.auth.admin.deleteUser(userId, false);
  return !error;
}
