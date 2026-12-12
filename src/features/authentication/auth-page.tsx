import Link from "next/link";
import { readAuthConfig } from "./config";
import { AuthForm, type AuthField } from "./auth-form";
import { accountLink, returnPath } from "./policy";

const pages = {
  login: {
    title: "Sign in",
    text: "Use your verified email address to sign in to SolarIQ.",
    fields: ["email", "current-password"],
    button: "Sign in",
  },
  register: {
    title: "Create an account",
    text: "Create an account with your email address. We’ll send you a code to verify it.",
    fields: ["email", "new-password"],
    button: "Create account",
  },
  "verify-email": {
    title: "Verify your email",
    text: "Enter the one-time code from your SolarIQ verification email.",
    fields: ["email", "code"],
    button: "Verify email",
  },
  "forgot-password": {
    title: "Recover your account",
    text: "Request a one-time code to reset your password.",
    fields: ["email"],
    button: "Send recovery code",
  },
  "reset-password": {
    title: "Reset your password",
    text: "Enter the code from your recovery email and choose a new password.",
    fields: ["email", "code", "new-password"],
    button: "Reset password",
  },
} as const satisfies Record<
  string,
  { title: string; text: string; fields: readonly AuthField[]; button: string }
>;

const messages = {
  sent: "If the address can receive a verification email, a code will arrive shortly.",
  reset: "Your password was changed. Sign in with your new password.",
  "signed-out": "You’re signed out on this device.",
  deleted:
    "Your SolarIQ account was deleted. Guest configurations on this device are still available.",
  callback: "Google sign-in could not be verified. Start again from this page.",
} as const;

export type AuthPageName = keyof typeof pages;
type Query = Promise<Record<string, string | string[] | undefined>>;

export function UnavailableAccount() {
  return (
    <section className="auth-card">
      <h1>Accounts are unavailable</h1>
      <p>
        Account services are unavailable on this site. You can still calculate, save on this device,
        share setups, and export reports as a guest.
      </p>
      <Link className="button primary" href="/#calculators" prefetch={false}>
        Return to calculators
      </Link>
    </section>
  );
}

export async function AuthenticationPage({
  name,
  searchParams,
}: {
  name: AuthPageName;
  searchParams: Query;
}) {
  const config = readAuthConfig();
  if (!config) return <UnavailableAccount />;
  const query = await searchParams;
  const next = returnPath(query.next);
  const state =
    typeof query.status === "string" && Object.hasOwn(messages, query.status)
      ? messages[query.status as keyof typeof messages]
      : null;
  const page = pages[name];
  const operation = name === "forgot-password" ? "recover" : name;
  return (
    <section className="auth-card">
      <h1>{page.title}</h1>
      <p>{page.text}</p>
      {state ? (
        <p role="status" className="auth-notice">
          {state}
        </p>
      ) : null}
      <AuthForm operation={operation} fields={page.fields} label={page.button} next={next} />
      {name === "verify-email" ? (
        <details>
          <summary>Request another code</summary>
          <AuthForm
            operation="resend"
            fields={["email"]}
            label="Send another code"
            next={next}
            secondary
          />
        </details>
      ) : null}
      {name === "login" && config.google ? (
        <AuthForm operation="google" label="Continue with Google" next={next} secondary />
      ) : null}
      <nav className="auth-links" aria-label="Account options">
        {name === "login" ? (
          <>
            <Link href={accountLink("/register", next)} prefetch={false}>
              Create an account
            </Link>
            <Link href={accountLink("/forgot-password", next)} prefetch={false}>
              Forgot password?
            </Link>
            <Link href={accountLink("/verify-email", next)} prefetch={false}>
              Verify email
            </Link>
          </>
        ) : (
          <Link href={accountLink("/login", next)} prefetch={false}>
            Back to sign in
          </Link>
        )}
        {name === "forgot-password" ? (
          <Link href={accountLink("/reset-password", next)} prefetch={false}>
            I have a recovery code
          </Link>
        ) : null}
        {name === "reset-password" ? (
          <Link href={accountLink("/forgot-password", next)} prefetch={false}>
            Request a new recovery code
          </Link>
        ) : null}
      </nav>
    </section>
  );
}
