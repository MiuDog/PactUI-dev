import "@pactui/ui/styles.css";
import "./i18n";
import "./web.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { buildRoutes } from "./app/routes";
import { Providers } from "./app/Providers";
import { makeQueryClient } from "./data/queries";
import { initTheme } from "./theme/runtime";

initTheme();

const queryClient = makeQueryClient();
const router = createBrowserRouter(buildRoutes());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Providers queryClient={queryClient}>
      <RouterProvider router={router} />
    </Providers>
  </StrictMode>,
);
