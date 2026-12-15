"use client";

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <section className="auth-card">
      <h1>Workspace unavailable</h1>
      <p>The account service could not complete this request.</p>
      <button className="button" type="button" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
