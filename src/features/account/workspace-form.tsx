"use client";

import { useActionState, type ReactNode } from "react";
import { saveDeviceTheme } from "../../components/layout/theme-control";

export function WorkspaceForm({
  action,
  operation,
  id,
  label,
  children,
}: {
  action: (state: string, form: FormData) => Promise<string>;
  operation?: string;
  id?: string;
  label: string;
  children?: ReactNode;
}) {
  const [message, submit, busy] = useActionState(async (previous: string, form: FormData) => {
    const result = await action(previous, form);
    if (operation === "profile" && result === "Saved.") saveDeviceTheme(form.get("theme"));
    return result;
  }, "");
  return (
    <form action={submit} className="workspace-form">
      {operation && <input type="hidden" name="operation" value={operation} />}
      {id && <input type="hidden" name="id" value={id} />}
      {children}
      <button className="button" disabled={busy}>
        {busy ? "Working…" : label}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
