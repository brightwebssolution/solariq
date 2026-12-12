import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "../../../features/authentication/auth-form";
import { UnavailableAccount } from "../../../features/authentication/auth-page";
import { readAuthConfig } from "../../../features/authentication/config";
import { deletionAvailable } from "../../../lib/supabase/privileged";
import { accountClient, verifiedAccount } from "../../../lib/supabase/server";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage() {
  const config = readAuthConfig();
  if (!config) return <UnavailableAccount />;
  const account = await verifiedAccount(await accountClient(config));
  if (!account) redirect("/login");

  return (
    <section className="auth-card">
      <h1>Your SolarIQ account</h1>
      <p>
        Signed in as <strong>{account.email}</strong>
      </p>
      <p>
        Your guest configurations stay in this browser unless you choose to share or export them.
      </p>
      <Link className="button" href="/#calculators" prefetch={false}>
        Go to calculators
      </Link>
      <AuthForm operation="logout" label="Sign out" secondary />
      <details className="auth-deletion">
        <summary>Delete your account</summary>
        <p>
          Deletion permanently removes your SolarIQ account and associated cloud records from the
          active database. Local guest configurations and files you downloaded stay on your device.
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
  );
}
