"use client";

import Link from "next/link";
import { useState } from "react";
import { downloadFile } from "./download";
import type { Draft } from "./draft";
import type { CalculatorReport } from "./orchestration";

export function ShareActions({
  draft,
  report,
  onImport,
  accountPath,
  fromWorkspace,
}: {
  draft: Draft;
  report: CalculatorReport | null;
  onImport: (draft: Draft) => Promise<string | null>;
  accountPath?: string;
  fromWorkspace?: boolean;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveKind, setSaveKind] = useState("calculation");
  const [savedId, setSavedId] = useState<string>();
  const [shared, setShared] = useState<{ url: string; draft: Draft } | null>(null);
  const shareUrl = shared?.draft === draft ? shared.url : "";
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    setSavedId(undefined);
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "This action could not be completed.");
    } finally {
      setBusy(false);
    }
  }
  const complete = !report || busy;
  return (
    <section className="share-actions" aria-labelledby="configuration-actions">
      <h2 id="configuration-actions">Save, share or export</h2>
      <p className="help">
        Generate a current result to save or export. Links and JSON files omit appliance labels.
        PDFs include your appliance labels.
      </p>
      {(accountPath || fromWorkspace) && (
        <div className="form-section" id="account-save">
          <h3>Save to your account</h3>
          <div className="action-row">
            <label>
              Name{" "}
              <input
                maxLength={120}
                value={saveName}
                onChange={(event) => setSaveName(event.target.value)}
              />
            </label>
            <label>
              Save as{" "}
              <select value={saveKind} onChange={(event) => setSaveKind(event.target.value)}>
                <option value="calculation">Calculation</option>
                <option value="plan">Energy plan</option>
              </select>
            </label>
            <button
              type="button"
              className="button"
              disabled={complete}
              onClick={() =>
                void run(async () => {
                  const name = saveName.trim();
                  if (!name) {
                    setMessage("Enter a name for this configuration.");
                    return;
                  }
                  const { saveToAccount } = await import("../account/account-save-client");
                  const saved = await saveToAccount(
                    draft,
                    name,
                    saveKind === "plan" ? "plan" : "calculation",
                  );
                  setMessage(saved.message);
                  setSavedId(saved.id);
                })
              }
            >
              Save configuration
            </button>
          </div>
          <Link className="button" href="/account" prefetch={false}>
            Open your account
          </Link>
        </div>
      )}
      <div className="action-row">
        {accountPath ? (
          <button
            className="button"
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const { saveDraft } = await import("./transfers");
                saveDraft(sessionStorage, draft);
                location.assign("/login?next=" + encodeURIComponent(accountPath));
              })
            }
          >
            Sign in and return
          </button>
        ) : null}
        <button
          className="button"
          type="button"
          disabled={complete}
          onClick={() =>
            void run(async () => {
              const { saveDraft } = await import("./transfers");
              saveDraft(localStorage, draft);
              setMessage("Configuration saved on this device.");
            })
          }
        >
          Save on this device
        </button>
        <button
          className="button"
          type="button"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const [{ restoreDraft }] = await Promise.all([
                import("./transfers"),
                import("./orchestration"),
              ]);
              const result = restoreDraft(localStorage, draft.mode);
              if (!result.ok) {
                setMessage(result.message);
                return;
              }
              setMessage((await onImport(result.draft)) ?? "Configuration restored.");
            })
          }
        >
          Restore saved configuration
        </button>
        <button
          className="button danger"
          type="button"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const { removeDraft } = await import("./transfers");
              removeDraft(localStorage, draft.mode);
              setMessage("Saved configuration deleted.");
            })
          }
        >
          Delete saved configuration
        </button>
        <button
          className="button"
          type="button"
          disabled={busy || (!report && !fromWorkspace)}
          onClick={() =>
            void run(async () => {
              const { encodeShare, linkPrefix } = await import("./transfers");
              const encoded = encodeShare(draft);
              if (!encoded) {
                setShared(null);
                setMessage(
                  "This setup is too large for a link. Download a JSON configuration instead.",
                );
                return;
              }
              const url = location.origin + "/share" + linkPrefix + encoded;
              setShared({ url, draft });
              try {
                await navigator.clipboard.writeText(url);
                setMessage("Share link copied.");
              } catch {
                setMessage("Share link ready. Copy it from the field below.");
              }
            })
          }
        >
          Create share link
        </button>
        <button
          className="button"
          type="button"
          disabled={busy || (!report && !fromWorkspace)}
          onClick={() =>
            void run(async () => {
              const { exportConfiguration } = await import("./transfers");
              downloadFile(exportConfiguration(draft), "solariq-" + draft.mode + ".json");
              setMessage("JSON configuration downloaded.");
            })
          }
        >
          Download JSON
        </button>
        <button
          className="button primary"
          type="button"
          disabled={complete}
          onClick={() =>
            void run(async () => {
              if (!report) return;
              try {
                const { createPdf } = await import("../reports/create-pdf");
                downloadFile(
                  await createPdf(draft, report),
                  "solariq-" + draft.mode + "-report.pdf",
                );
                setMessage("PDF report downloaded.");
              } catch {
                setMessage("The PDF exporter could not load. Try again online.");
              }
            })
          }
        >
          Download PDF report
        </button>
      </div>
      {shareUrl && (report || fromWorkspace) ? (
        <label className="form-field share-link">
          Share link
          <input value={shareUrl} readOnly onFocus={(event) => event.target.select()} />
        </label>
      ) : null}
      <label className="form-field file-input">
        Import JSON configuration
        <input
          type="file"
          accept=".json,application/json"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            void run(async () => {
              const { decodeFile, FILE_BYTES_LIMIT } = await import("./transfers");
              if (file.size > FILE_BYTES_LIMIT) {
                setMessage("The configuration file is too large.");
                return;
              }
              const result = decodeFile(await file.text());
              if (!result.ok) {
                setMessage(result.message);
                return;
              }
              setMessage((await onImport(result.draft)) ?? "Configuration imported.");
            });
          }}
        />
      </label>
      <p role="status" className="action-message">
        {busy ? "Working…" : message}
      </p>
      {savedId && (
        <Link
          className="button"
          href={"/account/configurations/" + encodeURIComponent(savedId)}
          prefetch={false}
        >
          View saved calculation
        </Link>
      )}
    </section>
  );
}
