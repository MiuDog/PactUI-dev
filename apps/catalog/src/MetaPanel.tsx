import { cssVar } from "@pactui/tokens";
import { Badge, Button, Card, Inspector, useToast } from "@pactui/ui";
import { CATEGORIES, getMeta, type ComponentMeta } from "@pactui/ui/meta";
import { Check, Copy, Paintbrush } from "lucide-react";
import { useState } from "react";
import { navigate } from "./route";

const ZONE_LABEL: Record<string, string> = { rail: "rail", sidebar: "左 sidebar", stage: "stage", inspector: "inspector" };

function List({ items }: { items: string[] }) {
  return (
    <ul className="cat-list">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}

function CopyButton({ text }: { text: string }) {
  const toast = useToast();
  const [done, setDone] = useState(false);
  return (
    <Button
      size="sm"
      variant="ghost"
      icon={done ? <Check /> : <Copy />}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
          toast.show({ title: "已複製範例", tone: "ok", duration: 2000 });
        } catch {
          toast.show({ title: "無法存取剪貼簿", tone: "danger" });
        }
      }}
    >
      {done ? "已複製" : "複製"}
    </Button>
  );
}

export function MetaPanel({ meta, onEditTokens }: { meta: ComponentMeta; onEditTokens: () => void }) {
  const [tab, setTab] = useState("about");
  const category = CATEGORIES.find((c) => c.id === meta.category);

  const about = (
    <div className="cat-meta">
      <div className="cat-meta__head">
        <code className="cat-id">{meta.id}</code>
        <Badge tone={meta.status === "stable" ? "ok" : meta.status === "draft" ? "warn" : "dim"}>{meta.status}</Badge>
        <Badge>{category?.name}</Badge>
      </div>
      <Card title="語意" padding="md">
        <p className="cat-p">{meta.semantics}</p>
      </Card>
      <Card title="何時用">
        <List items={meta.whenToUse} />
      </Card>
      <Card title="何時不用">
        <List items={meta.whenNotToUse} />
      </Card>
      <Card title="規則">
        <List items={meta.rules} />
      </Card>
      {meta.variants.length > 0 && (
        <Card title="變體" subtitle={String(meta.variants.length)}>
          <dl className="cat-dl">
            {meta.variants.map((v) => (
              <div key={v.name}>
                <dt>
                  <code>{v.name}</code>
                </dt>
                <dd>{v.meaning}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}
      <Card title="無障礙">
        <List items={meta.a11y} />
      </Card>
      {meta.responsive.length > 0 && (
        <Card title="響應式">
          <List items={meta.responsive} />
        </Card>
      )}
      <Card title="區域">
        <div className="cat-chips">
          {meta.zones.length ? meta.zones.map((z) => <Badge key={z}>{ZONE_LABEL[z]}</Badge>) : <span className="cat-muted">不限</span>}
        </div>
      </Card>
      {meta.related.length > 0 && (
        <Card title="相關元件">
          <div className="cat-chips">
            {meta.related.map((r) => (
              <a key={r} className="cat-link" href={`#/c/${r}`}>
                {getMeta(r)?.name ?? r}
              </a>
            ))}
          </div>
        </Card>
      )}
    </div>
  );

  const props = (
    <div className="cat-meta">
      <table className="cat-props">
        <caption className="pui-visually-hidden">{meta.name} props</caption>
        <thead>
          <tr>
            <th scope="col">prop</th>
            <th scope="col">型別／說明</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(meta.props.properties).map(([name, p]) => (
            <tr key={name}>
              <th scope="row">
                <code>{name}</code>
                {meta.props.required.includes(name) && <span className="cat-req" title="必填">*</span>}
              </th>
              <td>
                <code className="cat-type">{p["x-ts"] ?? (p.enum ? p.enum.map((e) => JSON.stringify(e)).join(" | ") : p.type)}</code>
                {p.default !== undefined && <span className="cat-default"> = {JSON.stringify(p.default)}</span>}
                <div className="cat-muted">{p.description}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const tokens = (
    <div className="cat-meta">
      <p className="cat-muted">這個元件用到的語意 token。在 theme 編輯器中會標示出來。</p>
      <ul className="cat-token-list">
        {meta.tokens.map((t) => (
          <li key={t}>
            {t.startsWith("color.") ? <span className="cat-swatch cat-swatch--sm" style={{ background: cssVar(t) }} aria-hidden="true" /> : <span className="cat-swatch cat-swatch--sm cat-swatch--blank" aria-hidden="true" />}
            <code>{t}</code>
          </li>
        ))}
      </ul>
      <Button icon={<Paintbrush />} onClick={onEditTokens} fullWidth>
        在 theme 編輯器中調整
      </Button>
    </div>
  );

  const examples = (
    <div className="cat-meta">
      {meta.examples.map((ex) => (
        <Card key={ex.title} title={ex.title} actions={<CopyButton text={ex.code} />} padding="none">
          <pre className="cat-code">
            <code>{ex.code}</code>
          </pre>
        </Card>
      ))}
    </div>
  );

  return (
    <Inspector
      value={tab}
      onValueChange={setTab}
      tabs={[
        { id: "about", label: "說明", content: about },
        { id: "props", label: "Props", content: props },
        { id: "tokens", label: "Token", content: tokens },
        { id: "examples", label: "範例", content: examples },
      ]}
    />
  );
}

export function FoundationsInspector() {
  return (
    <Inspector title="使用方式">
      <div className="cat-meta">
        <Card title="只用語意 token">
          <p className="cat-p">元件只能透過 <code>var(--pactui-*)</code> 上色、圓角與選字型。<code>pnpm lint:tokens</code> 會擋下寫死的顏色與 px 圓角。</p>
        </Card>
        <Card title="theme 是資料">
          <p className="cat-p">theme 是一份 ThemeManifest JSON。缺少的 token 會回退到同 base 的內建 theme，再由核心 token 衍生。</p>
        </Card>
        <Card title="狀態色語意固定">
          <p className="cat-p">ok／warn／danger／info 的意思所有 theme 都一樣，theme 只能換顏色，不能換語意。</p>
        </Card>
        <Button onClick={() => navigate({ page: "shell" })} fullWidth>
          看殼層示範
        </Button>
      </div>
    </Inspector>
  );
}
