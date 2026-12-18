import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../../i18n";
import { Providers } from "../../app/Providers";
import { buildRoutes } from "../../app/routes";
import { makeQueryClient } from "../../data/queries";
import { setToken } from "../../data/session";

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

/** Required fields render their label as "名字 *", so match the label text from its start. */
const label = (text: string) => new RegExp(`^${text}(\\s*\\*)?$`);

afterEach(() => setToken(null));

describe("sign-up from the account page", () => {
  it("links from sign-in to sign-up, validates, and signs the new account in", async () => {
    const user = userEvent.setup();
    const router = renderApp("/login");
    await user.click(await screen.findByRole("link", { name: "註冊" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/register"));

    await user.type(screen.getByLabelText(label("名字")), "新朋友");
    await user.type(screen.getByLabelText(label("Email")), "new@example.com");
    await user.type(screen.getByLabelText(label("密碼")), "new-password");
    await user.type(screen.getByLabelText(label("再輸入一次密碼")), "other-password");
    await user.click(screen.getByRole("button", { name: "建立帳號" }));
    expect(await screen.findByText("兩次輸入的密碼不一樣")).toBeInTheDocument();

    await user.clear(screen.getByLabelText(label("再輸入一次密碼")));
    await user.type(screen.getByLabelText(label("再輸入一次密碼")), "new-password");
    await user.click(screen.getByRole("button", { name: "建立帳號" }));
    await waitFor(() => expect(router.state.location.pathname).not.toBe("/register"));
  });

  it("says when the email is taken", async () => {
    const user = userEvent.setup();
    renderApp("/register");
    await user.type(await screen.findByLabelText(label("名字")), "X");
    await user.type(screen.getByLabelText(label("Email")), "lin@example.com");
    await user.type(screen.getByLabelText(label("密碼")), "x-password");
    await user.type(screen.getByLabelText(label("再輸入一次密碼")), "x-password");
    await user.click(screen.getByRole("button", { name: "建立帳號" }));
    expect(await screen.findByText("這個 Email 已經註冊過了")).toBeInTheDocument();
  });
});

describe("root admin console", () => {
  it("signs root in to the admin console and disables an account", async () => {
    const user = userEvent.setup();
    const router = renderApp("/login");
    await user.type(await screen.findByLabelText(label("Email")), "root@example.com");
    await user.type(screen.getByLabelText(label("密碼")), "pactui-root");
    await user.click(screen.getByRole("button", { name: "登入" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
    expect(await screen.findByText("帳號數")).toBeInTheDocument();

    await user.click(screen.getAllByRole("link", { name: "帳號" })[0]!);
    await waitFor(() => expect(router.state.location.pathname).toBe("/admin/users"));
    const table = await screen.findByRole("table");
    await user.click(within(table).getByText("Mina"));
    await user.click(await screen.findByRole("button", { name: "停用帳號" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "重新啟用" })).toBeInTheDocument());
  });

  it("keeps other accounts out of the admin console", async () => {
    const { client } = await import("../../data/client");
    setToken((await client.login({ email: "lin@example.com", password: "pactui-demo" })).token);
    renderApp("/admin");
    expect(await screen.findByText("只有 root 帳號能使用管理後台")).toBeInTheDocument();
  });
});
