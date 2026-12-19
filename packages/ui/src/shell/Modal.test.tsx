import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { Button, Modal } from "../index";

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>開啟</Button>
      <Modal open={open} onOpenChange={setOpen} title="新任務" description="說明文字" size="sm" footer={<Button variant="primary">建立</Button>}>
        <input aria-label="標題" />
      </Modal>
    </>
  );
}

describe("Modal", () => {
  it("opens as a named, centred dialog with footer actions and closes on Esc", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "開啟" }));
    const dialog = screen.getByRole("dialog", { name: "新任務" });
    expect(dialog).toHaveClass("pui-modal");
    expect(dialog).toHaveAttribute("data-size", "sm");
    expect(dialog).toHaveAccessibleDescription("說明文字");
    expect(screen.getByRole("button", { name: "建立" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes from the close button", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "開啟" }));
    await user.click(screen.getByRole("button", { name: "關閉" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
