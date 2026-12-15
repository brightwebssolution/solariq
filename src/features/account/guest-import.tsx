"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { tools, type CalculatorMode } from "../../content/public-pages";
import { importLocalConfiguration } from "./account-save-client";

export function GuestImport() {
  const [available, setAvailable] = useState<CalculatorMode[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();

  async function findLocal() {
    try {
      const { storageKey } = await import("../calculators/transfers");
      setAvailable(
        tools
          .filter(({ mode }) => localStorage.getItem(storageKey(mode)) !== null)
          .map(({ mode }) => mode),
      );
      setMessage("");
    } catch {
      setMessage("Browser storage could not be read.");
    }
  }

  async function importOne(mode: CalculatorMode, title: string) {
    setBusy(true);
    setMessage("");
    try {
      setMessage(await importLocalConfiguration(mode, title));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Import failed. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="form-section">
      <summary>Import configurations from this browser</summary>
      <p>
        Your local copies stay on this device. Choose each configuration you want to copy to your
        account.
      </p>
      <button type="button" className="button" disabled={busy} onClick={findLocal}>
        Find local configurations
      </button>
      {available?.length === 0 && <p>No configurations are saved in this browser.</p>}
      {tools
        .filter(({ mode }) => available?.includes(mode))
        .map(({ mode, title }) => (
          <button
            type="button"
            className="button"
            key={mode}
            disabled={busy}
            onClick={() => importOne(mode, title)}
          >
            Import {title}
          </button>
        ))}
      <p role="status">{message}</p>
    </details>
  );
}
