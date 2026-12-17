import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import "../../i18n";
import { SopPage } from "./SopPage";

// The shell needs a session and the data layer; the prototype only fills sidebar, stage and inspector.
vi.mock("../../app/AppFrame", () => ({
  AppFrame: ({ sidebar, stage, inspector }: { sidebar?: ReactNode; stage: ReactNode; inspector?: ReactNode }) => (
    <div>
      <aside>{sidebar}</aside>
      <main>{stage}</main>
      <section aria-label="inspector">{inspector}</section>
    </div>
  ),
}));
vi.mock("@pactui/ui", async (orig) => {
  const ui = await orig<typeof import("@pactui/ui")>();
  return { ...ui, StageHeader: ({ title, actions, meta }: { title: ReactNode; actions?: ReactNode; meta?: ReactNode }) => <header><h1>{title}</h1>{meta}{actions}</header>, Inspector: ({ children }: { children?: ReactNode }) => <div>{children}</div> };
});

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <SopPage />
    </MemoryRouter>,
  );

describe("SOP prototype page", () => {
  it("opens the first demo task at its current step with generic and type sub-steps", () => {
    renderAt("/sop");
    expect(screen.getByRole("heading", { level: 1, name: "讀書時段統計頁" })).toBeInTheDocument();
    expect(screen.getAllByText("通用子步驟").length).toBeGreaterThan(0);
    expect(screen.getByText(/類型 A「新功能交付」的子步驟/)).toBeInTheDocument();
  });

  it("blocks completing a step until its decision is answered", async () => {
    const user = userEvent.setup();
    renderAt("/sop?task=t2");
    const blocked = screen.getByRole("button", { name: "先回答這一步的待決" });
    expect(blocked).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "只留 UTF-8" }));
    await user.click(screen.getByRole("button", { name: "完成這一步" }));
    expect(screen.getAllByText(/步驟 5\s驗證/).length).toBeGreaterThan(0);
  });

  it("creates a task from the type picker, starting at step 2", async () => {
    const user = userEvent.setup();
    renderAt("/sop?new=1");
    const list = screen.getByRole("list", { name: "任務類型" });
    await user.click(within(list).getByText(/D\s研究與實驗/));
    expect(screen.getByRole("heading", { level: 1, name: "新的研究與實驗任務" })).toBeInTheDocument();
    expect(screen.getByText(/類型 D「研究與實驗」的子步驟/)).toBeInTheDocument();
    expect(screen.getByText(/還沒有驗收條件/)).toBeInTheDocument();
  });
});
