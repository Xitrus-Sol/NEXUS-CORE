// Loaded by the service worker. If an earlier update stored the app page in place of
// a script or stylesheet, the app opens to a blank screen and cannot show its update
// button. In that case only, take over at once and reload the open pages.
{
  const hasBrokenFiles = async () => {
    for (const name of await caches.keys()) {
      if (!name.includes("-precache-")) continue;
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        if (!/\.(js|css)$/.test(new URL(request.url).pathname)) continue;
        const response = await cache.match(request);
        if (response?.headers.get("Content-Type")?.includes("text/html")) return true;
      }
    }
    return false;
  };

  let recovering = false;

  self.addEventListener("install", (event) => {
    event.waitUntil(
      hasBrokenFiles().then((broken) => {
        recovering = broken;
        if (broken) return self.skipWaiting();
      }),
    );
  });

  self.addEventListener("activate", (event) => {
    if (!recovering) return;
    event.waitUntil(
      self.clients
        .claim()
        .then(() => self.clients.matchAll({ type: "window" }))
        .then((pages) => {
          // Not awaited: the reload itself waits for activation to finish.
          for (const page of pages) void page.navigate(page.url).catch(() => {});
        }),
    );
  });
}
