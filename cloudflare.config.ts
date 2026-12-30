import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    // Must match the Worker name in the Cloudflare dashboard.
    name: "nexus-core",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-17",
    observability: { enabled: true },
    assets: {
      // Unknown paths return the app shell. Only the API reaches the Worker.
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api", "/api/*"],
    },
    // D1 and R2 bindings are added here once the data model is decided.
  },
});
