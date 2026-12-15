"use client";

import { useActionState } from "react";
import { manageMfa } from "./actions";

export function AdministratorMfa() {
  const [state, submit, pending] = useActionState(manageMfa, { message: "" });
  return (
    <section className="auth-card">
      <h1>Administrator verification</h1>
      <p>Use your authenticator to unlock administration.</p>
      <form action={submit} className="auth-form">
        {state.secret && (
          <p>
            <strong>Authenticator setup key</strong>
            <br />
            <code>{state.secret}</code>
          </p>
        )}
        <label className="auth-field">
          Six-digit code
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            required
          />
        </label>
        <button className="button" disabled={pending}>
          Verify authenticator
        </button>
        {!state.secret && (
          <button
            className="button"
            name="operation"
            value="enroll"
            formNoValidate
            disabled={pending}
          >
            Set up authenticator
          </button>
        )}
      </form>
      <p role="status">{state.message}</p>
    </section>
  );
}
