/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "1" forces the in-browser mock PactClient. */
  readonly VITE_PACTUI_MOCK?: string;
  /** Server origin for the real client; empty = same origin (dev proxy forwards /api and /ws). */
  readonly VITE_PACTUI_API?: string;
  /** Where Settings → 外觀 links to the design-system catalog. */
  readonly VITE_PACTUI_CATALOG_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
