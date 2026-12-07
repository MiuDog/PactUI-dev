import {
  Badge,
  Breadcrumb,
  Button,
  EmptyState,
  ListItem,
  Rail,
  RailItem,
  SearchField,
  SectionHeader,
  Shell,
  Sidebar,
  StageHeader,
  Tabs,
} from "@pactui/ui";
import { allMetas, CATEGORIES, getMeta } from "@pactui/ui/meta";
import { Component, Paintbrush, Palette, PanelsTopLeft, SearchX } from "lucide-react";
import { useMemo, useState } from "react";
import { ComponentPage } from "./ComponentPage";
import { FoundationsPage } from "./FoundationsPage";
import { FoundationsInspector, MetaPanel } from "./MetaPanel";
import { navigate, routeHref, useRoute } from "./route";
import { ShellPage } from "./ShellPage";
import { ThemeEditor } from "./ThemeEditor";
import { useTheme } from "./theme/store";
import { VIEWPORTS, type Viewport } from "./ViewportFrame";

function matches(q: string, ...hay: string[]) {
  const s = q.trim().toLowerCase();
  return !s || hay.some((h) => h.toLowerCase().includes(s));
}

export function App() {
  const route = useRoute();
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [viewport, setViewport] = useState<Viewport>("auto");

  const meta = route.page === "component" ? getMeta(route.id) : undefined;
  const firstId = allMetas[0]!.id;

  const filtered = useMemo(
    () => allMetas.filter((m) => matches(query, m.name, m.id, m.purpose, ...m.whenToUse)),
    [query],
  );

  const railActive = route.page === "component" ? "components" : route.page;
  const railChildren = (
    <>
      <RailItem icon={<Component />} label="元件" active={railActive === "components"} href={routeHref({ page: "component", id: meta?.id ?? firstId })} />
      <RailItem icon={<Palette />} label="基礎" active={railActive === "foundations"} href="#/foundations" />
      <RailItem icon={<PanelsTopLeft />} label="殼層" active={railActive === "shell"} href="#/shell" />
    </>
  );

  const sidebar = (
    <Sidebar
      title="元件目錄"
      search={<SearchField value={query} onValueChange={setQuery} placeholder="搜尋元件、用途" label="搜尋元件" />}
    >
      <SectionHeader label="總覽" />
      <ListItem label="基礎（token）" icon={<Palette />} active={route.page === "foundations"} href="#/foundations" />
      <ListItem label="殼層示範" icon={<PanelsTopLeft />} active={route.page === "shell"} href="#/shell" />
      {CATEGORIES.filter((c) => c.id !== "foundations").map((c) => {
        const items = filtered.filter((m) => m.category === c.id);
        if (!items.length) return null;
        return (
          <div key={c.id} role="group" aria-label={c.name}>
            <SectionHeader label={c.name} count={items.length} />
            {items.map((m) => (
              <ListItem key={m.id} label={m.name} active={meta?.id === m.id} href={routeHref({ page: "component", id: m.id })} meta={m.status !== "stable" ? <Badge tone="warn">{m.status}</Badge> : undefined} />
            ))}
          </div>
        );
      })}
      {filtered.length === 0 && <EmptyState size="sm" icon={<SearchX />} title="找不到元件" description={`沒有符合「${query}」的元件。`} />}
    </Sidebar>
  );

  const viewportTabs = (
    <Tabs
      label="預覽寬度"
      value={viewport}
      onValueChange={(v) => setViewport(v as Viewport)}
      items={VIEWPORTS.map((v) => ({ value: v.value, label: v.label }))}
      className="cat-viewport-tabs"
    />
  );
  const editButton = (
    <Button icon={<Paintbrush />} onClick={() => setEditorOpen(true)} aria-haspopup="dialog" aria-expanded={editorOpen}>
      <span className="cat-hide-narrow">編輯 theme</span>
    </Button>
  );

  let title = "基礎";
  let crumbs = [{ label: "PactUI" }];
  let body;
  let inspector;
  if (route.page === "component") {
    if (meta) {
      title = meta.name;
      crumbs = [{ label: "元件" }, { label: CATEGORIES.find((c) => c.id === meta.category)?.name ?? meta.category }];
      body = <ComponentPage meta={meta} viewport={viewport} />;
      inspector = <MetaPanel meta={meta} onEditTokens={() => setEditorOpen(true)} />;
    } else {
      title = "找不到元件";
      body = (
        <EmptyState
          icon={<SearchX />}
          title={`沒有「${route.id}」這個元件`}
          action={<Button onClick={() => navigate({ page: "component", id: firstId })}>回到第一個元件</Button>}
        />
      );
    }
  } else if (route.page === "shell") {
    title = "殼層示範";
    body = <ShellPage viewport={viewport} />;
    inspector = getMeta("pactui.shell") && <MetaPanel meta={getMeta("pactui.shell")!} onEditTokens={() => setEditorOpen(true)} />;
  } else {
    body = <FoundationsPage onEdit={() => setEditorOpen(true)} />;
    inspector = <FoundationsInspector />;
  }

  return (
    <>
      <Shell
        label="PactUI 元件目錄"
        persistKey="pactui.catalog.layout"
        rail={
          <Rail
            label="目錄"
            brand={
              <a className="cat-logo" href="#/foundations" aria-label="PactUI 元件目錄首頁">
                P
              </a>
            }
            footer={<RailItem icon={<Paintbrush />} label="編輯 theme" active={editorOpen} onClick={() => setEditorOpen((o) => !o)} />}
          >
            {railChildren}
          </Rail>
        }
        mobileTabs={
          <Rail label="目錄" orientation="horizontal">
            {railChildren}
            <RailItem icon={<Paintbrush />} label="theme" active={editorOpen} onClick={() => setEditorOpen(true)} />
          </Rail>
        }
        sidebar={sidebar}
        stage={
          <>
            <StageHeader
              title={title}
              breadcrumb={<Breadcrumb items={crumbs} />}
              meta={<Badge dot>{theme.manifest.name}</Badge>}
              actions={
                <>
                  {route.page !== "foundations" && viewportTabs}
                  {editButton}
                </>
              }
            />
            <div className="cat-stage-body">{body}</div>
          </>
        }
        inspector={inspector}
      />
      <ThemeEditor open={editorOpen} onOpenChange={setEditorOpen} usedTokens={meta?.tokens ?? []} componentName={meta?.name} />
    </>
  );
}
