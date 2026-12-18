import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import "../../i18n";
import { Providers } from "../../app/Providers";
import { buildRoutes } from "../../app/routes";
import { client } from "../../data/client";
import { makeQueryClient } from "../../data/queries";
import { setToken } from "../../data/session";
import { SEED_USERS, TEAM_ID } from "../../test/fake/seed";
import { setCurrentWorkspaceId } from "../../workspace/workspaceStore";

vi.mock("../../data/client", async () => {
  const { createMockClient } = await import("../../test/fake/mockClient");
  const { getToken } = await import("../../data/session");
  return { client: createMockClient({ latency: 0, simulate: false, getToken }) };
});

function renderApp(path: string) {
  const router = createMemoryRouter(buildRoutes(), { initialEntries: [path] });
  render(
    <Providers queryClient={makeQueryClient()}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return router;
}

describe("SOP page on server data", () => {
  let projectId = "";
  let firstTask = "";
  beforeAll(async () => {
    const res = await client.login({ email: SEED_USERS[0]!.email, password: SEED_USERS[0]!.password });
    setToken(res.token);
    const p = (await client.projects.list(TEAM_ID)).items.find((x) => x.status === "active")!;
    projectId = p.id;
    firstTask = (await client.tasks.list(p.id)).items[0]!.title;
  });
  beforeEach(() => setCurrentWorkspaceId(TEAM_ID));

  it("asks to attach the module, then classifies a task and shows its type's sub-steps", async () => {
    const user = userEvent.setup();
    renderApp(`/sop?project=${projectId}`);
    await user.click(await screen.findByRole("button", { name: "接上流程模組" }));
    expect(await screen.findByRole("heading", { level: 1, name: firstTask })).toBeInTheDocument();
    const types = screen.getByRole("list", { name: "任務類型" });
    await user.click(within(types).getByText(/A\s新功能交付/));
    expect(await screen.findByText(/類型 A「新功能交付」的子步驟/)).toBeInTheDocument();
    const records = (await client.records.list("pactui.sop:task_state", { workspaceId: TEAM_ID, scopeId: projectId })).items;
    expect(records).toHaveLength(1);
    expect(records[0]!.data).toMatchObject({ type: "A", step: 1 });
  });

  it("advances a step through the module action, and it is still there after a reload", async () => {
    const user = userEvent.setup();
    renderApp(`/sop?project=${projectId}`);
    await user.click(await screen.findByRole("button", { name: "完成這一步" }));
    await waitFor(async () => {
      const r = (await client.records.list("pactui.sop:task_state", { workspaceId: TEAM_ID, scopeId: projectId })).items[0]!;
      expect(r.data.step).toBe(2);
    });
  });

  it("creates a task from the type picker on the server", async () => {
    const user = userEvent.setup();
    renderApp(`/sop?project=${projectId}&new=1`);
    const list = await screen.findByRole("list", { name: "任務類型" });
    await user.click(within(list).getByText(/D\s研究與實驗/));
    expect(await screen.findByRole("heading", { level: 1, name: "新的研究與實驗任務" })).toBeInTheDocument();
    expect((await client.tasks.list(projectId)).items.some((t) => t.title === "新的研究與實驗任務")).toBe(true);
  });

  it("reads the workspace's core capabilities from the server", async () => {
    renderApp(`/sop?project=${projectId}`);
    expect(await screen.findByText("「Acme 產品組」的核心能力")).toBeInTheDocument();
  });
});
