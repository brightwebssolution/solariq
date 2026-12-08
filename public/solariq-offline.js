const docsName = "solariq-public-docs-v1";
const assetsName = "solariq-immutable-assets-v1";
const cacheNames = new Set([docsName, assetsName]);
const routes = new Set([
  "/battery-runtime-calculator",
  "/solar-panel-calculator",
  "/solar-battery-calculator",
  "/solar-system-sizing",
  "/compare",
]);
const assetPattern = /^\/_next\/static\/[A-Za-z0-9._/~%-]+\.(?:js|css|woff2)$/;
const maxAssets = 72;
let queue = Promise.resolve();

self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (/^solariq-(?:public-docs|immutable-assets)-v/.test(name) && !cacheNames.has(name))
          await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

function validAsset(value) {
  return (
    typeof value === "string" &&
    value.length < 240 &&
    assetPattern.test(value) &&
    !value.includes("..") &&
    !/%(?:2e|2f|5c|25|00)/i.test(value)
  );
}

function manifestKey(path) {
  return "/__solariq_offline_manifest" + path;
}

async function manifest(cache, path) {
  const entry = await cache.match(manifestKey(path));
  return entry ? entry.json() : [];
}

async function pruneAssets(documents, assets) {
  const retained = new Set();
  for (const path of routes) {
    for (const asset of await manifest(documents, path)) retained.add(asset);
  }
  for (const entry of await assets.keys()) {
    if (!retained.has(new URL(entry.url).pathname)) await assets.delete(entry);
  }
}

async function prepare(path, requested) {
  if (
    !Array.isArray(requested) ||
    requested.length < 1 ||
    requested.length > maxAssets ||
    !requested.every(validAsset)
  )
    return false;
  const documents = await caches.open(docsName);
  const assets = await caches.open(assetsName);
  const page = await fetch(path, { cache: "no-store", credentials: "omit", redirect: "error" });
  if (
    !page.ok ||
    !page.headers.get("content-type")?.includes("text/html") ||
    /\bprivate\b|no-store/.test(page.headers.get("cache-control") ?? "")
  )
    return false;
  const html = await page.clone().text();
  const required = [
    ...new Set(
      [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"?#]+)"/g)]
        .map((match) => match[1])
        .filter(validAsset),
    ),
  ];
  if (required.length === 0 || required.some((asset) => !requested.includes(asset))) return false;
  const list = [...new Set(requested)];
  const missing = [];
  for (const url of list)
    if (!(await assets.match(url)))
      missing.push(new Request(url, { credentials: "omit", redirect: "error" }));
  await assets.addAll(missing);
  await documents.put(path, page);
  await documents.put(manifestKey(path), new Response(JSON.stringify(list)));
  await pruneAssets(documents, assets);
  return true;
}

async function available(path) {
  const documents = await caches.open(docsName);
  if (!(await documents.match(path))) return false;
  const needed = await manifest(documents, path);
  if (
    !Array.isArray(needed) ||
    needed.length < 1 ||
    needed.length > maxAssets ||
    !needed.every(validAsset)
  )
    return false;
  const assets = await caches.open(assetsName);
  for (const url of needed) if (!(await assets.match(url))) return false;
  return true;
}

self.addEventListener("message", (event) => {
  const source = event.source;
  const port = event.ports[0];
  const data = event.data;
  if (!source?.url || !port || !data || !routes.has(data.path)) return;
  const sender = new URL(source.url);
  if (sender.origin !== self.location.origin || sender.pathname !== data.path) return;
  if (data.kind !== "check" && data.kind !== "prepare") return;
  queue = queue.then(async () => {
    try {
      const ready =
        data.kind === "check" ? await available(data.path) : await prepare(data.path, data.assets);
      port.postMessage({ ready });
    } catch {
      port.postMessage({ ready: false });
    }
  });
  event.waitUntil(queue);
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin || url.search) return;
  if (event.request.mode === "navigate" && routes.has(url.pathname)) {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cached = await (await caches.open(docsName)).match(url.pathname);
        return cached ?? Response.error();
      }),
    );
  } else if (validAsset(url.pathname)) {
    event.respondWith(
      (async () => {
        const cached = await (await caches.open(assetsName)).match(url.pathname);
        return cached ?? fetch(event.request);
      })(),
    );
  }
});
