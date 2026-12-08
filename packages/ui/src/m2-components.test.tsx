import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CodeDiff, CopyField, Countdown, DecisionCard, TranscriptItem, diffLines, formatRemaining } from "./index";

describe("diffLines", () => {
  it("marks every line added for a new file", () => {
    expect(diffLines(null, "a\nb")).toEqual([
      { op: "add", text: "a" },
      { op: "add", text: "b" },
    ]);
  });

  it("finds inserted and removed lines", () => {
    const out = diffLines("a\nb\nc\nd", "a\nB\nc\nd\ne");
    expect(out.map((l) => `${l.op}:${l.text}`)).toEqual(["eq:a", "del:b", "add:B", "eq:c", "eq:d", "add:e"]);
  });
});

describe("CodeDiff", () => {
  it("shows counts and collapses long unchanged runs", () => {
    const old = Array.from({ length: 20 }, (_, i) => `line ${i}`).join("\n");
    const next = old.replace("line 10", "line ten");
    render(<CodeDiff path="src/a.ts" oldText={old} newText={next} context={2} />);
    expect(screen.getByText("+1")).toBeInTheDocument();
    expect(screen.getByText("−1")).toBeInTheDocument();
    expect(screen.getByText(/8 行未變更/)).toBeInTheDocument();
    expect(screen.getByText(/7 行未變更/)).toBeInTheDocument();
  });

  it("labels new files", () => {
    render(<CodeDiff path="src/new.ts" oldText={null} newText="export {}" />);
    expect(screen.getByText("新檔案")).toBeInTheDocument();
  });
});

describe("CopyField", () => {
  it("copies the value and announces it", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const onCopied = vi.fn();
    render(<CopyField label="配對指令" value="pactui runner pair --code X" onCopied={onCopied} />);
    await userEvent.click(screen.getByRole("button", { name: "複製：配對指令" }));
    expect(writeText).toHaveBeenCalledWith("pactui runner pair --code X");
    expect(onCopied).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("已複製");
  });
});

describe("Countdown", () => {
  afterEach(() => vi.useRealTimers());

  it("formats remaining time", () => {
    expect(formatRemaining(600_000)).toBe("10:00");
    expect(formatRemaining(59_100)).toBe("1:00");
    expect(formatRemaining(3_725_000)).toBe("1:02:05");
    expect(formatRemaining(-5)).toBe("0:00");
  });

  it("counts down and fires onExpire once", () => {
    vi.useFakeTimers();
    const onExpire = vi.fn();
    render(<Countdown until={Date.now() + 2_000} onExpire={onExpire} />);
    expect(screen.getByRole("timer")).toHaveTextContent("0:02");
    act(() => void vi.advanceTimersByTime(1_000));
    expect(screen.getByRole("timer")).toHaveAttribute("data-tone", "warn");
    act(() => void vi.advanceTimersByTime(2_000));
    expect(screen.getByRole("timer")).toHaveTextContent("已逾時");
    act(() => void vi.advanceTimersByTime(2_000));
    expect(onExpire).toHaveBeenCalledOnce();
  });
});

describe("M2 extensions", () => {
  it("TranscriptItem tool shows input and output disclosures", () => {
    render(<TranscriptItem kind="tool" tool="terminal" target="npm test" status="done" input='{"command":"npm test"}' output="ok" />);
    expect(screen.getByText("參數")).toBeInTheDocument();
    expect(screen.getByText("結果")).toBeInTheDocument();
  });

  it("DecisionCard shows a notice and a custom result", () => {
    render(<DecisionCard kindLabel="權限" question="允許？" options={[{ id: "a", label: "允許" }]} status="answered" answeredOptionId="a" notice="已在其他地方回答" resultLabel="已回答：允許一次" />);
    expect(screen.getByText("已在其他地方回答")).toBeInTheDocument();
    expect(screen.getByText("已回答：允許一次")).toBeInTheDocument();
  });
});
