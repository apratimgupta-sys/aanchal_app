// @vitest-environment jsdom
// The opening-balances page inside the real App: who it is for, the way out, and what happens to typed numbers.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../src/client/App";
import { dashboardName } from "../../src/domain/service-kind";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
let calls: string[];

beforeEach(() => {
  localStorage.clear();
  calls = [];
  window.history.replaceState({}, "", "/");
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input).replace("/v1/api/anchal", "");
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (url === "/session") return json(200, { userId: "u", username: "anchal6", role: "office", officeId: 6, expiresAt: 0 });
    if (url === "/office/setup") return json(200, null);
    return json(200, {});
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const open = async () => {
  render(<App />);
  await screen.findByRole("heading", { name: "Set opening balances" });
  return userEvent.setup();
};
const unloadWarned = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

it("names the Anchal and offers language and sign out, with no entry tabs and one main landmark", async () => {
  await open();
  expect(screen.getAllByText("Anchal 6").length).toBeGreaterThan(0);
  expect(screen.getAllByRole("button", { name: "हिन्दी" }).length).toBeGreaterThan(0);
  expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Today’s Entry" })).toBeNull();
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(screen.getAllByRole("main")).toHaveLength(1);
});

it("keeps typed numbers when the language changes", async () => {
  const user = await open();
  await user.type(screen.getByLabelText(dashboardName(1, "en")), "45");
  await user.click(screen.getAllByRole("button", { name: "हिन्दी" })[0]);
  expect((screen.getByLabelText(dashboardName(1, "hi")) as HTMLInputElement).value).toBe("45");
});

it("warns on reload and asks before signing out only while numbers are typed", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  const user = await open();
  expect(unloadWarned()).toBe(false);
  await user.type(screen.getByLabelText(dashboardName(1, "en")), "45");
  await waitFor(() => expect(unloadWarned()).toBe(true));
  await user.click(screen.getByRole("button", { name: "Sign out" }));
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(calls).not.toContain("POST /logout");
  confirm.mockReturnValue(true);
  await user.click(screen.getByRole("button", { name: "Sign out" }));
  await waitFor(() => expect(calls).toContain("POST /logout"));
});

it("signs out without asking when nothing is typed", async () => {
  const confirm = vi.spyOn(window, "confirm");
  const user = await open();
  await user.click(screen.getByRole("button", { name: "Sign out" }));
  await waitFor(() => expect(calls).toContain("POST /logout"));
  expect(confirm).not.toHaveBeenCalled();
});

it("marks the step in the sidebar on a desktop, still with nothing to navigate", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
  try {
    await open();
    const aside = screen.getByRole("complementary");
    expect(aside.querySelector("[aria-current=step]")?.textContent).toContain("Enter the numbers");
    expect(screen.queryByRole("navigation")).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});
