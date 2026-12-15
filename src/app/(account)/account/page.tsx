import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthForm } from "../../../features/authentication/auth-form";
import { UnavailableAccount } from "../../../features/authentication/auth-page";
import { readAuthConfig } from "../../../features/authentication/config";
import { deletionAvailable } from "../../../lib/supabase/privileged";
import { Dashboard } from "../../../features/account/dashboard";
import { workspaceSession } from "../../../features/account/workspace-session";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const config = readAuthConfig();
  if (!config) return <UnavailableAccount />;
  const session = await workspaceSession();
  if (!session) redirect("/login");

  return (
    <div className="workspace">
      <section className="workspace-panel">
        <h1>Your SolarIQ account</h1>
        <p>
          Signed in as <strong>{session.user.email}</strong>
        </p>
        <p>Personal energy workspace</p>
        <Link className="button" href="/#calculators" prefetch={false}>
          Go to calculators
        </Link>
      </section>
      <Suspense fallback={<p role="status">Loading your personal workspace…</p>}>
        {session.workspaceAllowed ? (
          <Dashboard session={session} search={await searchParams} />
        ) : (
          <p role="status">
            Personal workspace access is unavailable. Account security controls are still available.
          </p>
        )}
      </Suspense>
      <section className="workspace-panel" aria-labelledby="account-security">
        <h2 id="account-security">Account security</h2>
        <AuthForm operation="logout" label="Sign out" secondary />
        <details className="auth-deletion">
          <summary>Delete your account</summary>
          <p>
            Deletion permanently removes your SolarIQ account and associated cloud records from the
            active database. Local guest configurations and files you downloaded stay on your
            device.
          </p>
          {deletionAvailable() ? (
            <>
              <AuthForm operation="delete-code" label="Send deletion code" secondary />
              <AuthForm
                operation="delete-account"
                fields={["code", "confirmation"]}
                label="Permanently delete account"
                danger
              />
            </>
          ) : (
            <p>Online deletion is unavailable on this site.</p>
          )}
        </details>
      </section>
    </div>
  );
}
