import { z } from "zod";

const calculatorPaths = [
  "/battery-runtime-calculator",
  "/solar-panel-calculator",
  "/solar-battery-calculator",
  "/solar-system-sizing",
  "/compare",
] as const;

const returnPaths = new Set<string>(["/", "/account", ...calculatorPaths]);

export function returnPath(value: unknown) {
  return typeof value === "string" && returnPaths.has(value) ? value : "/account";
}

export function accountLink(path: string, next: string) {
  return next === "/account" ? path : path + "?next=" + encodeURIComponent(returnPath(next));
}

export function resumeDestination(path: string) {
  const allowed = returnPath(path);
  return allowed !== "/" && allowed !== "/account" ? allowed + "?resume=1" : allowed;
}

export function sameOrigin(received: string | null, configured: string) {
  return received !== null && received === configured;
}

export function validProofCode(code: unknown): code is string {
  return typeof code === "string" && code.length === 6 && /^[0-9]{6}$/.test(code);
}

export const emailInput = z
  .string()
  .trim()
  .max(254)
  .pipe(z.email())
  .transform((email) => email.toLowerCase());
const longPassword = z
  .string()
  .min(1)
  .max(72)
  .refine((value) => new TextEncoder().encode(value).length <= 72);
export const loginPassword = longPassword;
export const newPassword = longPassword.refine((value) => [...value].length >= 15);

export function canDeleteAccount(
  currentId: string,
  provenId: string | undefined,
  confirmation: unknown,
) {
  return currentId.length > 0 && provenId === currentId && confirmation === "DELETE";
}

export function providerCallbackCode(params: URLSearchParams) {
  if ([...params.keys()].some((key) => key !== "code") || params.getAll("code").length !== 1)
    return null;
  const code = params.get("code")!;
  return /^[A-Za-z0-9_-]{16,256}$/.test(code) ? code : null;
}
