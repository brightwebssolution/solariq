"use client";

export default function PublicError({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="page-width content-section" aria-labelledby="unexpected-error">
      <div className="page-intro">
        <h1 id="unexpected-error">This page could not load</h1>
        <p>Try again to reopen the calculator or guide.</p>
      </div>
      <button type="button" className="button primary" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
