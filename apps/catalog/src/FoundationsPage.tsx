import { cssVar, cssVarName, DERIVED_VARS, getTokenValue, TOKEN_DEFS, type TokenDef } from "@pactui/tokens";
import { Badge, Card } from "@pactui/ui";
import { useTheme } from "./theme/store";

const COLOR_GROUPS: { label: string; note: string; test: (d: TokenDef) => boolean }[] = [
  { label: "表面與文字", note: "stage、卡片、sidebar 底色與主要／次要文字。", test: (d) => /^color\.(bg|surface|surface2|hover|ink|ink2|line|accent|accentInk|mention|focus|scrim|shadow)$/.test(d.path) },
  { label: "Rail", note: "最左側全域導覽。", test: (d) => d.path.startsWith("color.rail") },
  { label: "狀態", note: "語意固定：ok 完成、warn 待決、danger 失敗與離線、info 執行中與任務。", test: (d) => /^color\.(ok|warn|danger|info)$/.test(d.path) },
  { label: "看板欄", note: "由狀態色衍生，可個別覆寫。", test: (d) => d.path.startsWith("color.task.") },
  { label: "Transcript 角色", note: "人、Worker、agent、系統訊息。", test: (d) => d.path.startsWith("color.actor.") },
  { label: "程式碼", note: "diff 與程式碼區塊的語法色。", test: (d) => d.path.startsWith("color.syntax.") },
];

export function FoundationsPage({ onEdit }: { onEdit: () => void }) {
  const theme = useTheme();
  const value = (path: string) => String(getTokenValue(theme.resolved.tokens, path) ?? "");
  return (
    <div className="cat-page">
      <p className="cat-lede">
        PactUI 的外觀全部來自語意 token。目前套用：<b>{theme.manifest.name}</b>（{theme.manifest.base}）。點任一 token 到 theme 編輯器修改。
      </p>

      {COLOR_GROUPS.map((g) => (
        <section key={g.label} className="cat-section" aria-labelledby={`f-${g.label}`}>
          <div className="cat-section__head">
            <h2 id={`f-${g.label}`} className="cat-h2">{g.label}</h2>
            <span className="cat-muted">{g.note}</span>
          </div>
          <div className="cat-swatches">
            {TOKEN_DEFS.filter(g.test).map((d) => (
              <button key={d.path} type="button" className="cat-swatch-card" onClick={onEdit} title={d.description}>
                <span className="cat-swatch" style={{ background: cssVar(d.path) }} aria-hidden="true" />
                <span className="cat-swatch-card__name">
                  <code>{d.path.replace("color.", "")}</code>
                  {d.tier === "derived" && <span className="cat-tag">衍生</span>}
                </span>
                <span className="cat-swatch-card__value">{value(d.path)}</span>
                <span className="cat-swatch-card__desc">{d.description}</span>
              </button>
            ))}
          </div>
        </section>
      ))}

      <section className="cat-section" aria-labelledby="f-shape">
        <div className="cat-section__head">
          <h2 id="f-shape" className="cat-h2">圓角與邊框</h2>
        </div>
        <div className="cat-shapes">
          {["radius.sm", "radius.md", "radius.lg", "radius.full"].map((p) => (
            <div key={p} className="cat-shape">
              <div className="cat-shape__box" style={{ borderRadius: cssVar(p) }} />
              <code>{p}</code>
              <span className="cat-muted">{value(p)}</span>
            </div>
          ))}
          <div className="cat-shape">
            <div className="cat-shape__box cat-shape__box--border" />
            <code>border</code>
            <span className="cat-muted">
              {value("border.width")} {value("border.style")}
            </span>
          </div>
        </div>
      </section>

      <section className="cat-section" aria-labelledby="f-type">
        <div className="cat-section__head">
          <h2 id="f-type" className="cat-h2">字型與字級</h2>
        </div>
        <div className="cat-type-grid">
          <Card title="font.display" subtitle="sidebar 大標題">
            <p className="cat-specimen cat-specimen--display">新版結帳流程</p>
          </Card>
          <Card title="font.ui" subtitle="介面">
            <p className="cat-specimen">把結帳改成單頁，錯誤訊息就地顯示。The quick brown fox.</p>
          </Card>
          <Card title="font.mono" subtitle="程式碼、工具卡">
            <p className="cat-specimen cat-specimen--mono">git push origin feature/checkout</p>
          </Card>
        </div>
        <div className="cat-scale">
          {["xs", "sm", "md", "lg", "xl", "display"].map((s) => (
            <div key={s} className="cat-scale__row">
              <code>--pactui-text-{s}</code>
              <span style={{ fontSize: `var(--pactui-text-${s})` }}>看板 Board 12</span>
            </div>
          ))}
        </div>
      </section>

      <section className="cat-section" aria-labelledby="f-space">
        <div className="cat-section__head">
          <h2 id="f-space" className="cat-h2">間距與密度</h2>
          <Badge>density {value("density")}</Badge>
        </div>
        <div className="cat-scale">
          {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
            <div key={n} className="cat-scale__row">
              <code>--pactui-space-{n}</code>
              <span className="cat-space-bar" style={{ width: `var(--pactui-space-${n})` }} />
            </div>
          ))}
        </div>
      </section>

      <section className="cat-section" aria-labelledby="f-motion">
        <div className="cat-section__head">
          <h2 id="f-motion" className="cat-h2">動態</h2>
          <span className="cat-muted">系統開啟「減少動態」時一律為 0ms。</span>
        </div>
        <div className="cat-motion">
          {["motion.fast", "motion.normal"].map((p) => (
            <div key={p} className="cat-motion__item" data-motion={p}>
              <span className="cat-motion__dot" />
              <code>{p}</code>
              <span className="cat-muted">{value(p)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="cat-section" aria-labelledby="f-vars">
        <div className="cat-section__head">
          <h2 id="f-vars" className="cat-h2">CSS 變數</h2>
          <span className="cat-muted">每個 token 都是 <code>{cssVarName("color.accentInk")}</code> 這種形式；下列由 token 計算。</span>
        </div>
        <table className="cat-props cat-props--wide">
          <caption className="pui-visually-hidden">衍生 CSS 變數</caption>
          <tbody>
            {DERIVED_VARS.map((v) => (
              <tr key={v.name}>
                <th scope="row">
                  <code>{v.name}</code>
                </th>
                <td className="cat-muted">{v.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
