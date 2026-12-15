import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { administratorSession } from "../../../features/administration/session";
import { AdministratorMfa } from "../../../features/administration/mfa";
import {
  AdministrationDashboard,
  sections,
  type Section,
} from "../../../features/administration/dashboard";
import { AuthForm } from "../../../features/authentication/auth-form";

export const metadata = { title: "Administration" };

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await administratorSession();
  if (!session) notFound();
  if (session.access === "mfa")
    return (
      <>
        <AdministratorMfa />
        <AuthForm operation="logout" label="Sign out" secondary />
      </>
    );
  const params = await searchParams;
  const section =
    typeof params.section === "string" && Object.hasOwn(sections, params.section)
      ? (params.section as Section)
      : "overview";
  const page =
    typeof params.page === "string" && /^\d{1,4}$/.test(params.page) ? Number(params.page) : 0;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const { data, error } = await session.client.rpc("catalog_admin_read", {
    p_section: section,
    p_page: page,
    p_query: query,
  });
  if (error?.code === "42501") redirect("/admin");
  return (
    <div className="workspace">
      <header className="workspace-panel">
        <h1>Administration</h1>
        <Link href="/account" prefetch={false}>
          Your account
        </Link>
      </header>
      <nav aria-label="Administration modules">
        {Object.entries(sections).map(([id, label]) => (
          <Link
            href={"/admin?section=" + id}
            key={id}
            aria-current={id === section ? "page" : undefined}
            prefetch={false}
          >
            {label}
          </Link>
        ))}
      </nav>
      {error ? (
        <p role="alert">This module could not be loaded. Reload to try again.</p>
      ) : (
        <AdministrationDashboard section={section} data={data} page={page} query={query} />
      )}
    </div>
  );
}
