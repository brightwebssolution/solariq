"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { deleteVerifiedAccount, deletionAvailable } from "../../lib/supabase/privileged";
import {
  accountClient,
  accountCookie,
  clearAccountCookies,
  continueCookie,
  transientClient,
  verifiedAccount,
} from "../../lib/supabase/server";
import { readAuthConfig, type AuthConfig } from "./config";
import {
  accountLink,
  canDeleteAccount,
  emailInput,
  loginPassword,
  newPassword,
  resumeDestination,
  returnPath,
  sameOrigin,
  validProofCode,
} from "./policy";

type State = { message: string; ok: boolean; continueTo?: string };
type Outcome = State | { destination: string };

const fail = (message: string): State => ({ message, ok: false });
const success = (message: string): State => ({ message, ok: true });
const unavailable = "Account services are temporarily unavailable.";
const sent = "If the account can receive this email, a one-time code will arrive shortly.";
const invalidCode = "The code could not be verified. Request a new code and try again.";

async function finishAt(destination: string): Promise<Outcome> {
  const jar = await cookies();
  // Auth responses are private and status values contain no user data.
  if (!destination.startsWith("https://") && !destination.startsWith("http://")) {
    if (jar.has(continueCookie)) jar.delete(continueCookie);
  }
  return { destination };
}

async function operate(config: AuthConfig, form: FormData): Promise<Outcome> {
  const operation = form.get("operation");
  const client = await accountClient(config, true);
  const next = returnPath(form.get("next"));
  const code = form.get("code");

  if (operation === "logout") {
    const account = await verifiedAccount(client);
    try {
      if (account) await client.auth.signOut({ scope: "local" });
    } finally {
      await clearAccountCookies(config);
    }
    return finishAt("/login?status=signed-out");
  }

  if (operation === "delete-code" || operation === "delete-account") {
    const account = await verifiedAccount(client);
    if (!account?.email || !deletionAvailable()) return fail(unavailable);
    const confirmation = form.get("confirmation");
    const proofClient = transientClient(config);
    if (operation === "delete-code") {
      const { error } = await proofClient.auth.signInWithOtp({
        email: account.email,
        options: { shouldCreateUser: false },
      });
      return error
        ? fail("The deletion code could not be sent. Wait a moment and try again.")
        : success("Check your email for a deletion code.");
    }
    if (confirmation !== "DELETE" || !validProofCode(code))
      return fail("Enter the six-digit code and type DELETE to confirm.");
    const proof = await proofClient.auth.verifyOtp({
      email: account.email,
      token: code,
      type: "email",
    });
    if (proof.error || !canDeleteAccount(account.id, proof.data.user?.id, confirmation))
      return fail(invalidCode);
    try {
      if (!(await deleteVerifiedAccount(config, account.id)))
        return fail("We could not delete this account. Request a new code and try again.");
    } finally {
      await proofClient.auth.signOut({ scope: "local" }).catch(() => undefined);
    }
    await clearAccountCookies(config);
    return finishAt("/login?status=deleted");
  }

  if (operation === "google") {
    if (!config.google) return fail(unavailable);
    const callback = new URL("/auth/callback", config.origin);
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callback.href,
        scopes: "openid email profile",
        skipBrowserRedirect: true,
      },
    });
    const endpoint = data.url ? URL.parse(data.url) : null;
    if (
      error ||
      !endpoint ||
      endpoint.origin !== config.provider ||
      endpoint.pathname !== "/auth/v1/authorize"
    ) {
      return fail("Google sign-in could not start. Try again or use email.");
    }
    (await cookies()).set(continueCookie, next, { ...accountCookie(config), maxAge: 600 });
    return { ...success("Continue to Google to finish signing in."), continueTo: endpoint.href };
  }

  const email = emailInput.safeParse(form.get("email"));
  if (!email.success) return fail("Enter a valid email address.");

  if (operation === "login") {
    const password = loginPassword.safeParse(form.get("password"));
    if (!password.success) return fail("Enter a valid email address and password.");
    const { data, error } = await client.auth.signInWithPassword({
      email: email.data,
      password: password.data,
    });
    if (error || !data.user?.email_confirmed_at) {
      if (data.session) {
        try {
          await client.auth.signOut({ scope: "local" });
        } finally {
          await clearAccountCookies(config);
        }
      }
      return fail("Sign-in failed. Check your details or verify your email.");
    }
    return finishAt(resumeDestination(next));
  }

  if (operation === "register" || operation === "reset-password") {
    const password = newPassword.safeParse(form.get("password"));
    if (!password.success)
      return fail("Use at least 15 characters and stay within 72 UTF-8 bytes.");
    if (operation === "register") {
      const registration = await transientClient(config).auth.signUp({
        email: email.data,
        password: password.data,
      });
      if (registration.data.session) {
        return fail(
          "Registration is temporarily unavailable. Email verification configuration needs review.",
        );
      }
      // Use the same response for existing or unknown accounts and provider cooldowns.
      return finishAt(
        accountLink("/verify-email", next) + (next === "/account" ? "?" : "&") + "status=sent",
      );
    }
    if (!validProofCode(code)) return fail("Enter the six-digit recovery code.");
    const recovery = transientClient(config);
    const proof = await recovery.auth.verifyOtp({
      email: email.data,
      token: code,
      type: "recovery",
    });
    if (proof.error || !proof.data.user || !proof.data.session) return fail(invalidCode);
    try {
      const { error } = await recovery.auth.updateUser({ password: password.data });
      if (error)
        return fail(
          "The password could not be changed. Request a new code and choose a different password.",
        );
    } finally {
      await recovery.auth.signOut({ scope: "global" }).catch(() => undefined);
    }
    await clearAccountCookies(config);
    return finishAt(
      accountLink("/login", next) + (next === "/account" ? "?" : "&") + "status=reset",
    );
  }

  if (operation === "verify-email") {
    if (!validProofCode(code)) return fail("Enter the six-digit verification code.");
    const proof = await client.auth.verifyOtp({ email: email.data, token: code, type: "signup" });
    if (proof.error || !proof.data.user?.email_confirmed_at || !proof.data.session)
      return fail(invalidCode);
    return finishAt(resumeDestination(next));
  }

  if (operation === "resend") {
    await transientClient(config).auth.resend({ email: email.data, type: "signup" });
    return success(sent);
  }

  if (operation === "recover") {
    await transientClient(config).auth.resetPasswordForEmail(email.data);
    return success(sent);
  }

  return fail("This account request was not recognized.");
}

export async function submitAuth(_state: State, form: FormData): Promise<State> {
  const config = readAuthConfig();
  if (!config) return fail(unavailable);
  if (!sameOrigin((await headers()).get("origin"), config.origin))
    return fail("This request could not be verified.");
  let outcome: Outcome;
  try {
    outcome = await operate(config, form);
  } catch {
    return fail(unavailable);
  }
  if ("destination" in outcome) redirect(outcome.destination);
  return outcome;
}
