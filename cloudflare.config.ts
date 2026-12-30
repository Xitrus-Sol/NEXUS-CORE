import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    // Must match the Worker name in the Cloudflare dashboard.
    name: "nexus-core",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-17",
    observability: { enabled: true },
    assets: {
      // A missing file must be a 404. Returning the app page instead lets devices
      // store it as a script during a release, which leaves a blank screen.
      notFoundHandling: "none",
      runWorkerFirst: ["/api", "/api/*"],
    },
    // D1 and R2 bindings are added here once the data model is decided.
  },
});
