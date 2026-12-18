import type { MeResponse, Workspace } from "@pactui/protocol";
import { Skeleton } from "@pactui/ui";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, Outlet, useLocation } from "react-router";
import { isUnauthenticated, useMe, useStatus } from "../data/queries";
import { getToken, setToken } from "../data/session";
import { pickWorkspace, useCurrentWorkspaceId } from "../workspace/workspaceStore";
import { LegacyImport } from "../workspace/LegacyImport";
import { FullPageError } from "./FullPageError";

interface Session {
  me: MeResponse;
  /** The open workspace (spec/09 §7.1); the browser remembers only its id. */
  workspace: Workspace | undefined;
  /** @deprecated same as `workspace` (pre-M2.5 name, kept while pages move over). */
  team: Workspace | undefined;
}

const SessionCtx = createContext<Session | null>(null);

export function useSession(): Session {
  const s = useContext(SessionCtx);
  if (!s) throw new Error("useSession outside <RequireSession>");
  return s;
}

function Splash() {
  const { t } = useTranslation();
  return (
    <div className="web-splash">
      <span className="web-logo" aria-hidden="true">P</span>
      <Skeleton width="160px" label={t("app.loading")} />
    </div>
  );
}

/** Gate for signed-in routes: setup → login → me. A 401 anywhere sends you back to login. */
export function RequireSession() {
  const token = getToken();
  const location = useLocation();
  const qc = useQueryClient();
  const status = useStatus();
  const me = useMe(!!token);
  const remembered = useCurrentWorkspaceId();

  useEffect(() => {
    if (me.error && isUnauthenticated(me.error)) {
      setToken(null);
      qc.removeQueries({ queryKey: ["me"] });
    }
  }, [me.error, qc]);

  if (status.data?.setupRequired) return <Navigate to="/setup" replace />;
  if (!token || (me.error && isUnauthenticated(me.error)))
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (me.isPending) return <Splash />;
  if (me.error) return <FullPageError error={me.error} onRetry={() => void me.refetch()} />;

  const workspace = pickWorkspace(me.data.workspaces, remembered);
  // The root account has no workspaces; it always lands in the admin console.
  if (me.data.user.orgRole === "root") {
    if (!location.pathname.startsWith("/admin")) return <Navigate to="/admin" replace />;
    return (
      <SessionCtx.Provider value={{ me: me.data, workspace, team: workspace }}>
        <Outlet />
      </SessionCtx.Provider>
    );
  }
  return (
    <SessionCtx.Provider value={{ me: me.data, workspace, team: workspace }}>
      <LegacyImport />
      <Outlet />
    </SessionCtx.Provider>
  );
}
