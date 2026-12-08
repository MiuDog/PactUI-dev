import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  Badge,
  Button,
  Composer,
  DecisionCard,
  EmptyState,
  ErrorState,
  IconButton,
  KanbanColumn,
  Markdown,
  RunStatus,
  TaskCard,
  Tabs,
  TextField,
  UiStringsProvider,
  initials,
  layoutForWidth,
} from "./index";

describe("Button", () => {
  it("renders a primary button and handles clicks", async () => {
    const onClick = vi.fn();
    render(<Button variant="primary" onClick={onClick}>建立</Button>);
    const btn = screen.getByRole("button", { name: "建立" });
    expect(btn).toHaveAttribute("data-variant", "primary");
    await userEvent.click(btn);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("is busy and inert while loading", async () => {
    const onClick = vi.fn();
    render(<Button loading onClick={onClick}>儲存</Button>);
    const btn = screen.getByRole("button", { name: /儲存/ });
    expect(btn).toHaveAttribute("aria-busy", "true");
    await userEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("IconButton", () => {
  it("requires and exposes an accessible label", () => {
    render(<IconButton label="關閉" icon={<span />} />);
    expect(screen.getByRole("button", { name: "關閉" })).toBeInTheDocument();
  });
});

describe("Badge", () => {
  it("caps counts at 99+", () => {
    render(<Badge tone="danger" count={120} />);
    expect(screen.getByText("99+")).toBeInTheDocument();
  });
});

describe("RunStatus", () => {
  it("maps run states to fixed badge tones", () => {
    const { container } = render(<RunStatus status="waiting_decision" />);
    expect(container.querySelector("[data-tone='warn']")).not.toBeNull();
  });
});

describe("TextField", () => {
  it("links label, hint and error", () => {
    render(<TextField label="標題" value="" onChange={() => {}} hint="必填" error="不可空白" />);
    const input = screen.getByLabelText("標題");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText("不可空白")).toBeInTheDocument();
  });
});

describe("TaskCard", () => {
  it("is keyboard-activatable and shows an inline rejection reason", async () => {
    const onClick = vi.fn();
    render(
      <TaskCard
        number={12}
        title="單頁結帳表單"
        labels={["frontend"]}
        assignee={{ kind: "worker", name: "Claude Code" }}
        error="不能從「待辦」直接移到「完成」"
        onClick={onClick}
      />,
    );
    const card = screen.getByRole("button", { name: /單頁結帳表單/ });
    expect(screen.getByRole("alert")).toHaveTextContent("不能從");
    card.focus();
    await userEvent.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalled();
  });
});

describe("KanbanColumn", () => {
  it("shows its title, count and an empty hint", () => {
    render(<KanbanColumn status="todo" title="待辦" count={0} />);
    const col = screen.getByRole("region", { name: /待辦/ });
    expect(within(col).getByText("0")).toBeInTheDocument();
  });
});

describe("Tabs", () => {
  it("switches with arrow keys", async () => {
    const onValueChange = vi.fn();
    render(
      <Tabs
        label="檢視"
        value="a"
        onValueChange={onValueChange}
        items={[
          { value: "a", label: "看板" },
          { value: "b", label: "清單" },
        ]}
      />,
    );
    screen.getByRole("tab", { name: "看板" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenCalledWith("b");
  });
});

describe("Composer", () => {
  it("sends on Enter, not Shift+Enter", async () => {
    const onSend = vi.fn();
    render(<Composer onSend={onSend} label="訊息" />);
    const box = screen.getByRole("combobox", { name: "訊息" });
    await userEvent.type(box, "第一行{Shift>}{Enter}{/Shift}第二行");
    expect(onSend).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(onSend).toHaveBeenCalledWith("第一行\n第二行");
  });

  it("offers @ mentions and inserts the chosen one", async () => {
    const onSend = vi.fn();
    render(<Composer onSend={onSend} label="訊息" mentions={[{ id: "u1", label: "小林" }, { id: "w1", label: "Claude Code" }]} />);
    const box = screen.getByRole("combobox", { name: "訊息" });
    await userEvent.type(box, "請 @小");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    await userEvent.keyboard("{Enter}");
    expect((box as HTMLTextAreaElement).value).toContain("@小林 ");
    expect(onSend).not.toHaveBeenCalled();
  });
});

describe("DecisionCard", () => {
  it("answers with the chosen option and shows the answered state", async () => {
    const onAnswer = vi.fn();
    const { rerender } = render(
      <DecisionCard kindLabel="權限" question="允許 push 到 main？" options={[{ id: "allow", label: "允許" }, { id: "deny", label: "拒絕" }]} onAnswer={onAnswer} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "拒絕" }));
    expect(onAnswer).toHaveBeenCalledWith("deny");
    rerender(<DecisionCard kindLabel="權限" question="允許 push 到 main？" options={[{ id: "allow", label: "允許" }, { id: "deny", label: "拒絕" }]} status="answered" answeredOptionId="deny" />);
    expect(screen.getByRole("status")).toHaveTextContent("已回答：拒絕");
  });
});

describe("states", () => {
  it("EmptyState and ErrorState render with retry", async () => {
    const onRetry = vi.fn();
    render(
      <>
        <EmptyState title="還沒有任務" />
        <ErrorState title="載入失敗" onRetry={onRetry} />
      </>,
    );
    expect(screen.getByText("還沒有任務")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /重試/ }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("UI strings can be overridden (i18n lives in the app)", () => {
    render(
      <UiStringsProvider strings={{ retry: "Retry" }}>
        <ErrorState title="Failed" onRetry={() => {}} />
      </UiStringsProvider>,
    );
    expect(screen.getByRole("button", { name: /Retry/ })).toBeInTheDocument();
  });
});

describe("Markdown", () => {
  it("highlights mentions and strips raw HTML", async () => {
    // Warm the lazily loaded renderer so the test doesn't race the dynamic import under load.
    await import("./collaboration/MarkdownRenderer");
    const { container, findByText } = render(<Markdown>{"請 @小林 看 <script>alert(1)</script> **這裡**"}</Markdown>);
    await findByText("這裡", { selector: "strong" }, { timeout: 10_000 });
    expect(container.querySelector(".pui-mention")).toHaveTextContent("@小林");
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("strong")).toHaveTextContent("這裡");
  });
});

describe("helpers", () => {
  it("initials", () => {
    expect(initials("Claude Code")).toBe("CC");
    expect(initials("小林")).toBe("小");
  });

  it("layoutForWidth follows the shell breakpoints", () => {
    expect(layoutForWidth(1440)).toBe("wide");
    expect(layoutForWidth(1024)).toBe("laptop");
    expect(layoutForWidth(768)).toBe("tablet");
    expect(layoutForWidth(375)).toBe("mobile");
  });
});
