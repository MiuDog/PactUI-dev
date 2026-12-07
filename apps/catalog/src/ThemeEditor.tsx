import {
  BUILTIN_THEMES,
  getTokenValue,
  parseColor,
  TOKEN_DEFS,
  toHex,
  type ContrastCheck,
  type TokenDef,
} from "@pactui/tokens";
import { Badge, Button, Checkbox, Drawer, IconButton, Select, TextField, useToast } from "@pactui/ui";
import { Download, RotateCcw, Upload, Undo2 } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { themeStore, useTheme } from "./theme/store";

interface Group {
  id: string;
  label: string;
  test: (d: TokenDef) => boolean;
}

const GROUPS: Group[] = [
  { id: "surface", label: "表面與文字", test: (d) => /^color\.(bg|surface|surface2|hover|ink|ink2|line|accent|accentInk|mention|focus|scrim|shadow)$/.test(d.path) },
  { id: "rail", label: "Rail", test: (d) => d.path.startsWith("color.rail") },
  { id: "status", label: "狀態（語意固定）", test: (d) => /^color\.(ok|warn|danger|info)$/.test(d.path) },
  { id: "task", label: "看板欄", test: (d) => d.path.startsWith("color.task.") },
  { id: "actor", label: "Transcript 角色", test: (d) => d.path.startsWith("color.actor.") },
  { id: "syntax", label: "程式碼", test: (d) => d.path.startsWith("color.syntax.") },
  { id: "shape", label: "形狀", test: (d) => d.path.startsWith("radius.") || d.path.startsWith("border.") },
  { id: "type", label: "字型", test: (d) => d.path.startsWith("font.") },
  { id: "scale", label: "密度與動態", test: (d) => d.path === "density" || d.path.startsWith("motion.") },
];

const SLIDERS: Record<string, { min: number; max: number; step: number; unit: string }> = {
  "radius.sm": { min: 0, max: 20, step: 1, unit: "px" },
  "radius.md": { min: 0, max: 28, step: 1, unit: "px" },
  "radius.lg": { min: 0, max: 32, step: 1, unit: "px" },
  "radius.full": { min: 0, max: 999, step: 1, unit: "px" },
  "border.width": { min: 0, max: 3, step: 0.5, unit: "px" },
  density: { min: 0.85, max: 1.25, step: 0.01, unit: "" },
  "motion.fast": { min: 0, max: 400, step: 10, unit: "ms" },
  "motion.normal": { min: 0, max: 800, step: 10, unit: "ms" },
};

function TokenRow({ def, highlighted }: { def: TokenDef; highlighted: boolean }) {
  const theme = useTheme();
  const id = useId();
  const resolvedValue = getTokenValue(theme.resolved.tokens, def.path);
  const explicit = getTokenValue(theme.manifest.tokens, def.path);
  const changed = theme.changed.includes(def.path);
  const error = theme.validation.errors.find((e) => e.path === `tokens.${def.path}`);
  const shown = String(explicit ?? resolvedValue ?? "");
  const slider = SLIDERS[def.path];

  let editor;
  if (def.kind === "color") {
    const rgba = parseColor(shown);
    editor = (
      <div className="cat-color">
        <input
          type="color"
          className="cat-color__picker"
          aria-label={`${def.path} 色票`}
          value={rgba ? toHex(rgba) : "#000000"}
          onChange={(e) => themeStore.setToken(def.path, e.target.value)}
        />
        <input
          id={id}
          className="cat-input"
          value={shown}
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          onChange={(e) => themeStore.setToken(def.path, e.target.value)}
        />
      </div>
    );
  } else if (slider) {
    const num = parseFloat(shown) || 0;
    editor = (
      <div className="cat-slider">
        <input
          id={id}
          type="range"
          min={slider.min}
          max={slider.max}
          step={slider.step}
          value={num}
          onChange={(e) => themeStore.setToken(def.path, def.kind === "number" ? Number(e.target.value) : `${e.target.value}${slider.unit}`)}
        />
        <output htmlFor={id} className="cat-slider__value">
          {def.kind === "number" ? num.toFixed(2) : shown}
        </output>
      </div>
    );
  } else if (def.kind === "borderStyle") {
    editor = (
      <select id={id} className="cat-input" value={shown} onChange={(e) => themeStore.setToken(def.path, e.target.value)}>
        {["solid", "dashed", "dotted", "double", "none"].map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    );
  } else {
    editor = <input id={id} className="cat-input" value={shown} spellCheck={false} onChange={(e) => themeStore.setToken(def.path, e.target.value)} />;
  }

  return (
    <div className="cat-token-row" data-highlight={highlighted ? "" : undefined} data-token={def.path}>
      <div className="cat-token-row__label">
        <label htmlFor={id}>
          <code>{def.path}</code>
        </label>
        {def.tier === "derived" && explicit === undefined && <span className="cat-tag">衍生</span>}
        {highlighted && <span className="cat-tag cat-tag--hl">此元件使用</span>}
        {changed && <IconButton size="sm" variant="ghost" label={`還原 ${def.path}`} icon={<Undo2 />} onClick={() => themeStore.resetToken(def.path)} />}
      </div>
      {editor}
      <div className="cat-token-row__desc">{error ? <span className="cat-error">{error.message}</span> : def.description}</div>
    </div>
  );
}

function ContrastRow({ c }: { c: ContrastCheck }) {
  return (
    <li className="cat-contrast" data-pass={c.pass ? "" : undefined}>
      <span className="cat-contrast__sample" style={{ color: c.fgValue, background: c.bgValue }} aria-hidden="true">
        Aa
      </span>
      <span className="cat-contrast__pair">
        <span>
          <code>{c.fg.replace("color.", "")}</code> 對 <code>{c.bg.replace("color.", "")}</code>
        </span>
        <span className="cat-muted">{c.usage}</span>
      </span>
      <Badge tone={c.pass ? "ok" : "danger"}>
        {c.ratio.toFixed(2)}:1 {c.pass ? "通過" : `< ${c.min}`}
      </Badge>
    </li>
  );
}

export function ThemeEditor({ open, onOpenChange, usedTokens, componentName }: { open: boolean; onOpenChange: (o: boolean) => void; usedTokens: string[]; componentName?: string }) {
  const theme = useTheme();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [onlyUsed, setOnlyUsed] = useState(false);
  const [showAllContrast, setShowAllContrast] = useState(false);
  const used = useMemo(() => new Set(usedTokens), [usedTokens]);

  const failing = theme.validation.contrast.filter((c) => !c.pass);
  const contrastShown = showAllContrast ? theme.validation.contrast : failing;

  const doExport = () => {
    const blob = new Blob([themeStore.exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${theme.manifest.id || "theme"}.pactui-theme.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const doImport = async (file: File) => {
    const r = themeStore.import(await file.text());
    if ("parseError" in r) toast.show({ title: "不是有效的 JSON", description: r.parseError, tone: "danger" });
    else if (!r.valid) toast.show({ title: "theme 有錯誤，未套用", description: r.errors.map((e) => e.message).slice(0, 3).join("；"), tone: "danger" });
    else toast.show({ title: `已套用「${theme.manifest.name}」`, description: r.warnings.length ? `${r.warnings.length} 個警告` : undefined, tone: r.warnings.length ? "warn" : "ok" });
  };

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title="Theme 編輯器"
      description="修改會立即套用到整個目錄並存在這個瀏覽器。"
      width="min(460px, 100vw)"
      modal={false}
      footer={
        <>
          <Button variant="ghost" icon={<RotateCcw />} onClick={() => themeStore.reset()} disabled={theme.changed.length === 0}>
            重設
          </Button>
          <Button icon={<Upload />} onClick={() => fileRef.current?.click()}>
            匯入
          </Button>
          <Button variant="primary" icon={<Download />} onClick={doExport}>
            匯出 JSON
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void doImport(f);
              e.target.value = "";
            }}
          />
        </>
      }
    >
      <div className="cat-editor">
        <div className="cat-editor__top">
          <Select
            label="從內建 theme 開始"
            value={theme.baseId}
            onValueChange={(id) => themeStore.selectBuiltin(id)}
            options={BUILTIN_THEMES.map((t) => ({ value: t.id, label: t.name }))}
          />
          <TextField label="名稱" value={theme.manifest.name} onChange={(e) => themeStore.setMeta({ name: e.target.value })} />
          <TextField label="id" value={theme.manifest.id} onChange={(e) => themeStore.setMeta({ id: e.target.value })} spellCheck={false} />
          <Select
            label="base"
            value={theme.manifest.base}
            onValueChange={(b) => themeStore.setMeta({ base: b as "light" | "dark" })}
            options={[
              { value: "light", label: "light（淺色回退）" },
              { value: "dark", label: "dark（深色回退）" },
            ]}
          />
        </div>

        <section className="cat-editor__section" aria-labelledby="wcag-h">
          <div className="cat-section__head">
            <h3 id="wcag-h" className="cat-h3">WCAG AA 對比</h3>
            <Badge tone={failing.length ? "warn" : "ok"}>
              {theme.validation.contrast.length - failing.length}/{theme.validation.contrast.length} 通過
            </Badge>
          </div>
          {theme.validation.errors.length > 0 && (
            <p className="cat-error" role="alert">
              {theme.validation.errors.length} 個錯誤：{theme.validation.errors[0]!.message}
            </p>
          )}
          {failing.length === 0 && !showAllContrast && <p className="cat-muted">所有文字與介面元素組合都達到 AA。</p>}
          <ul className="cat-contrast-list" aria-live="polite">
            {contrastShown.map((c) => (
              <ContrastRow key={c.id} c={c} />
            ))}
          </ul>
          <Button size="sm" variant="ghost" onClick={() => setShowAllContrast((s) => !s)}>
            {showAllContrast ? "只看未通過" : `顯示全部 ${theme.validation.contrast.length} 組`}
          </Button>
        </section>

        {usedTokens.length > 0 && (
          <Checkbox
            label={`只看 ${componentName ?? "此元件"} 使用的 token（${usedTokens.length}）`}
            checked={onlyUsed}
            onCheckedChange={setOnlyUsed}
          />
        )}

        {GROUPS.map((g) => {
          const defs = TOKEN_DEFS.filter((d) => g.test(d) && (!onlyUsed || used.has(d.path)));
          if (!defs.length) return null;
          return (
            <section key={g.id} className="cat-editor__section" aria-labelledby={`g-${g.id}`}>
              <h3 id={`g-${g.id}`} className="cat-h3">
                {g.label}
              </h3>
              {defs.map((d) => (
                <TokenRow key={d.path} def={d} highlighted={used.has(d.path)} />
              ))}
            </section>
          );
        })}
      </div>
    </Drawer>
  );
}
