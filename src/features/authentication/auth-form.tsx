"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { submitAuth } from "./actions";

export type AuthField = "email" | "current-password" | "new-password" | "code" | "confirmation";

function Password({ fresh }: { fresh: boolean }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="auth-field">
      <label htmlFor={id}>{fresh ? "New password" : "Password"}</label>
      <div className="auth-password">
        <input
          id={id}
          name="password"
          type={shown ? "text" : "password"}
          autoComplete={fresh ? "new-password" : "current-password"}
          required
          aria-describedby={fresh ? id + "-help" : undefined}
        />
        <button
          type="button"
          className="button"
          onClick={() => setShown(!shown)}
          aria-controls={id}
        >
          {shown ? "Hide password" : "Show password"}
        </button>
      </div>
      {fresh ? (
        <p className="help" id={id + "-help"}>
          Use a passphrase of at least 15 characters and up to 72 UTF-8 bytes.
        </p>
      ) : null}
    </div>
  );
}

function Field({ field }: { field: AuthField }) {
  const id = useId();
  if (field === "current-password" || field === "new-password")
    return <Password fresh={field === "new-password"} />;
  if (field === "email") {
    return (
      <div className="auth-field">
        <label htmlFor={id}>Email address</label>
        <input id={id} name="email" type="email" autoComplete="email" maxLength={254} required />
      </div>
    );
  }
  if (field === "code") {
    return (
      <div className="auth-field">
        <label htmlFor={id}>Six-digit code</label>
        <input
          id={id}
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          pattern="[0-9]{6}"
          required
        />
      </div>
    );
  }
  return (
    <div className="auth-field">
      <label htmlFor={id}>Type DELETE to confirm</label>
      <input id={id} name="confirmation" type="text" autoComplete="off" maxLength={6} required />
    </div>
  );
}

export function AuthForm({
  operation,
  fields = [],
  label,
  next,
  secondary = false,
  danger = false,
}: {
  operation: string;
  fields?: readonly AuthField[];
  label: string;
  next?: string;
  secondary?: boolean;
  danger?: boolean;
}) {
  const [state, action, pending] = useActionState<Awaited<ReturnType<typeof submitAuth>>, FormData>(
    submitAuth,
    { message: "", ok: false },
  );
  useEffect(() => {
    if (state.continueTo) window.location.assign(state.continueTo);
  }, [state.continueTo]);
  return (
    <form action={action} className="auth-form">
      <input type="hidden" name="operation" value={operation} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {fields.map((field) => (
        <Field key={field} field={field} />
      ))}
      <button
        className={danger ? "button danger" : secondary ? "button" : "button primary"}
        disabled={pending}
        type="submit"
      >
        {label}
      </button>
      <p className={state.message && !state.ok ? "auth-error" : "help"} role="status">
        {pending ? "Working…" : state.message}
      </p>
      {state.continueTo ? <a href={state.continueTo}>Continue to Google</a> : null}
    </form>
  );
}
