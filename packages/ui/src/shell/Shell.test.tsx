import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Inspector, Rail, RailItem, Shell, Sidebar, StageHeader } from "../index";

describe("Shell", () => {
  it("renders the zones as landmarks and toggles the inspector", async () => {
    render(
      <Shell
        rail={
          <Rail label="功能">
            <RailItem icon={<span />} label="看板" active />
          </Rail>
        }
        sidebar={
          <Sidebar title="新版結帳流程">
            <p>清單</p>
          </Sidebar>
        }
        stage={<StageHeader title="看板" />}
        inspector={
          <Inspector title="詳情">
            <p>內容</p>
          </Inspector>
        }
      />,
    );
    expect(screen.getByRole("navigation", { name: "功能" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "看板" })).toBeInTheDocument();
    const toggle = screen.getAllByRole("button").find((b) => b.hasAttribute("aria-pressed"));
    expect(toggle).toBeDefined();
    const before = toggle!.getAttribute("aria-pressed");
    await userEvent.click(toggle!);
    expect(toggle!.getAttribute("aria-pressed")).not.toBe(before);
  });
});
