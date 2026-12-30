// @vitest-environment jsdom
// The office frame around the real daily entry: where the service list goes, the tabs, and the way out.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../src/client/App";

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
let calls: string[];
const desktop = (matches: boolean) =>
  vi.stubGlobal("matchMedia", () => ({ matches, addEventListener: () => {}, removeEventListener: () => {} }));

beforeEach(() => {
  localStorage.clear();
  calls = [];
  window.history.replaceState({}, "", "/");
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input).replace("/v1/api/anchal", "");
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (url === "/session") return json({ userId: "u", username: "anchal3", role: "office", officeId: 3, expiresAt: 0 });
    if (url === "/office/setup") return json({ officeId: 3, startDate: "2026-01-01", version: 1, balances: [] });
    if (url.startsWith("/office/entries")) return json({ setup: null, entries: [], openings: [] });
    return json({});
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const list = () => screen.findByRole("list", { name: "Municipal services" });

it("puts the one service list in the sidebar on a desktop, and it still drives the form", async () => {
  desktop(true);
  render(<App />);
  const aside = (await list()).closest("aside");
  expect(aside).toBeTruthy();
  expect(screen.getAllByRole("list", { name: "Municipal services" })).toHaveLength(1);
  await userEvent.click(within(aside!).getByRole("button", { name: /^06/ }));
  expect(screen.getByRole("heading", { level: 2, name: "Public Grievance Application Reporting" })).toBeTruthy();
});

it("has no sidebar on a phone: the list is in the page", async () => {
  desktop(false);
  render(<App />);
  expect((await list()).closest("main")).toBeTruthy();
  expect(screen.queryByRole("complementary")).toBeNull();
});

it("says whose portal it is, and carries nothing the app does not have", async () => {
  desktop(true);
  render(<App />);
  await list();
  expect(screen.getAllByText("Anchal 3").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Ranchi Municipal Corporation").length).toBeGreaterThan(0);
  for (const absent of [/Citizen App/, /Find a service/, /Save draft/, /Services submitted/, /Total to process/])
    expect(screen.queryByText(absent)).toBeNull();
});

it("switches tab, asking first when a figure has been typed", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  const user = userEvent.setup();
  render(<App />);
  await list();
  const tab = (name: string) => screen.getByRole("button", { name });
  expect(tab("Today’s Entry").getAttribute("aria-current")).toBe("page");
  await user.type(screen.getByLabelText(/^Applications received/), "4");
  await user.click(tab("Backdate Entry"));
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(tab("Today’s Entry").getAttribute("aria-current")).toBe("page");
  confirm.mockReturnValue(true);
  await user.click(tab("Backdate Entry"));
  await waitFor(() => expect(tab("Backdate Entry").getAttribute("aria-current")).toBe("page"));
  expect(await screen.findByLabelText("Service date")).toBeTruthy();
});

it("signs out", async () => {
  render(<App />);
  await list();
  await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await waitFor(() => expect(calls).toContain("POST /logout"));
  expect(await screen.findByRole("heading", { name: "Office sign in" })).toBeTruthy();
});
