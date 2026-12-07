import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

const API = process.env.PACTUI_API_PROXY ?? "http://localhost:7300";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["icon.svg"],
      manifest: {
        name: "PactUI",
        short_name: "PactUI",
        description: "人與 agent 協作的工作台",
        lang: "zh-Hant",
        start_url: "/",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#1f1f1e",
        icons: [
          { src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
        ],
      },
      workbox: {
        navigateFallback: "/index.html",
        // API and realtime are always live: never served from the cache.
        navigateFallbackDenylist: [/^\/api\//, /^\/ws/],
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: API, changeOrigin: true },
      "/ws": { target: API, ws: true, changeOrigin: true },
    },
  },
  preview: { port: 4173 },
  build: {
    chunkSizeWarningLimit: 500,
    rollupOptions: {
      output: {
        // Stable vendors are cached apart from app code.
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (/[\/](react|react-dom|scheduler|react-router)[\/]/.test(id)) return "react";
          if (id.includes("@tanstack")) return "query";
          if (id.includes("@radix-ui") || id.includes("radix-ui")) return "radix";
          if (id.includes("i18next")) return "i18n";
          return undefined;
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    css: false,
    setupFiles: ["./src/test/setup.ts"],
  },
});
