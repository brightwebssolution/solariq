"use client";

import { useEffect, useState } from "react";

function message(worker: ServiceWorker, payload: object): Promise<boolean> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const finish = (ready: boolean) => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(ready);
    };
    const timer = window.setTimeout(() => finish(false), 15_000);
    channel.port1.onmessage = (event: MessageEvent<{ ready: boolean }>) =>
      finish(event.data?.ready === true);
    worker.postMessage(payload, [channel.port2]);
  });
}

function loadedAssets() {
  const results = new Set<string>();
  const record = (value: string) => {
    const url = new URL(value, location.href);
    if (
      url.origin === location.origin &&
      !url.search &&
      /^\/_next\/static\/.+\.(?:js|css|woff2)$/.test(url.pathname)
    )
      results.add(url.pathname);
  };
  for (const entry of performance.getEntriesByType("resource")) record(entry.name);
  for (const node of document.querySelectorAll(
    "script[src], link[rel=stylesheet][href], link[as=script][href]",
  )) {
    const href = node.getAttribute("src") ?? node.getAttribute("href");
    if (href) record(href);
  }
  return [...results];
}

export function OfflineControl({ prepareCode }: { prepareCode: () => Promise<void> }) {
  const [online, setOnline] = useState(true);
  const [ready, setReady] = useState(false);
  const [supported, setSupported] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const sync = () => setOnline(navigator.onLine);
    const serviceWorker = navigator.serviceWorker;
    setSupported(Boolean(serviceWorker && window.isSecureContext));
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    if (serviceWorker) {
      void serviceWorker
        .getRegistration()
        .then(
          (registration) =>
            registration?.active &&
            message(registration.active, { kind: "check", path: location.pathname }),
        )
        .then((available) => {
          if (active && available) setReady(true);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  async function prepare() {
    setBusy(true);
    setError("");
    try {
      await prepareCode();
      await navigator.serviceWorker.register("/solariq-offline.js", { scope: "/" });
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 15_000)),
      ]);
      const worker = registration?.active;
      if (
        !worker ||
        !(await message(worker, {
          kind: "prepare",
          path: location.pathname,
          assets: loadedAssets(),
        }))
      ) {
        throw new Error("Offline preparation did not finish.");
      }
      setReady(true);
    } catch {
      setError("Offline preparation could not finish. Keep this page open and try again online.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="offline-control" aria-labelledby="offline-title">
      <h2 id="offline-title">Offline access</h2>
      <p className="help" role="status">
        {busy
          ? "Caching essential calculator files…"
          : error ||
            (ready
              ? online
                ? "Ready offline on this device."
                : "Offline. This calculator is ready."
              : online
                ? "Save the essential files for this calculator while online."
                : "Offline. This calculator has not been prepared for reload.")}
      </p>
      {supported && !ready ? (
        <button
          type="button"
          className="button"
          disabled={!online || busy}
          onClick={() => void prepare()}
        >
          Make available offline
        </button>
      ) : null}
      {!supported ? (
        <p className="help">This browser or connection does not support saving the page offline.</p>
      ) : null}
      <p className="help">
        PDFs and charts may require an online visit the first time you open them.
      </p>
    </section>
  );
}
