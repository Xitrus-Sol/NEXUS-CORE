import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    cloudflare(),
    VitePWA({
      // Ask before updating, so the app never reloads while someone is using it.
      registerType: "prompt",
      injectRegister: false,
      manifest: {
        id: "/",
        name: "NEXUS CORE",
        short_name: "NEXUS CORE",
        description: "招待制の情報共有アプリ",
        lang: "ja",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#11161a",
        theme_color: "#11161a",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        // Only the app shell is cached. API responses must never be stored here,
        // because they will contain member data.
        globPatterns: ["**/*.{js,css,html,svg}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api(?:\/|$)/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
