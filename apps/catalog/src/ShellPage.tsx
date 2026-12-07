import { Card } from "@pactui/ui";
import { ShellDemo } from "./previews";
import { ViewportFrame, type Viewport } from "./ViewportFrame";

const HEIGHT: Record<Viewport, number> = { auto: 640, "1440": 860, "1024": 720, "768": 900, "375": 760 };

export function ShellPage({ viewport }: { viewport: Viewport }) {
  return (
    <div className="cat-page">
      <p className="cat-lede">
        四區殼層：rail 換功能、左 sidebar 換對象、stage 做事、inspector 看細節。用上方的寬度切換看收合行為；殼層以容器寬度判斷斷點，所以在這個框裡的表現與真實視窗相同。
      </p>
      <ViewportFrame viewport={viewport} height={HEIGHT[viewport]} label="殼層示範">
        <div className="cat-shell-frame">
          <ShellDemo />
        </div>
      </ViewportFrame>
      <div className="cat-breakpoints">
        <Card title="> 1180px" subtitle="wide">四區常駐；sidebar 與 inspector 可拖拉調寬（← → 鍵也可以）。</Card>
        <Card title="901–1180px" subtitle="laptop">inspector 改為右側浮層，選中對象時滑出。</Card>
        <Card title="641–900px" subtitle="tablet">sidebar 也改為浮層，標頭左側出現選單鍵。</Card>
        <Card title="≤ 640px" subtitle="mobile">rail 變底部分頁；sidebar 為左抽屜；inspector 為底部抽屜。</Card>
      </div>
    </div>
  );
}
