"use client";

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { CalculatorMode } from "../../content/public-pages";
import type { EnergyIssue } from "../../core/energy";
import { createDraft, issueField, type Draft } from "./draft";
import { LoadsEditor } from "./loads-editor";
import { OfflineControl } from "./offline-control";
import type { CalculatorOutcome } from "./orchestration";
import { Results } from "./results";
import { ShareActions } from "./share-actions";
import { SystemFields } from "./system-fields";

const loadEquipment = () => import("../equipment/equipment-picker");
const EquipmentPicker = lazy(() =>
  loadEquipment().then(({ EquipmentPicker }) => ({ default: EquipmentPicker })),
);

async function prepareCore() {
  await Promise.all([import("./orchestration"), import("./transfers"), loadEquipment()]);
}

function Problems({
  issues,
  focusRef,
}: {
  issues: EnergyIssue[];
  focusRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div id="calculator-errors" className="form-errors" role="alert" tabIndex={-1} ref={focusRef}>
      <h3>Check these inputs</h3>
      <ul>
        {issues.map((issue, index) => {
          const target = issueField(issue.path);
          const prefix = issue.path.includes("appliances") ? "Appliance input. " : "";
          const message = prefix + issue.message;
          return <li key={index}>{target ? <a href={"#" + target}>{message}</a> : message}</li>;
        })}
      </ul>
    </div>
  );
}

export function Calculator({
  mode,
  accountPath,
  initialEnergy,
  savedDraft,
}: {
  mode: CalculatorMode;
  accountPath?: string;
  initialEnergy?: readonly [number | null, number | null];
  savedDraft?: Draft;
}) {
  const [initialDraft] = useState(() => savedDraft ?? createDraft(mode));
  const [draft, setDraft] = useState(initialDraft);
  const [interactive, setInteractive] = useState(false);
  useEffect(() => {
    setInteractive(true);
  }, []);
  const [advanced, setAdvanced] = useState(false);
  const [equipmentOpen, setEquipmentOpen] = useState(false);
  const [outcome, setOutcome] = useState<CalculatorOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const sequence = useRef(0);
  const invalidFocus = useRef<HTMLDivElement>(null);
  const resultsFocus = useRef<HTMLHeadingElement>(null);
  const report = outcome?.ok ? outcome : null;
  const invalid = outcome && !outcome.ok ? outcome.issues : [];
  const invalidFields = new Set(invalid.flatMap(({ path }) => issueField(path) ?? []));
  const storeNotice = (text: string) => setNotice(text);

  function replaceDraft(next: Draft) {
    sequence.current++;
    setBusy(false);
    setDraft(next);
    setOutcome(null);
    setNotice("");
  }

  async function calculate() {
    const ticket = ++sequence.current;
    setBusy(true);
    setNotice("");
    setOutcome(null);
    try {
      const { calculateDraft } = await import("./orchestration");
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      if (ticket !== sequence.current) return;
      const next = calculateDraft(draft);
      if (ticket !== sequence.current) return;
      setOutcome(next);
      if (!next.ok) {
        setAdvanced(true);
        requestAnimationFrame(() => invalidFocus.current?.focus());
      } else {
        requestAnimationFrame(() => {
          const heading = resultsFocus.current;
          if (!heading || ticket !== sequence.current) return;
          const bounds = heading.getBoundingClientRect();
          if (
            matchMedia("(min-width: 880px)").matches &&
            bounds.top >= 0 &&
            bounds.bottom <= window.innerHeight
          )
            return;
          heading.focus({ preventScroll: true });
          heading.scrollIntoView({ block: "start" });
        });
      }
    } catch {
      if (ticket === sequence.current)
        storeNotice("Calculator files could not load. Try again online.");
    } finally {
      if (ticket === sequence.current) setBusy(false);
    }
  }

  const importDraft = useCallback(
    async (incoming: Draft) => {
      if (incoming.mode !== mode)
        return "This configuration belongs to a different calculator. Open the matching route to import it.";
      const ticket = ++sequence.current;
      setBusy(true);
      try {
        const { calculateDraft } = await import("./orchestration");
        if (ticket !== sequence.current) return "The import was replaced by more recent input.";
        const validation = calculateDraft(incoming);
        if (!validation.ok)
          return (
            "The imported configuration failed the calculation checks. " +
            validation.issues[0]?.message
          );
        setDraft(incoming);
        setOutcome(validation);
        setNotice("");
        return null;
      } catch {
        return "The calculator files needed to validate the import could not load.";
      } finally {
        if (ticket === sequence.current) setBusy(false);
      }
    },
    [mode],
  );

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.startsWith("#config=")) {
      const url = new URL(location.href);
      if (accountPath && url.searchParams.get("resume") === "1") {
        url.searchParams.delete("resume");
        history.replaceState(history.state, "", url.pathname + url.search + url.hash);
        void import("./transfers")
          .then(async ({ restoreDraft, removeDraft }) => {
            const result = restoreDraft(sessionStorage, mode);
            if (!result.ok) return;
            const error = await importDraft(result.draft);
            if (!error) removeDraft(sessionStorage, mode);
            setNotice(error ?? "Your guest configuration is ready on this device.");
          })
          .catch(() => setNotice("The guest configuration could not be restored."));
      }
      return;
    }
    let active = true;
    void import("./transfers")
      .then(async ({ decodeShare }) => {
        if (!active) return;
        const result = decodeShare(hash);
        if (!result.ok) setNotice(result.message);
        else {
          const error = await importDraft(result.draft);
          if (active) setNotice(error ?? "Shared configuration loaded.");
        }
        if (active && window.location.hash === hash)
          history.replaceState(history.state, "", location.pathname + location.search);
      })
      .catch(() => {
        if (active) setNotice("The shared configuration could not be opened.");
      });
    return () => {
      active = false;
    };
  }, [accountPath, importDraft, mode]);

  return (
    <div className="calculator-wrapper">
      <div className="calculator-grid">
        <form
          className="calculator-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void calculate();
          }}
        >
          <fieldset
            className="calculator-inputs"
            aria-label="Calculator inputs"
            disabled={!interactive}
          >
            <div className="calculator-toolbar">
              <h2>System inputs</h2>
              <div className="mode-control" role="group" aria-label="Calculator input mode">
                <button type="button" aria-pressed={!advanced} onClick={() => setAdvanced(false)}>
                  Simple
                </button>
                <button type="button" aria-pressed={advanced} onClick={() => setAdvanced(true)}>
                  Advanced
                </button>
              </div>
            </div>
            {invalid.length ? <Problems issues={invalid} focusRef={invalidFocus} /> : null}
            {mode === "runtime" || mode === "simulation" || mode === "compare" ? (
              <details
                className="form-section"
                onToggle={(event) => setEquipmentOpen(event.currentTarget.open)}
              >
                <summary>
                  Choose a portable power station
                  {draft.equipment?.primary ? " · preset selected" : ""}
                </summary>
                {equipmentOpen ? (
                  <Suspense fallback={<p role="status">Loading equipment…</p>}>
                    <EquipmentPicker draft={draft} side="primary" change={replaceDraft} />
                    {mode === "compare" ? (
                      <EquipmentPicker draft={draft} side="secondary" change={replaceDraft} />
                    ) : null}
                  </Suspense>
                ) : null}
              </details>
            ) : null}
            <SystemFields
              mode={mode}
              fields={draft.fields}
              initialEnergy={draft.fields === initialDraft.fields ? initialEnergy : undefined}
              advanced={advanced}
              invalid={invalidFields}
              change={(field, value) => {
                sequence.current++;
                setBusy(false);
                setOutcome(null);
                setNotice("");
                setDraft((current) => ({
                  ...current,
                  fields: { ...current.fields, [field]: value },
                }));
              }}
            />
            {mode !== "solar" ? (
              <LoadsEditor
                mode={mode}
                loads={draft.loads}
                advanced={advanced}
                invalid={invalidFields}
                onChange={(loads) => replaceDraft({ ...draft, loads })}
              />
            ) : null}
            <div className="form-actions action-row">
              <button type="submit" className="button primary" disabled={busy}>
                {busy ? "Calculating…" : "Calculate"}
              </button>
              <button type="button" className="button" onClick={() => replaceDraft(initialDraft)}>
                Reset to defaults
              </button>
            </div>
            <p role="status" className="action-message">
              {notice}
            </p>
          </fieldset>
          <noscript>
            <p className="help">
              Enable JavaScript to run the calculator. The worked examples below are available
              without it.
            </p>
          </noscript>
        </form>
        <section
          className="calculator-results"
          aria-labelledby="calculation-results"
          aria-busy={busy}
          tabIndex={0}
        >
          <div className="results-heading">
            <h2 id="calculation-results" ref={resultsFocus} tabIndex={-1}>
              Results
            </h2>
            <p className="help">Planning estimates</p>
          </div>
          <p className="sr-only" role="status">
            {report ? "Calculation results ready." : busy ? "Calculating." : ""}
          </p>
          {report ? (
            <>
              {(accountPath || savedDraft) && (
                <a className="button" href="#account-save">
                  Save to your account
                </a>
              )}
              <Results report={report} />
            </>
          ) : (
            <p className="empty-results">
              {busy
                ? "Working from your current inputs…"
                : "Enter your system details and select Calculate to see the estimate."}
            </p>
          )}
        </section>
      </div>
      <fieldset className="calculator-tools" aria-label="Calculator tools" disabled={!interactive}>
        <ShareActions
          draft={draft}
          report={report}
          onImport={importDraft}
          accountPath={accountPath}
          fromWorkspace={Boolean(savedDraft)}
        />
        {!savedDraft && <OfflineControl prepareCode={prepareCore} />}
      </fieldset>
    </div>
  );
}
