import { Button, EmptyState, Skeleton } from "@pactui/ui";
import { Suspense } from "react";
import { Compass } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { RouteObject } from "react-router";
import { SetupPage, LoginPage, RegisterPage } from "../features/auth/AuthPages";
import { AdminPage } from "../features/admin/AdminPage";
import { registerBuiltins } from "../registry/builtins";
import { getBuiltins } from "../registry/registry";
import { InterfaceGate, ModuleGate } from "../workspace/InterfaceGate";
import { ModuleBoardPage } from "../features/modules/ModuleBoardPage";
import { useLink } from "./links";
import { RequireSession } from "./session";

function NotFound() {
  const { t } = useTranslation();
  const link = useLink();
  return (
    <div className="web-splash">
      <EmptyState icon={<Compass />} title={t("errors.notFound")} description={t("errors.notFoundBody")} action={<Button {...link("/")}>{t("m2.backToOverview")}</Button>} />
    </div>
  );
}

function StageFallback() {
  return (
    <div className="web-splash" aria-busy="true">
      <Skeleton />
    </div>
  );
}

/** Routes come from the contribution registry: every registered package owns its stage path. */
export function buildRoutes(): RouteObject[] {
  registerBuiltins();
  return [
    { path: "/setup", element: <SetupPage /> },
    { path: "/login", element: <LoginPage /> },
    { path: "/register", element: <RegisterPage /> },
    {
      element: <RequireSession />,
      children: [
        // Admin console (root only): its own shell, outside the workspace registry.
        { path: "/admin", element: <AdminPage /> },
        { path: "/admin/:section", element: <AdminPage /> },
        ...getBuiltins().map(({ contribution, Component }) => ({ path: contribution.path, element: (
            <InterfaceGate contribution={contribution}>
              <Suspense fallback={<StageFallback />}>
                <Component />
              </Suspense>
            </InterfaceGate>
          ),
        })),
        // Uploaded modules' interfaces (no front-end of their own in this version).
        { path: "/m/:moduleId", element: <ModuleGate><ModuleBoardPage /></ModuleGate> },
        { path: "*", element: <NotFound /> },
      ],
    },
  ];
}
