import { Button, Checkbox, Select, TextField } from "@pactui/ui";
import type { ComponentMeta } from "@pactui/ui/meta";
import { RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { controlsFor, initialValues } from "./controls";
import type { Preview } from "./previews";
import { ViewportFrame, type Viewport } from "./ViewportFrame";

export function Playground({ meta, preview, viewport }: { meta: ComponentMeta; preview: Preview; viewport: Viewport }) {
  const controls = useMemo(() => controlsFor(meta), [meta]);
  const [values, setValues] = useState<Record<string, unknown>>(() => initialValues(meta));
  const set = (name: string, v: unknown) => setValues((s) => ({ ...s, [name]: v }));
  if (!preview.render) return null;
  const props = { ...preview.base, ...values };
  const code = toJsx(meta.name, values);

  return (
    <section className="cat-section" aria-labelledby="pg-h">
      <div className="cat-section__head">
        <h2 id="pg-h" className="cat-h2">Playground</h2>
        <Button size="sm" variant="ghost" icon={<RotateCcw />} onClick={() => setValues(initialValues(meta))}>
          重設
        </Button>
      </div>
      <div className="cat-playground" data-wide={preview.wide ? "" : undefined}>
        <div className="cat-playground__stage">
          <ViewportFrame viewport={viewport} label={`${meta.name} playground`}>
            <div className="cat-playground__canvas">{preview.render(props)}</div>
          </ViewportFrame>
          <pre className="cat-code cat-code--sm"><code>{code}</code></pre>
        </div>
        <form className="cat-controls" aria-label={`${meta.name} props`} onSubmit={(e) => e.preventDefault()}>
          {controls.length === 0 && <p className="cat-muted">這個元件的 props 都是 ReactNode 或函式，請看範例。</p>}
          {controls.map((c) => {
            const v = values[c.name];
            switch (c.kind) {
              case "select":
                return (
                  <Select
                    key={c.name}
                    size="sm"
                    label={c.name}
                    hint={c.description}
                    value={v === undefined ? "" : String(v)}
                    onValueChange={(nv) => set(c.name, nv === "" ? undefined : nv)}
                    options={[{ value: "", label: "（未設定）" }, ...c.options.map((o) => ({ value: o, label: o }))]}
                  />
                );
              case "toggle":
                return <Checkbox key={c.name} label={c.name} description={c.description} checked={v === true} onCheckedChange={(nv) => set(c.name, nv)} />;
              case "number":
                return (
                  <TextField
                    key={c.name}
                    type="number"
                    label={c.name}
                    hint={c.description}
                    value={v === undefined ? "" : String(v)}
                    onChange={(e) => set(c.name, e.target.value === "" ? undefined : Number(e.target.value))}
                  />
                );
              case "text":
                return c.multiline ? (
                  <TextField key={c.name} multiline rows={3} label={c.name} hint={c.description} value={String(v ?? "")} onChange={(e) => set(c.name, e.target.value || undefined)} />
                ) : (
                  <TextField key={c.name} label={c.name} hint={c.description} value={String(v ?? "")} onChange={(e) => set(c.name, e.target.value || undefined)} />
                );
            }
          })}
        </form>
      </div>
    </section>
  );
}

function toJsx(name: string, values: Record<string, unknown>): string {
  const attrs: string[] = [];
  let children: string | null = null;
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined || v === false) continue;
    if (k === "children" && typeof v === "string") children = v;
    else if (v === true) attrs.push(k);
    else if (typeof v === "string") attrs.push(`${k}=${JSON.stringify(v)}`);
    else attrs.push(`${k}={${JSON.stringify(v)}}`);
  }
  const open = `<${name}${attrs.length ? " " + attrs.join(" ") : ""}`;
  return children ? `${open}>${children}</${name}>` : `${open} />`;
}
