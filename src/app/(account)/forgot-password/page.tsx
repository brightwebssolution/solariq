import type { Metadata } from "next";
import { AuthenticationPage } from "../../../features/authentication/auth-page";

export const metadata: Metadata = { title: "Recover your account" };

export default function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <AuthenticationPage name="forgot-password" searchParams={searchParams} />;
}
