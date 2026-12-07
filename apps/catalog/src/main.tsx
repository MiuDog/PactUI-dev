import "@pactui/ui/styles.css";
import { ToastProvider } from "@pactui/ui";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./catalog.css";
import { themeStore } from "./theme/store";

themeStore.init();
// ?theme=<built-in id> starts from that built-in (shareable links, screenshots).
const themeParam = new URLSearchParams(window.location.search).get("theme");
if (themeParam) themeStore.selectBuiltin(themeParam);
if (!window.location.hash) window.location.hash = "#/foundations";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
);
