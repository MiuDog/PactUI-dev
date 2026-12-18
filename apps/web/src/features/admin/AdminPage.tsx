import type { AdminUser, AdminWorkspace, AssignableOrgRole } from "@pactui/protocol";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Drawer,
  EmptyState,
  ErrorState,
  Inspector,
  Menu,
  Rail,
  RailItem,
  SearchField,
  Select,
  Shell,
  Skeleton,
  StageHeader,
  Table,
  TextField,
  useShell,
  useToast,
  type TableColumn,
} from "@pactui/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Gauge, LogOut, Plus, Settings2, ShieldCheck, Users } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { errorDetails, errorMessage } from "../../app/FullPageError";
import { useLink } from "../../app/links";
import { useSession } from "../../app/session";
import { client } from "../../data/client";
import { useSignOut } from "../../data/queries";

type Section = "overview" | "users" | "workspaces" | "system";
const SECTIONS: Section[] = ["overview", "users", "workspaces", "system"];
const ROLES: AssignableOrgRole[] = ["owner", "admin", "auditor", "member"];

const ak = {
  overview: ["admin", "overview"] as const,
  users: ["admin", "users"] as const,
  workspaces: ["admin", "workspaces"] as const,
  settings: ["admin", "settings"] as const,
};

function useAdminInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["admin"] });
}

function formatTime(iso: string | null, never: string) {
  return iso ? new Date(iso).toLocaleString() : never;
}

function Loading() {
  return (
    <div className="web-center" aria-busy="true">
      <Skeleton width="200px" />
    </div>
  );
}

/* ---------------- overview ---------------- */

function OverviewSection() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ak.overview, queryFn: () => client.admin.overview() });
  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorState title={t("admin.loadError")} description={errorMessage(q.error, t("errors.network"))} details={errorDetails(q.error)} onRetry={() => void q.refetch()} />;
  const o = q.data;
  const kpis: [string, number][] = [
    [t("admin.kpiUsers"), o.counts.users],
    [t("admin.kpiActive"), o.counts.activeUsers],
    [t("admin.kpiDisabled"), o.counts.disabledUsers],
    [t("admin.kpiWorkspaces"), o.counts.workspaces],
  ];
  return (
    <div className="web-overview">
      <div className="web-kpis">
        {kpis.map(([label, value]) => (
          <div key={label} className="web-kpi">
            <div className="web-kpi__label">{label}</div>
            <div className="web-kpi__value">{value}</div>
          </div>
        ))}
      </div>
      <div className="web-admin__cards">
        <Card title={t("admin.server")}>
          <dl className="web-dl">
            <div><dt>{t("admin.version")}</dt><dd>{o.server.version}</dd></div>
            <div><dt>{t("admin.profile")}</dt><dd>{o.server.profile}</dd></div>
            <div><dt>{t("admin.startedAt")}</dt><dd>{formatTime(o.server.startedAt, "")}</dd></div>
          </dl>
        </Card>
        <Card title={t("admin.org")}>
          <dl className="web-dl">
            <div><dt>{t("admin.org")}</dt><dd>{o.org.name}</dd></div>
            <div><dt>{t("admin.edition")}</dt><dd>{o.org.edition}</dd></div>
            <div><dt>{t("admin.kpiProjects")}</dt><dd>{o.counts.projects}</dd></div>
            <div>
              <dt>{t("admin.registration")}</dt>
              <dd>
                <Badge tone={o.settings.registrationOpen ? "ok" : "dim"} dot>
                  {o.settings.registrationOpen ? t("admin.registrationOpen") : t("admin.registrationClosed")}
                </Badge>
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}

/* ---------------- users ---------------- */

function RoleBadge({ role }: { role: AdminUser["orgRole"] }) {
  const { t } = useTranslation();
  return <Badge tone={role === "root" ? "info" : role === "owner" ? "warn" : "dim"}>{t(`admin.role_${role}`)}</Badge>;
}

function StatusBadge({ status }: { status: AdminUser["status"] }) {
  const { t } = useTranslation();
  return (
    <Badge tone={status === "disabled" ? "danger" : "ok"} dot>
      {status === "disabled" ? t("admin.statusDisabled") : t("admin.statusActive")}
    </Badge>
  );
}

function UsersSection({ selectedId, onSelect: select }: { selectedId: string | null; onSelect: (id: string) => void }) {
  const { t } = useTranslation();
  const shell = useShell();
  // The inspector starts closed when the console opens on another section, so open it on select.
  const onSelect = (id: string) => {
    select(id);
    shell.showInspector();
  };
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const q = useQuery({ queryKey: ak.users, queryFn: () => client.admin.users.list() });
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const items = q.data?.items ?? [];
    return needle ? items.filter((u) => u.displayName.toLowerCase().includes(needle) || u.email.includes(needle)) : items;
  }, [q.data, query]);

  const columns: TableColumn<AdminUser>[] = [
    {
      key: "name",
      header: t("admin.colName"),
      render: (u) => (
        <span className="web-row">
          <Avatar name={u.displayName} size="xs" decorative />
          {u.displayName}
        </span>
      ),
    },
    { key: "email", header: t("admin.colEmail"), hideOnNarrow: true },
    { key: "role", header: t("admin.colRole"), render: (u) => <RoleBadge role={u.orgRole} /> },
    { key: "status", header: t("admin.colStatus"), render: (u) => <StatusBadge status={u.status} /> },
    { key: "ws", header: t("admin.colWorkspaces"), align: "end", hideOnNarrow: true, render: (u) => u.workspaceCount },
    { key: "seen", header: t("admin.colLastSeen"), hideOnNarrow: true, render: (u) => formatTime(u.lastSeenAt, t("admin.never")) },
  ];

  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorState title={t("admin.loadError")} description={errorMessage(q.error, t("errors.network"))} details={errorDetails(q.error)} onRetry={() => void q.refetch()} />;
  return (
    <div className="web-overview">
      <div className="web-row">
        <SearchField label={t("admin.searchUsers")} placeholder={t("admin.searchUsers")} value={query} onValueChange={setQuery} />
        <Button variant="primary" icon={<Plus />} onClick={() => setCreateOpen(true)}>
          {t("admin.newUser")}
        </Button>
      </div>
      <Table
        caption={t("admin.users")}
        columns={columns}
        rows={rows}
        rowKey={(u) => u.id}
        selectedKey={selectedId ?? undefined}
        onRowClick={(u) => onSelect(u.id)}
        empty={<EmptyState icon={<Users />} title={t("admin.noUsers")} />}
      />
      <CreateUserDrawer open={createOpen} onOpenChange={setCreateOpen} onCreated={onSelect} />
    </div>
  );
}

function CreateUserDrawer({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (v: boolean) => void; onCreated: (id: string) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const invalidate = useAdminInvalidate();
  const [form, setForm] = useState({ displayName: "", email: "", password: "", orgRole: "member" as AssignableOrgRole, createWorkspace: true });
  const [error, setError] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: () => client.admin.users.create({ ...form, displayName: form.displayName.trim(), email: form.email.trim() }),
    onSuccess: (u) => {
      void invalidate();
      toast.show({ title: t("admin.userCreated", { email: u.email }), tone: "ok" });
      setForm({ displayName: "", email: "", password: "", orgRole: "member", createWorkspace: true });
      onOpenChange(false);
      onCreated(u.id);
    },
    onError: (e) => setError(errorMessage(e, t("admin.actionFailed"))),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    create.mutate();
  };
  const valid = form.displayName.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) && form.password.length >= 8;
  return (
    <Drawer open={open} onOpenChange={onOpenChange} title={t("admin.newUser")}>
      <form className="web-form" onSubmit={submit} noValidate>
        <TextField label={t("auth.registerName")} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} required />
        <TextField label={t("auth.email")} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="off" required />
        <TextField label={t("auth.password")} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} hint={t("auth.passwordHint")} autoComplete="new-password" required />
        <Select label={t("admin.colRole")} value={form.orgRole} onValueChange={(v) => setForm({ ...form, orgRole: v as AssignableOrgRole })} options={ROLES.map((r) => ({ value: r, label: t(`admin.role_${r}`) }))} />
        <Checkbox label={t("admin.createWorkspace")} checked={form.createWorkspace} onCheckedChange={(v) => setForm({ ...form, createWorkspace: v })} />
        {error && (
          <p className="web-form__error" role="alert">
            {error}
          </p>
        )}
        <div className="web-row web-row--end">
          <Button onClick={() => onOpenChange(false)}>{t("admin.cancel")}</Button>
          <Button variant="primary" type="submit" loading={create.isPending} disabled={!valid}>
            {t("admin.create")}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}

function UserInspector({ userId }: { userId: string | null }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { me } = useSession();
  const invalidate = useAdminInvalidate();
  const users = useQuery({ queryKey: ak.users, queryFn: () => client.admin.users.list() });
  const [password, setPassword] = useState("");
  const user = users.data?.items.find((u) => u.id === userId) ?? null;

  const run = useMutation({
    mutationFn: async (fn: () => Promise<{ toast: string }>) => fn(),
    onSuccess: (r) => {
      void invalidate();
      toast.show({ title: r.toast, tone: "ok" });
    },
    onError: (e) => toast.show({ title: t("admin.actionFailed"), description: errorMessage(e, t("errors.network")), tone: "danger" }),
  });

  if (!user) {
    return (
      <Inspector title={t("admin.userDetail")}>
        <EmptyState icon={<Users />} title={t("admin.selectUser")} />
      </Inspector>
    );
  }
  const locked = user.orgRole === "root";
  const isSelf = user.id === me.user.id;
  return (
    <Inspector title={t("admin.userDetail")}>
      <div className="web-form">
        <Card title={user.displayName} subtitle={user.email}>
          <dl className="web-dl">
            <div><dt>{t("admin.colRole")}</dt><dd><RoleBadge role={user.orgRole} /></dd></div>
            <div><dt>{t("admin.colStatus")}</dt><dd><StatusBadge status={user.status} /></dd></div>
            <div><dt>{t("admin.colWorkspaces")}</dt><dd>{user.workspaceCount}</dd></div>
            <div><dt>{t("admin.sessions")}</dt><dd>{user.activeSessions}</dd></div>
            <div><dt>{t("admin.colLastSeen")}</dt><dd>{formatTime(user.lastSeenAt, t("admin.never"))}</dd></div>
            <div><dt>{t("admin.createdAt")}</dt><dd>{formatTime(user.createdAt, "")}</dd></div>
          </dl>
        </Card>
        {locked ? (
          <p className="web-muted">{t("admin.rootLocked")}</p>
        ) : (
          <>
            <Select
              label={t("admin.changeRole")}
              value={user.orgRole}
              disabled={run.isPending}
              onValueChange={(v) => run.mutate(async () => (await client.admin.users.update(user.id, { orgRole: v as AssignableOrgRole }), { toast: t("admin.saved") }))}
              options={ROLES.map((r) => ({ value: r, label: t(`admin.role_${r}`) }))}
            />
            <Button
              variant={user.status === "disabled" ? "secondary" : "danger"}
              loading={run.isPending}
              onClick={() =>
                run.mutate(async () => (await client.admin.users.update(user.id, { status: user.status === "disabled" ? "active" : "disabled" }), { toast: t("admin.saved") }))
              }
            >
              {user.status === "disabled" ? t("admin.enable") : t("admin.disable")}
            </Button>
          </>
        )}
        {!isSelf && (
          <Button
            disabled={run.isPending || user.activeSessions === 0}
            onClick={() => run.mutate(async () => (await client.admin.users.revokeSessions(user.id), { toast: t("admin.sessionsRevoked", { name: user.displayName }) }))}
          >
            {t("admin.revokeSessions")}
          </Button>
        )}
        <form
          className="web-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (password.length < 8) return;
            run.mutate(async () => {
              await client.admin.users.resetPassword(user.id, { password });
              setPassword("");
              return { toast: t("admin.passwordReset", { name: user.displayName }) };
            });
          }}
        >
          <TextField label={t("admin.newPassword")} type="password" value={password} onChange={(e) => setPassword(e.target.value)} hint={t("auth.passwordHint")} autoComplete="new-password" />
          <Button type="submit" disabled={password.length < 8} loading={run.isPending}>
            {t("admin.resetPassword")}
          </Button>
        </form>
      </div>
    </Inspector>
  );
}

/* ---------------- workspaces ---------------- */

function WorkspacesSection() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ak.workspaces, queryFn: () => client.admin.workspaces() });
  const columns: TableColumn<AdminWorkspace>[] = [
    { key: "name", header: t("admin.workspaces") },
    { key: "status", header: t("admin.colStatus"), render: (w) => <Badge tone={w.status === "active" ? "ok" : "dim"} dot>{w.status === "active" ? t("admin.wsActive") : t("admin.wsArchived")}</Badge> },
    { key: "owners", header: t("admin.colOwners"), hideOnNarrow: true, render: (w) => w.owners.map((o) => o.displayName).join("、") },
    { key: "members", header: t("admin.colMembers"), align: "end", render: (w) => w.memberCount },
    { key: "projects", header: t("admin.colProjects"), align: "end", render: (w) => w.projectCount },
  ];
  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorState title={t("admin.loadError")} description={errorMessage(q.error, t("errors.network"))} details={errorDetails(q.error)} onRetry={() => void q.refetch()} />;
  return (
    <div className="web-overview">
      <Table caption={t("admin.workspaces")} columns={columns} rows={q.data.items} rowKey={(w) => w.id} empty={<EmptyState icon={<Building2 />} title={t("admin.noWorkspaces")} />} />
    </div>
  );
}

/* ---------------- system ---------------- */

function SystemSection() {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const invalidate = useAdminInvalidate();
  const q = useQuery({ queryKey: ak.settings, queryFn: () => client.admin.settings.get() });
  const update = useMutation({
    mutationFn: (patch: Parameters<typeof client.admin.settings.update>[0]) => client.admin.settings.update(patch),
    onSuccess: () => {
      void invalidate();
      void qc.invalidateQueries({ queryKey: ["status"] });
      toast.show({ title: t("admin.saved"), tone: "ok" });
    },
    onError: (e) => toast.show({ title: t("admin.actionFailed"), description: errorMessage(e, t("errors.network")), tone: "danger" }),
  });
  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorState title={t("admin.loadError")} description={errorMessage(q.error, t("errors.network"))} details={errorDetails(q.error)} onRetry={() => void q.refetch()} />;
  return (
    <div className="web-overview">
      <p className="web-muted">{t("admin.systemLead")}</p>
      <Card title={t("admin.registration")}>
        <div className="web-form">
          <Checkbox
            label={t("admin.registrationToggle")}
            description={t("admin.registrationToggleHint")}
            checked={q.data.registrationOpen}
            disabled={update.isPending}
            onCheckedChange={(v) => update.mutate({ registrationOpen: v })}
          />
          <Checkbox
            label={t("admin.registrationWorkspaceToggle")}
            checked={q.data.registrationCreatesWorkspace}
            disabled={update.isPending}
            onCheckedChange={(v) => update.mutate({ registrationCreatesWorkspace: v })}
          />
        </div>
      </Card>
    </div>
  );
}

/* ---------------- page ---------------- */

const ICONS: Record<Section, typeof Gauge> = { overview: Gauge, users: Users, workspaces: Building2, system: Settings2 };

/** Admin console for the root account: its own rail (sections), stage, and an inspector for the selected account. */
export function AdminPage() {
  const { t } = useTranslation();
  const { me } = useSession();
  const navigate = useNavigate();
  const link = useLink();
  const signOut = useSignOut();
  const params = useParams();
  const section: Section = SECTIONS.includes(params.section as Section) ? (params.section as Section) : "overview";
  const [selected, setSelected] = useState<string | null>(null);

  if (me.user.orgRole !== "root") {
    return (
      <div className="web-splash">
        <EmptyState icon={<ShieldCheck />} title={t("admin.forbiddenTitle")} action={<Button {...link("/")}>{t("admin.backToApp")}</Button>} />
      </div>
    );
  }

  const account = (
    <Menu
      side="right"
      align="end"
      label={t("nav.account")}
      trigger={<RailItem icon={<Avatar name={me.user.displayName} size="xs" decorative />} label={t("nav.account")} />}
      items={[
        { id: "who", type: "label", label: t("admin.signedInAsRoot", { name: me.user.displayName }) },
        { id: "sep", type: "separator" },
        { id: "signout", label: t("admin.signOut"), icon: <LogOut />, onSelect: () => void signOut().then(() => navigate("/login")) },
      ]}
    />
  );
  const items = SECTIONS.map((s) => {
    const Icon = ICONS[s];
    return <RailItem key={s} icon={<Icon />} label={t(`admin.${s}`)} active={s === section} {...link(`/admin/${s}`)} />;
  });

  return (
    <Shell
      label={t("admin.title")}
      persistKey="pactui.web.admin"
      defaultInspectorOpen={section === "users"}
      rail={
        <Rail label={t("admin.rail")} brand={<span className="web-logo" aria-hidden="true">P</span>} footer={account}>
          {items}
        </Rail>
      }
      mobileTabs={
        <Rail label={t("admin.rail")} orientation="horizontal">
          {items}
        </Rail>
      }
      stage={
        <div id="main" className="web-stage">
          <StageHeader title={`${t("admin.title")} · ${t(`admin.${section}`)}`} inspectorToggle={section === "users"} />
          <div className="web-scroll">
            {section === "overview" && <OverviewSection />}
            {section === "users" && <UsersSection selectedId={selected} onSelect={setSelected} />}
            {section === "workspaces" && <WorkspacesSection />}
            {section === "system" && <SystemSection />}
          </div>
        </div>
      }
      inspector={section === "users" ? <UserInspector userId={selected} /> : undefined}
    />
  );
}
