/* Realistic seed data for the mock client (from docs/ui/wireframes.html). Fixed ids so sessions survive reloads. */
import { rankBetween, type AcceptanceCriterion, type Assignee, type OrgRole, type Project, type Task, type TaskStatus, type Workspace } from "@pactui/protocol";

/** A valid `<prefix>_<26-char ULID>` id from a small number (Crockford base32 digits only). */
export function sid<P extends string>(prefix: P, n: number): `${P}_${string}` {
  return `${prefix}_01JF${String(n).padStart(22, "0")}`;
}

export const ORG_ID = sid("org", 1);
export const TEAM_ID = sid("team", 1);

export interface SeedUser {
  id: `usr_${string}`;
  email: string;
  displayName: string;
  password: string;
  orgRole: OrgRole;
  status?: "active" | "disabled";
}

export const SEED_USERS: SeedUser[] = [
  { id: sid("usr", 1), email: "chiayu@example.com", displayName: "chiayu", password: "pactui-demo", orgRole: "owner" },
  { id: sid("usr", 2), email: "lin@example.com", displayName: "小林", password: "pactui-demo", orgRole: "member" },
  { id: sid("usr", 3), email: "mina@example.com", displayName: "Mina", password: "pactui-demo", orgRole: "member" },
  { id: sid("usr", 9), email: "root@example.com", displayName: "root", password: "pactui-root", orgRole: "root" },
];

export const SEED_WORKERS = [
  { id: sid("wkr", 1), name: "前端開發 Worker" },
  { id: sid("wkr", 2), name: "後端開發 Worker" },
  { id: sid("wkr", 3), name: "PM Worker" },
  { id: sid("wkr", 4), name: "審查 Worker" },
];

const [ME, LIN, MINA] = SEED_USERS as [SeedUser, SeedUser, SeedUser];
const [FE, BE, PM, REVIEW] = SEED_WORKERS as [(typeof SEED_WORKERS)[0], (typeof SEED_WORKERS)[0], (typeof SEED_WORKERS)[0], (typeof SEED_WORKERS)[0]];

const day = 86_400_000;
const iso = (msAgo: number, now: number) => new Date(now - msAgo).toISOString();

export function seedTeam(now: number): Workspace {
  return {
    id: TEAM_ID,
    orgId: ORG_ID,
    name: "Acme 產品組",
    description: "",
    icon: null,
    status: "active",
    core: { llmEndpointId: null, agentSourceIds: [], defaultEnvironmentId: null, defaultWorkerId: null },
    templateRef: null,
    members: [
      { userId: ME.id, role: "owner" },
      { userId: LIN.id, role: "member" },
      { userId: MINA.id, role: "member" },
    ],
    settings: {},
    createdAt: iso(40 * day, now),
    updatedAt: iso(2 * day, now),
    version: 3,
  };
}

interface ProjectSeed {
  n: number;
  name: string;
  goal: string;
  status: "active" | "archived";
  tasks: { title: string; status: TaskStatus; assignee?: Assignee | null; labels?: string[]; description?: string; criteria?: [string, boolean][] }[];
}

const w = (x: { id: string }): Assignee => ({ kind: "worker", id: x.id });
const u = (x: { id: string }): Assignee => ({ kind: "user", id: x.id });

const PROJECTS: ProjectSeed[] = [
  {
    n: 1,
    name: "新版結帳流程",
    goal: "三步驟結帳改為單頁，轉換率 +5%",
    status: "active",
    tasks: [
      { title: "串接金流 sandbox", status: "todo", assignee: w(BE), labels: ["payment"], description: "用 Stripe test mode 串接，金鑰放在環境變數。", criteria: [["建立 PaymentIntent", false], ["處理 3DS 驗證", false]] },
      { title: "結帳頁 a11y 檢查", status: "todo", assignee: null, labels: ["a11y", "frontend"], criteria: [["鍵盤可完成整個流程", false], ["Lighthouse a11y ≥ 95", false]] },
      { title: "付款失敗重試文案", status: "todo", assignee: u(LIN), labels: ["payment"] },
      {
        title: "單頁結帳表單",
        status: "in_progress",
        assignee: w(FE),
        labels: ["frontend"],
        description: "把地址、運送、付款合併為**單頁**，錯誤訊息就地顯示，不跳頁。\n\n參考 @小林 的線框稿。",
        criteria: [["三個步驟合併為單頁", true], ["表單錯誤即時提示", false], ["Lighthouse a11y ≥ 95", false]],
      },
      { title: "地址自動完成", status: "in_progress", assignee: u(ME), labels: ["frontend"], criteria: [["支援台灣郵遞區號", true]] },
      { title: "運費規則", status: "blocked", assignee: w(PM), labels: ["payment"], description: "等財務確認免運門檻（NT$800 或 NT$1000）。" },
      { title: "優惠碼驗證 API", status: "in_review", assignee: w(REVIEW), labels: ["payment"], criteria: [["過期優惠碼回 422", true], ["單元測試", true]] },
      { title: "結帳頁埋點規格", status: "done", assignee: u(MINA), labels: ["frontend"] },
      { title: "舊結帳流程盤點", status: "done", assignee: w(PM) },
    ],
  },
  {
    n: 2,
    name: "訂單 API 重構",
    goal: "v1 → v2，保留相容層六個月",
    status: "active",
    tasks: [
      { title: "v2 路由與版本協商", status: "in_progress", assignee: w(BE), labels: ["api"] },
      { title: "相容層測試矩陣", status: "todo", assignee: null, labels: ["api", "test"] },
      { title: "棄用公告草稿", status: "todo", assignee: u(LIN) },
      { title: "訂單狀態機文件", status: "done", assignee: w(PM) },
    ],
  },
  {
    n: 3,
    name: "推薦模型實驗",
    goal: "比較三種 embedding 的召回率",
    status: "active",
    tasks: [
      { title: "建立評估資料集", status: "in_review", assignee: u(MINA), labels: ["ml"] },
      { title: "跑 baseline", status: "todo", assignee: null, labels: ["ml"] },
    ],
  },
  {
    n: 4,
    name: "官網改版 2026Q3",
    goal: "已結案，候選沉澱 4 筆",
    status: "archived",
    tasks: [
      { title: "首頁改版", status: "done", assignee: w(FE) },
      { title: "表單驗證 SOP", status: "done", assignee: w(PM) },
    ],
  },
];

export interface Seed {
  projects: Project[];
  tasks: Task[];
}

export function seedData(now: number): Seed {
  const projects: Project[] = [];
  const tasks: Task[] = [];
  let taskN = 0;
  for (const p of PROJECTS) {
    const projectId = sid("prj", p.n);
    projects.push({
      id: projectId,
      workspaceId: TEAM_ID,
      name: p.name,
      goal: p.goal,
      status: p.status,
      workdir: null,
      members: [{ userId: ME.id, role: "lead" }],
      modules: [],
      createdAt: iso((30 - p.n) * day, now),
      updatedAt: iso(p.n * 3_600_000, now),
      version: p.tasks.length + 1,
    });
    const lastRank: Partial<Record<TaskStatus, string>> = {};
    p.tasks.forEach((t, i) => {
      taskN++;
      const rank = rankBetween(lastRank[t.status] ?? null, null);
      lastRank[t.status] = rank;
      const criteria: AcceptanceCriterion[] = (t.criteria ?? []).map(([text, met], k) => ({ id: `ac${k + 1}`, text, met, level: "manual" as const, evidence: null }));
      tasks.push({
        id: sid("tsk", taskN),
        projectId,
        number: i + 11,
        title: t.title,
        description: t.description ?? "",
        acceptanceCriteria: criteria,
        status: t.status,
        assignee: t.assignee ?? null,
        parentId: null,
        labels: t.labels ?? [],
        rank,
        blockedBy: t.status === "blocked" ? [{ kind: "decision", id: sid("dec", taskN) }] : [],
        subtasks: { done: 0, total: 0 },
        createdAt: iso((20 - i) * day, now),
        updatedAt: iso((i + 1) * 3_600_000, now),
        version: i + 2,
      });
    });
  }
  return { projects, tasks };
}
