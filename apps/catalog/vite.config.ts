import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  server: { port: 5174, strictPort: false },
  preview: { port: 4174 },
  build: { chunkSizeWarningLimit: 1200 },
  test: {
    environment: "jsdom",
    css: false,
    setupFiles: ["./src/test-setup.ts"],
  },
});
