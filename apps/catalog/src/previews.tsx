/* Live previews: for every component, a set of named variants/states and a playground renderer.
   The playground merges meta defaults + `base` (complex required props) + the generated controls. */
import {
  Avatar,
  Badge,
  Breadcrumb,
  Button,
  Card,
  Checkbox,
  CodeDiff,
  Chip,
  CommandPalette,
  Composer,
  CopyField,
  Countdown,
  DecisionCard,
  Drawer,
  EmptyState,
  ErrorState,
  IconButton,
  Inspector,
  KanbanColumn,
  ListItem,
  Markdown,
  Menu,
  OfflineBanner,
  PresenceDots,
  Progress,
  Rail,
  RailItem,
  RunStatus,
  SearchField,
  SectionHeader,
  Select,
  Shell,
  Sidebar,
  Skeleton,
  StageHeader,
  Table,
  Tabs,
  TaskCard,
  TextField,
  Toast,
  ToastProvider,
  Tooltip,
  TranscriptItem,
  useToast,
  type TableColumn,
} from "@pactui/ui";
import {
  Archive,
  Bot,
  Copy,
  FolderKanban,
  Home,
  Inbox,
  LayoutGrid,
  MessageSquare,
  MoreHorizontal,
  Palette,
  Pencil,
  Play,
  Plus,
  Search,
  Settings,
  Trash2,
  Users,
} from "lucide-react";
import { useState, type ReactNode } from "react";

// Playground props are untyped by nature (generated from JSON Schema controls).
// biome-ignore lint: intentional any
type AnyProps = any;

export interface Preview {
  /** Named variants / states shown side by side. */
  variants: { label: string; node: ReactNode; wide?: boolean }[];
  /** Props the controls can't express (icons, items, callbacks). */
  base?: AnyProps;
  /** Playground renderer. Omit to hide the playground. */
  render?: (p: AnyProps) => ReactNode;
  /** Full-width playground (shell parts). */
  wide?: boolean;
}

/* ---------- sample data (wireframes) ---------- */

const PEOPLE = [
  { id: "u1", name: "chiayu" },
  { id: "u2", name: "小林" },
  { id: "w1", name: "Claude Code", kind: "worker" as const },
  { id: "u3", name: "Mina", idle: true },
  { id: "u4", name: "阿哲" },
];

const MENU_ITEMS = [
  { id: "edit", label: "編輯", icon: <Pencil />, shortcut: "E" },
  { id: "dup", label: "複製", icon: <Copy /> },
  { id: "sep", type: "separator" as const },
  { id: "archive", label: "封存", icon: <Archive /> },
  { id: "delete", label: "刪除", icon: <Trash2 />, danger: true },
];

interface ProjectRow {
  id: string;
  name: string;
  open: number;
  status: string;
}
const ROWS: ProjectRow[] = [
  { id: "p1", name: "新版結帳流程", open: 7, status: "進行中" },
  { id: "p2", name: "行動版 App 改版", open: 4, status: "進行中" },
  { id: "p3", name: "內部文件整理", open: 0, status: "已封存" },
];
const COLS: TableColumn<ProjectRow>[] = [
  { key: "name", header: "Project" },
  { key: "open", header: "未完成", align: "end", width: "88px" },
  { key: "status", header: "狀態", render: (r) => <Badge tone={r.status === "進行中" ? "info" : "dim"}>{r.status}</Badge>, hideOnNarrow: true },
];

const DIFF = `@@ -12,6 +12,9 @@ export function Checkout() {
-  const [step, setStep] = useState(1);
+  const form = useCheckoutForm();
+  if (form.error) return <ErrorState />;
   return (`;

function ToastDemo() {
  const toast = useToast();
  return (
    <Button onClick={() => toast.show({ title: "已移到「進行中」", tone: "ok", action: { label: "復原", onClick: () => {} } })}>
      顯示通知
    </Button>
  );
}

function CommandPaletteDemo(p: AnyProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon={<Search />} onClick={() => setOpen(true)}>
        開啟指令面板
      </Button>
      <CommandPalette
        {...p}
        open={open}
        onOpenChange={setOpen}
        enableShortcut={false}
        commands={[
          { id: "p1", group: "Project", label: "新版結帳流程", icon: <FolderKanban />, onSelect: () => {} },
          { id: "p2", group: "Project", label: "行動版 App 改版", icon: <FolderKanban />, onSelect: () => {} },
          { id: "t1", group: "任務", label: "#12 單頁結帳表單", onSelect: () => {} },
          { id: "c1", group: "指令", label: "建立任務", hint: "C", icon: <Plus />, onSelect: () => {} },
          { id: "c2", group: "指令", label: "切換 theme", icon: <Palette />, onSelect: () => {} },
        ]}
      />
    </>
  );
}

function DrawerDemo(p: AnyProps) {
  const [open, setOpen] = useState(false);
  return (
    <Drawer
      {...p}
      open={open}
      onOpenChange={setOpen}
      trigger={<Button>開啟抽屜</Button>}
      footer={
        <>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            取消
          </Button>
          <Button variant="primary" onClick={() => setOpen(false)}>
            儲存
          </Button>
        </>
      }
    >
      <TextField label="名稱" defaultValue="我的 theme" />
    </Drawer>
  );
}

function ControlledCheckbox(p: AnyProps) {
  const [checked, setChecked] = useState<boolean>(p.checked ?? false);
  return <Checkbox {...p} checked={p.checked ?? checked} onCheckedChange={setChecked} />;
}

function ControlledSearch(p: AnyProps) {
  const [v, setV] = useState("");
  return <SearchField {...p} value={v} onValueChange={setV} />;
}

function ControlledSelect(p: AnyProps) {
  const [v, setV] = useState("in_progress");
  return (
    <Select
      {...p}
      value={v}
      onValueChange={setV}
      options={[
        { value: "todo", label: "待辦" },
        { value: "in_progress", label: "進行中" },
        { value: "in_review", label: "審查中" },
        { value: "done", label: "完成" },
      ]}
    />
  );
}

function ControlledChip(p: AnyProps) {
  const [sel, setSel] = useState(false);
  return <Chip {...p} selected={p.selected || sel} onClick={() => setSel((s) => !s)} />;
}

function railItems(active = "board") {
  return (
    <>
      <RailItem icon={<Home />} label="總覽" active={active === "home"} />
      <RailItem icon={<LayoutGrid />} label="看板" active={active === "board"} />
      <RailItem icon={<MessageSquare />} label="對話" badge="dot" />
      <RailItem icon={<Play />} label="Runs" />
      <RailItem icon={<Inbox />} label="待決" badge={4} />
    </>
  );
}

function MiniBoard() {
  return (
    <div style={{ display: "flex", gap: "var(--pactui-space-3)", padding: "var(--pactui-space-4)", overflow: "auto" }}>
      <KanbanColumn status="todo" title="待辦" count={2} style={{ minWidth: 200, flex: 1 }}>
        <TaskCard number={14} title="結帳頁 A/B 測試計畫" labels={["growth"]} assignee={null} />
        <TaskCard number={15} title="付款失敗重試文案" assignee={{ kind: "person", name: "小林" }} />
      </KanbanColumn>
      <KanbanColumn status="in_progress" title="進行中" count={1} style={{ minWidth: 200, flex: 1 }}>
        <TaskCard number={12} title="單頁結帳表單" labels={["frontend"]} assignee={{ kind: "worker", name: "Claude Code" }} badges={<Badge tone="info">Run 執行中</Badge>} selected />
      </KanbanColumn>
    </div>
  );
}

export function ShellDemo({ defaultInspectorOpen = true }: { defaultInspectorOpen?: boolean }) {
  const [view, setView] = useState("board");
  return (
    <Shell
      label="PactUI 示範"
      defaultInspectorOpen={defaultInspectorOpen}
      rail={
        <Rail label="功能" brand={<span className="cat-logo" aria-hidden="true">P</span>} footer={<RailItem icon={<Settings />} label="設定" />}>
          {railItems()}
        </Rail>
      }
      mobileTabs={
        <Rail label="功能" orientation="horizontal">
          {railItems()}
        </Rail>
      }
      sidebar={
        <Sidebar title="新版結帳流程" search={<ControlledSearch placeholder="搜尋任務" />}>
          <SectionHeader label="檢視" />
          <ListItem label="看板" icon={<LayoutGrid />} active={view === "board"} onClick={() => setView("board")} />
          <ListItem label="清單" icon={<FolderKanban />} active={view === "list"} onClick={() => setView("list")} />
          <SectionHeader label="成員" count={3} />
          <ListItem label="chiayu" icon={<Avatar name="chiayu" size="xs" decorative />} />
          <ListItem label="Claude Code" icon={<Avatar name="Claude Code" kind="worker" size="xs" decorative />} meta={<Badge tone="info">執行中</Badge>} />
        </Sidebar>
      }
      stage={
        <>
          <StageHeader
            breadcrumb={<Breadcrumb items={[{ label: "產品團隊" }, { label: "新版結帳流程" }]} />}
            title="看板"
            meta={<PresenceDots users={PEOPLE.slice(0, 3)} />}
            actions={<Button variant="primary" icon={<Plus />}>任務</Button>}
          />
          <MiniBoard />
        </>
      }
      inspector={
        <Inspector title="詳情">
          <Breadcrumb items={[{ label: "任務 #12" }]} />
          <h2 className="cat-inspector-title">單頁結帳表單</h2>
          <div style={{ display: "flex", gap: "var(--pactui-space-2)", margin: "var(--pactui-space-2) 0 var(--pactui-space-4)" }}>
            <Badge tone="info" dot>進行中</Badge>
            <Badge>frontend</Badge>
          </div>
          <Card title="驗收條件">
            <Markdown>{"- [x] 單頁完成地址與付款\n- [ ] 錯誤訊息就地顯示"}</Markdown>
          </Card>
        </Inspector>
      }
    />
  );
}

const COUPON_OLD = `export function validateCoupon(coupon: Coupon, cart: Cart) {
  if (coupon.expired) throw new CouponError("expired");
  return applyDiscount(cart, coupon);
}`;
const COUPON_NEW = `export function validateCoupon(coupon: Coupon, cart: Cart) {
  if (coupon.expired) throw new CouponError("expired");
  if (coupon.currency !== cart.currency) {
    throw new CouponError("currency_mismatch");
  }
  return applyDiscount(cart, coupon);
}`;
const LONG_OLD = Array.from({ length: 24 }, (_, i) => `line ${i}`).join("\n");

/* ---------- registry ---------- */

export const PREVIEWS: Record<string, Preview> = {
  /* shell */
  Shell: {
    wide: true,
    variants: [{ label: "四區（切換上方寬度看收合）", node: <div className="cat-shell-box"><ShellDemo /></div>, wide: true }],
  },
  Rail: {
    variants: [
      { label: "vertical", node: <div className="cat-rail-box"><Rail label="功能" brand={<span className="cat-logo" aria-hidden="true">P</span>} footer={<RailItem icon={<Settings />} label="設定" />}>{railItems()}</Rail></div> },
      { label: "horizontal（手機）", node: <div className="cat-tabs-box"><Rail label="功能" orientation="horizontal">{railItems()}</Rail></div>, wide: true },
    ],
  },
  RailItem: {
    base: { icon: <LayoutGrid /> },
    render: (p) => <div className="cat-rail-box cat-rail-box--item"><Rail label="功能"><RailItem {...(p as AnyProps)} /></Rail></div>,
    variants: [
      { label: "default", node: <div className="cat-rail-box cat-rail-box--item"><Rail label="a"><RailItem icon={<Home />} label="總覽" /></Rail></div> },
      { label: "active", node: <div className="cat-rail-box cat-rail-box--item"><Rail label="b"><RailItem icon={<LayoutGrid />} label="看板" active /></Rail></div> },
      { label: "count", node: <div className="cat-rail-box cat-rail-box--item"><Rail label="c"><RailItem icon={<Inbox />} label="待決" badge={4} /></Rail></div> },
      { label: "dot", node: <div className="cat-rail-box cat-rail-box--item"><Rail label="d"><RailItem icon={<MessageSquare />} label="對話" badge="dot" /></Rail></div> },
    ],
  },
  Sidebar: {
    base: { children: <><SectionHeader label="檢視" /><ListItem label="看板" active /><ListItem label="清單" /><SectionHeader label="標籤" /><ListItem label="frontend" meta={4} /></> },
    render: (p) => <div className="cat-sidebar-box"><Sidebar {...(p as AnyProps)} /></div>,
    variants: [
      {
        label: "含搜尋",
        node: (
          <div className="cat-sidebar-box">
            <Sidebar title="Projects" search={<ControlledSearch placeholder="搜尋 Project" />}>
              <SectionHeader label="進行中" count={2} />
              <ListItem label="新版結帳流程" meta={7} active />
              <ListItem label="行動版 App 改版" meta={4} />
            </Sidebar>
          </div>
        ),
      },
    ],
  },
  StageHeader: {
    base: { breadcrumb: <Breadcrumb items={[{ label: "新版結帳流程" }]} />, actions: <Button variant="primary" icon={<Plus />}>任務</Button> },
    render: (p) => <div className="cat-stage-box"><StageHeader {...(p as AnyProps)} /></div>,
    variants: [
      { label: "含 presence", node: <div className="cat-stage-box"><StageHeader title="Run #41" breadcrumb={<Breadcrumb items={[{ label: "新版結帳流程" }, { label: "Runs" }]} />} meta={<RunStatus status="running" />} actions={<Button>停止</Button>} /></div>, wide: true },
    ],
    wide: true,
  },
  Inspector: {
    base: { children: <Card title="驗收條件"><Markdown>{"- [x] 單頁表單\n- [ ] 錯誤提示"}</Markdown></Card> },
    render: (p) => <div className="cat-inspector-box"><Inspector {...(p as AnyProps)} /></div>,
    variants: [
      {
        label: "tabs",
        node: (
          <div className="cat-inspector-box">
            <Inspector tabs={[{ id: "detail", label: "詳情", content: <Card title="任務 #12">單頁結帳表單</Card> }, { id: "thread", label: "討論", content: <EmptyState size="sm" title="還沒有討論" /> }]} />
          </div>
        ),
      },
      { label: "空狀態", node: <div className="cat-inspector-box"><Inspector><EmptyState size="sm" title="點一張卡片看詳情" /></Inspector></div> },
    ],
  },
  Drawer: { render: (p) => <DrawerDemo {...p} />, variants: [{ label: "right", node: <DrawerDemo title="編輯 theme" /> }, { label: "bottom", node: <DrawerDemo title="新任務" side="bottom" /> }] },

  /* actions */
  Button: {
    base: { icon: undefined },
    render: (p) => <Button {...p} />,
    variants: [
      { label: "primary", node: <Button variant="primary" icon={<Plus />}>任務</Button> },
      { label: "secondary", node: <Button>取消</Button> },
      { label: "ghost", node: <Button variant="ghost">略過</Button> },
      { label: "danger", node: <Button variant="danger" icon={<Trash2 />}>刪除</Button> },
      { label: "small", node: <Button size="sm">小按鈕</Button> },
      { label: "loading", node: <Button variant="primary" loading>儲存中</Button> },
      { label: "disabled", node: <Button disabled>無法使用</Button> },
    ],
  },
  IconButton: {
    base: { icon: <MoreHorizontal /> },
    render: (p) => <IconButton {...(p as AnyProps)} />,
    variants: [
      { label: "ghost", node: <IconButton label="更多" icon={<MoreHorizontal />} variant="ghost" /> },
      { label: "secondary", node: <IconButton label="設定" icon={<Settings />} /> },
      { label: "primary round", node: <IconButton label="新增" icon={<Plus />} variant="primary" shape="round" /> },
      { label: "pressed", node: <IconButton label="顯示詳情" icon={<LayoutGrid />} pressed /> },
    ],
  },
  Menu: {
    render: (p) => <Menu {...p} trigger={<IconButton label="更多動作" icon={<MoreHorizontal />} />} items={MENU_ITEMS} />,
    variants: [
      { label: "圖示鍵觸發", node: <Menu trigger={<IconButton label="更多動作" icon={<MoreHorizontal />} />} items={MENU_ITEMS} /> },
      { label: "按鈕觸發", node: <Menu align="start" trigger={<Button iconEnd={<MoreHorizontal />}>動作</Button>} items={MENU_ITEMS} /> },
    ],
  },

  /* inputs */
  TextField: {
    render: (p) => <TextField {...(p as AnyProps)} />,
    variants: [
      { label: "default", node: <TextField label="任務標題" placeholder="例如：單頁結帳表單" /> },
      { label: "hint", node: <TextField label="Project 名稱" defaultValue="新版結帳流程" hint="之後可以修改" /> },
      { label: "error", node: <TextField label="Email" defaultValue="chiayu@" error="Email 格式不正確" /> },
      { label: "multiline", node: <TextField multiline label="描述" defaultValue={"使用者在一頁內完成地址、運送與付款。"} rows={3} /> },
      { label: "disabled", node: <TextField label="Org" defaultValue="pactui" disabled /> },
    ],
  },
  SearchField: { render: (p) => <ControlledSearch {...p} />, variants: [{ label: "default", node: <ControlledSearch placeholder="搜尋任務" /> }, { label: "shortcut", node: <ControlledSearch placeholder="搜尋" shortcut="⌘K" /> }] },
  Select: { render: (p) => <ControlledSelect {...p} />, variants: [{ label: "default", node: <ControlledSelect label="狀態" /> }, { label: "small", node: <ControlledSelect label="狀態" size="sm" hideLabel /> }, { label: "error", node: <ControlledSelect label="狀態" error="不能直接移到完成" /> }] },
  Checkbox: {
    render: (p) => <ControlledCheckbox {...p} />,
    variants: [
      { label: "unchecked", node: <ControlledCheckbox label="同時建立為任務" /> },
      { label: "checked", node: <ControlledCheckbox label="已讀" checked /> },
      { label: "description", node: <ControlledCheckbox label="通知我" description="任務被指派給我時" /> },
      { label: "indeterminate", node: <Checkbox label="全選" checked={false} indeterminate onCheckedChange={() => {}} /> },
    ],
  },
  Composer: {
    base: { onSend: () => {}, mentions: PEOPLE.map((p) => ({ id: p.id, label: p.name, description: p.kind === "worker" ? "Worker" : "成員" })), commands: [{ id: "task", label: "/task", description: "建立任務" }, { id: "run", label: "/run", description: "開始 Run" }] },
    render: (p) => <div className="cat-wide"><Composer {...(p as AnyProps)} /></div>,
    variants: [
      { label: "default（輸入 @ 或 /）", node: <div className="cat-wide"><Composer onSend={() => {}} placeholder="傳訊息給 #結帳，@ 提及、/ 指令" mentions={PEOPLE.map((p) => ({ id: p.id, label: p.name }))} /></div>, wide: true },
      { label: "chips + extra", node: <div className="cat-wide"><Composer onSend={() => {}} placeholder="交代工作給 Claude Code" chips={<><Chip icon={<Bot />}>Claude Code</Chip><Chip>main</Chip></>} extra={<Checkbox label="建立為任務" checked onCheckedChange={() => {}} />} /></div>, wide: true },
      { label: "sending", node: <div className="cat-wide"><Composer onSend={() => {}} defaultValue="幫我補上錯誤提示" sending /></div>, wide: true },
    ],
    wide: true,
  },

  /* navigation */
  ListItem: {
    base: { icon: <FolderKanban /> },
    render: (p) => <div className="cat-list-box"><ListItem {...(p as AnyProps)} /></div>,
    variants: [
      { label: "default", node: <div className="cat-list-box"><ListItem label="新版結帳流程" icon={<FolderKanban />} meta={7} /></div> },
      { label: "active", node: <div className="cat-list-box"><ListItem label="看板" icon={<LayoutGrid />} active /></div> },
      { label: "description", node: <div className="cat-list-box"><ListItem label="Claude Code" description="lab-gpu-01 · 執行中" icon={<Avatar kind="worker" name="Claude Code" size="sm" decorative />} meta={<Badge tone="info">Run</Badge>} /></div> },
      { label: "disabled", node: <div className="cat-list-box"><ListItem label="記憶（M2）" icon={<Users />} disabled /></div> },
    ],
  },
  SectionHeader: { render: (p) => <div className="cat-list-box"><SectionHeader {...(p as AnyProps)} /></div>, variants: [{ label: "count", node: <div className="cat-list-box"><SectionHeader label="進行中" count={2} /></div> }, { label: "action", node: <div className="cat-list-box"><SectionHeader label="頻道" action={<IconButton size="sm" variant="ghost" label="新增頻道" icon={<Plus />} />} /></div> }] },
  Tabs: {
    base: { items: [{ value: "board", label: "看板" }, { value: "list", label: "清單", count: 12 }, { value: "timeline", label: "時間軸", disabled: true }] },
    render: (p) => <Tabs {...(p as AnyProps)} />,
    variants: [
      { label: "segmented", node: <Tabs label="檢視" items={[{ value: "a", label: "看板" }, { value: "b", label: "清單" }]} /> },
      { label: "underline", node: <Tabs label="設定" variant="underline" items={[{ value: "a", label: "一般" }, { value: "b", label: "成員", count: 3 }, { value: "c", label: "外觀" }]} /> },
    ],
  },
  Breadcrumb: { base: { items: [{ label: "產品團隊", href: "#" }, { label: "新版結帳流程", href: "#" }, { label: "設定" }] }, render: (p) => <Breadcrumb {...(p as AnyProps)} />, variants: [{ label: "三層", node: <Breadcrumb items={[{ label: "產品團隊", href: "#" }, { label: "新版結帳流程", href: "#" }, { label: "設定" }]} /> }] },
  CommandPalette: { render: (p) => <CommandPaletteDemo {...p} />, variants: [{ label: "⌘K", node: <CommandPaletteDemo /> }] },

  /* data display */
  Card: {
    base: { children: "使用者在一頁內完成地址、運送與付款。", actions: <IconButton size="sm" variant="ghost" label="更多" icon={<MoreHorizontal />} /> },
    render: (p) => <div className="cat-card-box"><Card {...(p as AnyProps)} /></div>,
    variants: [
      { label: "title + actions", node: <div className="cat-card-box"><Card title="驗收條件" subtitle="2/3" actions={<IconButton size="sm" variant="ghost" label="編輯" icon={<Pencil />} />}>錯誤訊息就地顯示，不跳頁。</Card></div> },
      { label: "interactive", node: <div className="cat-card-box"><Card interactive title="新版結帳流程">7 個未完成任務</Card></div> },
      { label: "selected", node: <div className="cat-card-box"><Card selected title="行動版 App 改版">4 個未完成任務</Card></div> },
    ],
  },
  Badge: {
    render: (p) => <Badge {...p} />,
    variants: [
      { label: "ok", node: <Badge tone="ok">完成</Badge> },
      { label: "warn", node: <Badge tone="warn" dot>3 待決</Badge> },
      { label: "danger", node: <Badge tone="danger">失敗</Badge> },
      { label: "info", node: <Badge tone="info">Run 執行中</Badge> },
      { label: "dim", node: <Badge>已封存</Badge> },
      { label: "count", node: <Badge tone="danger" count={4} /> },
    ],
  },
  Avatar: {
    render: (p) => <Avatar {...(p as AnyProps)} />,
    variants: [
      { label: "person", node: <Avatar name="chiayu" size="md" /> },
      { label: "CJK", node: <Avatar name="小林" size="md" /> },
      { label: "worker", node: <Avatar name="Claude Code" kind="worker" size="md" /> },
      { label: "sizes", node: <span style={{ display: "inline-flex", gap: "var(--pactui-space-2)", alignItems: "center" }}><Avatar name="A" size="xs" /><Avatar name="A" size="sm" /><Avatar name="A" size="md" /><Avatar name="A" size="lg" /></span> },
    ],
  },
  Chip: { render: (p) => <ControlledChip {...p} />, variants: [{ label: "default", node: <Chip>frontend</Chip> }, { label: "toggle", node: <ControlledChip>只看我的</ControlledChip> }, { label: "removable", node: <Chip onRemove={() => {}}>growth</Chip> }, { label: "icon", node: <Chip icon={<Bot />}>Claude Code</Chip> }] },
  Progress: { render: (p) => <div className="cat-card-box"><Progress {...(p as AnyProps)} /></div>, variants: [{ label: "accent", node: <div className="cat-card-box"><Progress label="完成度" value={58} showValue /></div> }, { label: "ok", node: <div className="cat-card-box"><Progress label="完成度" value={100} tone="ok" showValue /></div> }, { label: "info", node: <div className="cat-card-box"><Progress label="Run" value={30} tone="info" /></div> }] },
  KanbanColumn: {
    base: { children: <><TaskCard number={12} title="單頁結帳表單" labels={["frontend"]} assignee={{ kind: "worker", name: "Claude Code" }} /><TaskCard number={13} title="地址自動完成" assignee={{ kind: "person", name: "小林" }} /></> },
    render: (p) => <div className="cat-col-box"><KanbanColumn {...(p as AnyProps)} /></div>,
    variants: [
      { label: "default", node: <div className="cat-col-box"><KanbanColumn status="in_progress" title="進行中" count={1}><TaskCard number={12} title="單頁結帳表單" assignee={{ kind: "worker", name: "Claude Code" }} /></KanbanColumn></div> },
      { label: "empty", node: <div className="cat-col-box"><KanbanColumn status="in_review" title="審查中" count={0} /></div> },
      { label: "drop active", node: <div className="cat-col-box"><KanbanColumn status="done" title="完成" count={0} dropActive /></div> },
      { label: "drop rejected", node: <div className="cat-col-box"><KanbanColumn status="blocked" title="受阻" count={0} dropRejected /></div> },
    ],
  },
  TaskCard: {
    base: { labels: ["frontend", "checkout"], assignee: { kind: "worker", name: "Claude Code" } },
    render: (p) => <div className="cat-col-box"><TaskCard {...(p as AnyProps)} /></div>,
    variants: [
      { label: "default", node: <div className="cat-col-box"><TaskCard number={12} title="單頁結帳表單" labels={["frontend"]} assignee={{ kind: "worker", name: "Claude Code" }} badges={<Badge tone="info">Run 執行中</Badge>} /></div> },
      { label: "unassigned", node: <div className="cat-col-box"><TaskCard number={14} title="結帳頁 A/B 測試計畫" assignee={null} /></div> },
      { label: "selected", node: <div className="cat-col-box"><TaskCard number={13} title="地址自動完成" assignee={{ kind: "person", name: "小林" }} selected /></div> },
      { label: "rejected move", node: <div className="cat-col-box"><TaskCard number={15} title="付款失敗重試文案" assignee={null} error="不能從「待辦」直接移到「完成」，請先移到「進行中」" /></div> },
      { label: "dragging", node: <div className="cat-col-box"><TaskCard number={16} title="拖曳中的原位" dragging /></div> },
    ],
  },
  Table: {
    render: (p) => <div className="cat-wide"><Table {...(p as AnyProps)} columns={COLS} rows={ROWS} rowKey={(r: ProjectRow) => r.id} /></div>,
    variants: [
      { label: "default", node: <div className="cat-wide"><Table caption="Projects" columns={COLS} rows={ROWS} rowKey={(r) => r.id} selectedKey="p1" onRowClick={() => {}} /></div>, wide: true },
      { label: "empty", node: <div className="cat-wide"><Table caption="Projects" columns={COLS} rows={[]} rowKey={(r) => r.id} empty={<EmptyState size="sm" title="沒有符合的 Project" />} /></div>, wide: true },
    ],
    wide: true,
  },

  /* feedback */
  Tooltip: { base: { children: <Button>滑過或聚焦</Button> }, render: (p) => <Tooltip {...(p as AnyProps)} />, variants: [{ label: "top", node: <Tooltip content="複製連結"><IconButton label="複製" icon={<Copy />} /></Tooltip> }, { label: "shortcut", node: <Tooltip content="搜尋" shortcut="⌘K"><Button icon={<Search />}>搜尋</Button></Tooltip> }] },
  EmptyState: {
    base: { icon: <FolderKanban />, action: <Button variant="primary" icon={<Plus />}>建立 Project</Button> },
    render: (p) => <EmptyState {...(p as AnyProps)} />,
    variants: [
      { label: "md + action", node: <EmptyState icon={<FolderKanban />} title="還沒有 Project" description="建立第一個 Project，開始追蹤任務。" action={<Button variant="primary" icon={<Plus />}>建立 Project</Button>} /> },
      { label: "sm", node: <EmptyState size="sm" title="這一欄沒有任務" /> },
    ],
  },
  ErrorState: {
    base: { onRetry: () => {} },
    render: (p) => <ErrorState {...(p as AnyProps)} />,
    variants: [
      { label: "retry", node: <ErrorState title="載入任務失敗" description="伺服器暫時無法回應。" onRetry={() => {}} details="GET /api/v1/projects/prj_01/tasks → 503 (request req_7f2c)" /> },
      { label: "retrying", node: <ErrorState size="sm" title="載入失敗" onRetry={() => {}} retrying /> },
    ],
  },
  Skeleton: { render: (p) => <div className="cat-card-box"><Skeleton {...p} /></div>, variants: [{ label: "text", node: <div className="cat-card-box"><Skeleton lines={3} /></div> }, { label: "block", node: <div className="cat-card-box"><Skeleton variant="block" height="72px" /></div> }, { label: "circle", node: <Skeleton variant="circle" width="32px" height="32px" /> }] },
  Toast: {
    render: (p) => <Toast {...(p as AnyProps)} onDismiss={() => {}} />,
    variants: [
      { label: "ok + action", node: <Toast title="已移到「進行中」" tone="ok" action={{ label: "復原", onClick: () => {} }} onDismiss={() => {}} /> },
      { label: "danger", node: <Toast title="移動失敗" description="狀態已被其他人變更" tone="danger" onDismiss={() => {}} /> },
      { label: "useToast()", node: <ToastProvider><ToastDemo /></ToastProvider> },
    ],
  },
  OfflineBanner: { render: (p) => <div className="cat-wide"><OfflineBanner {...p} onRetry={() => {}} /></div>, variants: [{ label: "offline", node: <div className="cat-wide"><OfflineBanner onRetry={() => {}} /></div>, wide: true }, { label: "reconnecting", node: <div className="cat-wide"><OfflineBanner kind="reconnecting" /></div>, wide: true }, { label: "unavailable", node: <div className="cat-wide"><OfflineBanner kind="unavailable" message="lab-gpu-01 離線，相關動作已停用" /></div>, wide: true }], wide: true },

  /* collaboration */
  RunStatus: {
    render: (p) => <RunStatus {...(p as AnyProps)} />,
    variants: (["pending", "running", "waiting_decision", "completed", "failed", "cancelled"] as const).map((s) => ({ label: s, node: <RunStatus status={s} /> })),
  },
  PresenceDots: { base: { users: PEOPLE }, render: (p) => <PresenceDots {...(p as AnyProps)} />, variants: [{ label: "max 3", node: <PresenceDots users={PEOPLE} /> }, { label: "sm", node: <PresenceDots users={PEOPLE.slice(0, 2)} size="sm" /> }] },
  DecisionCard: {
    base: { options: [{ id: "allow", label: "允許一次" }, { id: "always", label: "一律允許" }, { id: "deny", label: "拒絕" }], source: "新版結帳流程 · Run #41", context: "git push origin feature/checkout" },
    render: (p) => <div className="cat-card-box cat-card-box--wide"><DecisionCard {...(p as AnyProps)} /></div>,
    variants: [
      { label: "open", node: <div className="cat-card-box cat-card-box--wide"><DecisionCard kindLabel="權限" source="Run #41" question="Claude Code 要 push 到 feature/checkout，允許嗎？" options={[{ id: "a", label: "允許" }, { id: "d", label: "拒絕" }]} /></div> },
      { label: "pending", node: <div className="cat-card-box cat-card-box--wide"><DecisionCard kindLabel="對外動作" question="寄出 Release notes 給客戶？" options={[{ id: "a", label: "寄出" }, { id: "d", label: "先不要" }]} pendingOptionId="a" /></div> },
      { label: "answered", node: <div className="cat-card-box cat-card-box--wide"><DecisionCard kindLabel="提問" question="付款失敗要重試幾次？" options={[{ id: "3", label: "3 次" }, { id: "5", label: "5 次" }]} status="answered" answeredOptionId="3" answeredBy="chiayu · 21:20" /></div> },
      { label: "compact", node: <div className="cat-card-box"><DecisionCard compact kindLabel="審查" question="合併 PR #88？" options={[{ id: "a", label: "核准" }, { id: "r", label: "要求修改" }]} /></div> },
    ],
  },
  TranscriptItem: {
    render: (p) => <div className="cat-wide"><TranscriptItem {...(p as AnyProps)} kind="message" text={p.text ?? "請 @小林 確認 **驗收條件**。"} actor={{ kind: "user", name: "chiayu" }} time="21:04" /></div>,
    variants: [
      { label: "message", node: <div className="cat-wide"><TranscriptItem kind="message" actor={{ kind: "user", name: "chiayu" }} time="21:04" text="請把結帳改成單頁，錯誤訊息就地顯示。@Claude Code" /></div>, wide: true },
      { label: "thought", node: <div className="cat-wide"><TranscriptItem kind="thought" actor={{ kind: "agent", name: "Claude Code", meta: "claude-code" }} text="先讀 Checkout.tsx，再決定表單狀態放哪裡。" /></div>, wide: true },
      { label: "tool", node: <div className="cat-wide"><TranscriptItem kind="tool" tool="Edit" target="src/Checkout.tsx" status="done" output="+24 −9" /></div>, wide: true },
      { label: "tool + decision", node: <div className="cat-wide"><TranscriptItem kind="tool" tool="Bash" target="git push" status="waiting"><DecisionCard compact kindLabel="權限" question="允許 git push？" options={[{ id: "a", label: "允許" }, { id: "d", label: "拒絕" }]} /></TranscriptItem></div>, wide: true },
      { label: "diff", node: <div className="cat-wide"><TranscriptItem kind="diff" file="src/Checkout.tsx" diff={DIFF} additions={2} deletions={1} /></div>, wide: true },
      { label: "plan", node: <div className="cat-wide"><TranscriptItem kind="plan" steps={[{ text: "讀現有表單", done: true }, { text: "合併成單頁", done: true }, { text: "補錯誤提示", done: false }]} /></div>, wide: true },
      { label: "system", node: <div className="cat-wide"><TranscriptItem kind="system" text="Run #41 由 chiayu 開始" /></div>, wide: true },
    ],
    wide: true,
  },
  Markdown: { render: (p) => <div className="cat-wide"><Markdown {...(p as AnyProps)} /></div>, variants: [{ label: "GFM + mention", node: <div className="cat-wide"><Markdown>{"### 驗收條件\n\n- [x] 單頁完成地址與付款\n- [ ] 錯誤訊息就地顯示\n\n請 @小林 review，參考 `useCheckoutForm()`。"}</Markdown></div>, wide: true }], wide: true },

  /* M2 */
  CodeDiff: {
    render: (p) => <div className="cat-wide"><CodeDiff {...(p as AnyProps)} /></div>,
    variants: [
      { label: "modified", node: <div className="cat-wide"><CodeDiff path="src/coupon/coupon.service.ts" oldText={COUPON_OLD} newText={COUPON_NEW} /></div>, wide: true },
      { label: "new file", node: <div className="cat-wide"><CodeDiff path="docs/analytics.md" oldText={null} newText={"| 事件 | 時機 |\n|------|------|\n| checkout_view | 進入結帳頁 |"} /></div>, wide: true },
      { label: "collapsed context", node: <div className="cat-wide"><CodeDiff path="src/long.ts" context={1} oldText={LONG_OLD} newText={LONG_OLD.replace("line 12", "line twelve")} /></div>, wide: true },
    ],
    wide: true,
  },
  CopyField: {
    render: (p) => <div className="cat-wide"><CopyField {...(p as AnyProps)} /></div>,
    variants: [
      { label: "command", node: <div className="cat-wide"><CopyField label="配對指令" showLabel value="pactui runner pair --url http://localhost:7300 --code 7KQ-29X" /></div>, wide: true },
      { label: "code (lg)", node: <div className="cat-card-box"><CopyField size="lg" label="配對碼" value="7KQ-29X" /></div> },
    ],
  },
  Countdown: {
    render: (p) => <Countdown {...(p as AnyProps)} />,
    variants: [
      { label: "10 分鐘", node: <Countdown until={Date.now() + 10 * 60_000} /> },
      { label: "warn", node: <Countdown until={Date.now() + 45_000} /> },
      { label: "expired", node: <Countdown until={Date.now() - 1_000} expiredLabel="配對碼已失效" /> },
    ],
  },
};

