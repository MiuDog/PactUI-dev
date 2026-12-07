import { EmptyState } from "@pactui/ui";
import type { ComponentMeta } from "@pactui/ui/meta";
import { Component as ComponentIcon } from "lucide-react";
import { Playground } from "./Playground";
import { PREVIEWS } from "./previews";
import { ViewportFrame, type Viewport } from "./ViewportFrame";

export function ComponentPage({ meta, viewport }: { meta: ComponentMeta; viewport: Viewport }) {
  const preview = PREVIEWS[meta.name];
  return (
    <div className="cat-page">
      <p className="cat-lede">{meta.purpose}</p>
      {!preview ? (
        <EmptyState icon={<ComponentIcon />} title="還沒有預覽" description={`在 apps/catalog/src/previews.tsx 加上 ${meta.name}。`} />
      ) : (
        <>
          <section className="cat-section" aria-labelledby="var-h">
            <div className="cat-section__head">
              <h2 id="var-h" className="cat-h2">變體與狀態</h2>
            </div>
            <ViewportFrame viewport={viewport} label={`${meta.name} 變體`}>
              <div className="cat-variants" data-wide={preview.wide ? "" : undefined}>
                {preview.variants.map((v) => (
                  <figure key={v.label} className="cat-variant" data-wide={v.wide ? "" : undefined}>
                    <div className="cat-variant__canvas">{v.node}</div>
                    <figcaption className="cat-variant__label">{v.label}</figcaption>
                  </figure>
                ))}
              </div>
            </ViewportFrame>
          </section>
          <Playground key={meta.id} meta={meta} preview={preview} viewport={viewport} />
        </>
      )}
    </div>
  );
}
